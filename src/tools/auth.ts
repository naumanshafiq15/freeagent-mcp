import { createServer, Server } from "node:http";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { FreeAgentClient } from "../client.js";
import { Config } from "../config.js";
import { jsonResult, safe } from "../helpers.js";
import { readTokens, writeTokens, StoredCompany } from "../token-store.js";
import {
  AUTH_PORT,
  REDIRECT_URI,
  buildAuthUrl,
  exchangeAuthCode,
  saveTokens,
  toStoredCompany,
  verifyToken,
} from "../oauth.js";

const AUTH_TIMEOUT_MS = 10 * 60 * 1000;

interface PendingAuth {
  server: Server;
  state: string;
  authUrl: string;
  timer: NodeJS.Timeout;
  /** resolves when the callback lands (or errors) */
  outcome: Promise<string>;
}

let pending: PendingAuth | null = null;

function stopPending() {
  if (pending) {
    clearTimeout(pending.timer);
    pending.server.close();
    pending = null;
  }
}

export function registerAuthTools(server: McpServer, client: FreeAgentClient, config: Config) {
  server.registerTool(
    "check_auth_status",
    {
      description:
        "Check the FreeAgent connection: whether tokens exist and work, which organisation (company) they are logged into, and how to connect if not.",
      inputSchema: {},
    },
    safe(async () => {
      const tokens = readTokens(config.tokenPath);
      if (!tokens) {
        return jsonResult({
          connected: false,
          environment: config.sandbox ? "sandbox" : "production",
          token_path: config.tokenPath,
          how_to_connect: "Run the connect_freeagent tool.",
        });
      }
      try {
        // verifyToken uses the stored access token; if expired, fall back to a
        // client request which auto-refreshes.
        let company: StoredCompany;
        try {
          company = await verifyToken(config, tokens.access_token);
        } catch {
          const data = await client.get<{ company: Record<string, unknown> }>("/company");
          company = toStoredCompany(data.company);
        }
        // Keep the stored organisation up to date so it's known without an API call
        if (JSON.stringify(company) !== JSON.stringify(tokens.company)) {
          writeTokens(config.tokenPath, { ...tokens, company });
        }
        return jsonResult({
          connected: true,
          organisation: company,
          environment: tokens.sandbox ? "sandbox" : "production",
          access_token_expires_at: new Date(tokens.expires_at).toISOString(),
          token_path: config.tokenPath,
        });
      } catch (err) {
        return jsonResult({
          connected: false,
          environment: config.sandbox ? "sandbox" : "production",
          error: String(err),
          how_to_connect: "Tokens exist but do not work — run connect_freeagent to re-authorize.",
        });
      }
    })
  );

  server.registerTool(
    "connect_freeagent",
    {
      description:
        "Start the OAuth authorization flow. Launches a localhost callback listener and returns an authorization URL for the user to open and approve (also tries to open their browser). " +
        `Requires ${REDIRECT_URI} to be registered as an OAuth redirect URI on the FreeAgent app. ` +
        "After the user approves, tokens are saved automatically — call check_auth_status to confirm. Use force=true to re-authorize when already connected.",
      inputSchema: {
        force: z.boolean().optional().describe("Start the flow even if working tokens already exist"),
        open_browser: z.boolean().optional().describe("Try to open the user's browser automatically (default true)"),
      },
    },
    safe(async ({ force, open_browser = true }) => {
      // Hosted (HTTP) mode: the server has its own public callback, so just hand back the link.
      if (config.remoteAuthUrl) {
        const tokens = readTokens(config.tokenPath);
        if (tokens && !force) {
          try {
            const company = await verifyToken(config, tokens.access_token);
            return jsonResult({
              already_connected: true,
              organisation: company,
              note: "Pass force=true to re-authorize anyway.",
            });
          } catch {
            // fall through to re-auth link
          }
        }
        return jsonResult({
          status: "awaiting_approval",
          authorization_url: config.remoteAuthUrl,
          instructions:
            "Ask the user to open the authorization URL and click 'Approve' on FreeAgent. " +
            "Tokens are saved on the server automatically; then call check_auth_status to confirm.",
        });
      }
      if (!force) {
        const tokens = readTokens(config.tokenPath);
        if (tokens) {
          try {
            const company = await verifyToken(config, tokens.access_token);
            return jsonResult({
              already_connected: true,
              organisation: company,
              note: "Pass force=true to re-authorize anyway.",
            });
          } catch {
            // fall through to re-auth
          }
        }
      }

      // Reuse an in-flight attempt rather than fighting over the port
      if (pending) {
        return jsonResult({
          status: "awaiting_approval",
          authorization_url: pending.authUrl,
          instructions: "An authorization attempt is already in progress — open the URL and approve access.",
        });
      }

      const state = randomBytes(16).toString("hex");
      const authUrl = buildAuthUrl(config, state);

      let resolveOutcome!: (v: string) => void;
      const outcome = new Promise<string>((r) => (resolveOutcome = r));

      const httpServer = createServer(async (req, res) => {
        const url = new URL(req.url ?? "/", `http://localhost:${AUTH_PORT}`);
        if (url.pathname !== "/callback") {
          res.writeHead(404).end();
          return;
        }
        const finish = (status: number, msg: string) => {
          res.writeHead(status, { "Content-Type": "text/html" });
          res.end(
            `<html><body style="font-family:sans-serif;text-align:center;padding-top:4em"><h2>${msg}</h2>You can close this tab and return to Claude.</body></html>`
          );
        };
        const error = url.searchParams.get("error");
        const code = url.searchParams.get("code");
        if (error) {
          finish(400, `Authorization failed: ${error}`);
          resolveOutcome(`Authorization failed: ${error}`);
          stopPending();
          return;
        }
        if (!code || url.searchParams.get("state") !== state) {
          finish(400, "Missing code or state mismatch — try again");
          return; // keep listening; could be a stray request
        }
        try {
          const tokens = await exchangeAuthCode(config, code);
          const company = await verifyToken(config, tokens.access_token);
          saveTokens(config, { ...tokens, company });
          client.clearTokenCache();
          finish(200, `✅ Connected to FreeAgent (${company.name})`);
          resolveOutcome(`Connected to ${company.name}`);
        } catch (err) {
          finish(500, "Token exchange failed — check Claude for details");
          resolveOutcome(`Token exchange failed: ${String(err)}`);
        }
        stopPending();
      });

      try {
        await new Promise<void>((resolve, reject) => {
          httpServer.once("error", reject);
          httpServer.listen(AUTH_PORT, () => resolve());
        });
      } catch (err) {
        throw new Error(
          `Could not listen on localhost:${AUTH_PORT} (${String(err)}). Is another auth attempt or app using the port?`
        );
      }

      const timer = setTimeout(() => {
        resolveOutcome("Timed out waiting for authorization (10 minutes)");
        stopPending();
      }, AUTH_TIMEOUT_MS);
      timer.unref();

      pending = { server: httpServer, state, authUrl, timer, outcome };

      if (open_browser && process.platform === "darwin") {
        spawn("open", [authUrl], { stdio: "ignore", detached: true }).unref();
      }

      return jsonResult({
        status: "awaiting_approval",
        authorization_url: authUrl,
        redirect_uri_registered_on_app: REDIRECT_URI,
        environment: config.sandbox ? "sandbox" : "production",
        instructions:
          "Ask the user to open the authorization URL (their browser may already have opened) and click 'Approve'. " +
          "Tokens are saved automatically on approval; then call check_auth_status to confirm the connection. " +
          "The listener stays up for 10 minutes.",
      });
    })
  );
}
