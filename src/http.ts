#!/usr/bin/env node
/**
 * Hosted (remote) entry point: serves the FreeAgent MCP over Streamable HTTP so it can be
 * added to claude.ai as a custom connector. Supports several FreeAgent accounts from one
 * deployment: every account has its own secret, connector URL and token file.
 *
 * Required environment variables:
 *   FREEAGENT_CLIENT_ID / FREEAGENT_CLIENT_SECRET  your FreeAgent OAuth app (one app serves all accounts)
 *   PUBLIC_URL     e.g. https://naumans13.sg-host.com (no trailing slash)
 *   MCP_ACCOUNTS   comma separated name:secret pairs, e.g. oira:AbC...,acme:XyZ...
 *                  names: letters, numbers, underscore; secrets: 24+ letters and numbers, all different
 * Optional:
 *   MCP_SECRET     legacy single account (named "default", uses FREEAGENT_TOKEN_PATH as before)
 *   FREEAGENT_TOKEN_DIR  folder for per account token files (default ~/.freeagent-tokens)
 *   PORT           set by the host; defaults to 3000
 *
 * FreeAgent redirect URI to register on your app (once): ${PUBLIC_URL}/callback
 */
import { createServer, IncomingMessage, ServerResponse } from "node:http";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { loadConfig, Config } from "./config.js";
import { FreeAgentClient } from "./client.js";
import { createFreeAgentServer } from "./server.js";
import { buildAuthUrl, exchangeAuthCode, verifyToken, saveTokens } from "./oauth.js";

const publicUrl = (process.env.PUBLIC_URL ?? "").replace(/\/+$/, "");
if (!publicUrl.startsWith("https://")) throw new Error("PUBLIC_URL must be set to your https site URL");
if (!process.env.FREEAGENT_CLIENT_ID || !process.env.FREEAGENT_CLIENT_SECRET) {
  throw new Error("Set FREEAGENT_CLIENT_ID and FREEAGENT_CLIENT_SECRET (your own FreeAgent app)");
}
// The FreeAgent redirect URI is always this server's public /callback
process.env.FREEAGENT_REDIRECT_URI = `${publicUrl}/callback`;

const baseConfig = loadConfig();
const tokenDir = (process.env.FREEAGENT_TOKEN_DIR ?? join(homedir(), ".freeagent-tokens")).replace(
  /^~(?=\/)/,
  homedir()
);

interface Account {
  name: string;
  secret: string;
  config: Config;
  client: FreeAgentClient;
}

// ---- account setup -------------------------------------------------------------------------
const accounts: Account[] = [];

function addAccount(name: string, secret: string, tokenPath: string) {
  if (!/^[A-Za-z0-9_]{1,32}$/.test(name)) {
    throw new Error(`Invalid account name "${name}": use letters, numbers and underscore only`);
  }
  if (!/^[A-Za-z0-9]{24,}$/.test(secret)) {
    throw new Error(`Secret for account "${name}" must be 24+ letters and numbers only`);
  }
  if (accounts.some((a) => a.name === name)) throw new Error(`Duplicate account name "${name}"`);
  if (accounts.some((a) => a.secret === secret)) throw new Error(`Account "${name}" reuses another account's secret`);
  const config: Config = {
    ...baseConfig,
    tokenPath,
    remoteAuthUrl: `${publicUrl}/auth/start?key=${secret}`,
  };
  accounts.push({ name, secret, config, client: new FreeAgentClient(config) });
}

for (const entry of (process.env.MCP_ACCOUNTS ?? "").split(",").map((e) => e.trim()).filter(Boolean)) {
  const i = entry.indexOf(":");
  if (i < 1) throw new Error(`MCP_ACCOUNTS entry "${entry.slice(0, 6)}..." must look like name:secret`);
  const name = entry.slice(0, i).trim();
  addAccount(name, entry.slice(i + 1).trim(), join(tokenDir, `${name}.json`));
}
if (process.env.MCP_SECRET) addAccount("default", process.env.MCP_SECRET, baseConfig.tokenPath);
if (accounts.length === 0) {
  throw new Error("Set MCP_ACCOUNTS (name:secret,name2:secret2) or MCP_SECRET");
}

// ---- helpers -------------------------------------------------------------------------------
function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

function accountForSecret(secret: string | null | undefined): Account | undefined {
  if (!secret) return undefined;
  let found: Account | undefined;
  for (const a of accounts) if (safeEqual(a.secret, secret)) found = a; // no early exit
  return found;
}

// Stateless OAuth state: name.nonce.timestamp.hmac (signed with that account's secret)
function makeState(a: Account): string {
  const body = `${a.name}.${randomBytes(12).toString("hex")}.${Date.now()}`;
  return `${body}.${createHmac("sha256", a.secret).update(body).digest("hex")}`;
}
function accountFromState(state: string | null): Account | undefined {
  if (!state) return undefined;
  const parts = state.split(".");
  if (parts.length !== 4) return undefined;
  const a = accounts.find((x) => x.name === parts[0]);
  if (!a) return undefined;
  const expected = createHmac("sha256", a.secret).update(parts.slice(0, 3).join(".")).digest("hex");
  if (!safeEqual(parts[3], expected)) return undefined;
  return Date.now() - Number(parts[2]) < 15 * 60 * 1000 ? a : undefined;
}

function page(res: ServerResponse, status: number, msg: string) {
  res.writeHead(status, { "Content-Type": "text/html; charset=utf-8" });
  res.end(
    `<html><body style="font-family:sans-serif;text-align:center;padding-top:4em"><h2>${msg}</h2></body></html>`
  );
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : undefined;
}

// ---- server --------------------------------------------------------------------------------
const httpServer = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", publicUrl);

    if (url.pathname === "/") return page(res, 200, "FreeAgent MCP is running");

    if (url.pathname === "/auth/start") {
      const a = accountForSecret(url.searchParams.get("key"));
      if (!a) return page(res, 403, "Forbidden");
      res.writeHead(302, { Location: buildAuthUrl(a.config, makeState(a)) }).end();
      return;
    }

    if (url.pathname === "/callback") {
      const error = url.searchParams.get("error");
      if (error) return page(res, 400, `Authorization failed: ${error}`);
      const code = url.searchParams.get("code");
      const a = accountFromState(url.searchParams.get("state"));
      if (!code || !a) {
        return page(res, 400, "Missing code or invalid state. Start again from the connect link.");
      }
      const tokens = await exchangeAuthCode(a.config, code);
      const company = await verifyToken(a.config, tokens.access_token);
      saveTokens(a.config, { ...tokens, company });
      a.client.clearTokenCache();
      return page(
        res,
        200,
        `Connected account "${a.name}" to FreeAgent (${company.name}). You can close this tab and return to Claude.`
      );
    }

    const m = url.pathname.match(/^\/mcp\/([A-Za-z0-9]+)$/);
    const a = m ? accountForSecret(m[1]) : undefined;
    if (a) {
      // Stateless mode: a fresh server and transport per request
      const server = createFreeAgentServer(a.client, a.config);
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
      res.on("close", () => {
        transport.close();
        server.close();
      });
      await server.connect(transport);
      const body = req.method === "POST" ? await readBody(req) : undefined;
      await transport.handleRequest(req, res, body);
      return;
    }

    res.writeHead(404).end();
  } catch (err) {
    console.error("request error:", err);
    if (!res.headersSent) res.writeHead(500, { "Content-Type": "text/plain" });
    res.end("Internal error");
  }
});

const port = Number(process.env.PORT ?? 3000);
httpServer.listen(port, () => {
  console.error(
    `freeagent-mcp HTTP listening on ${port} (${publicUrl}); accounts: ${accounts.map((a) => a.name).join(", ")}`
  );
});
