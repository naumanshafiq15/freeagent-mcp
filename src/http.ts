#!/usr/bin/env node
/**
 * Hosted (remote) entry point: serves the FreeAgent MCP over Streamable HTTP so it can be
 * added to claude.ai as a custom connector.
 *
 * Required environment variables:
 *   FREEAGENT_CLIENT_ID / FREEAGENT_CLIENT_SECRET  your own FreeAgent OAuth app
 *   PUBLIC_URL        e.g. https://naumans13.sg-host.com (no trailing slash)
 *   MCP_SECRET        long random string; becomes part of the connector URL and guards the setup link
 * Optional:
 *   PORT              set by the host; defaults to 3000
 *   FREEAGENT_TOKEN_PATH  where tokens are stored (default ~/.freeagent-tokens.json)
 *
 * FreeAgent redirect URI to register on your app: ${PUBLIC_URL}/callback
 */
import { createServer, IncomingMessage, ServerResponse } from "node:http";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { loadConfig } from "./config.js";
import { FreeAgentClient } from "./client.js";
import { createFreeAgentServer } from "./server.js";
import { buildAuthUrl, exchangeAuthCode, verifyToken, saveTokens } from "./oauth.js";

const publicUrl = (process.env.PUBLIC_URL ?? "").replace(/\/+$/, "");
const secret = process.env.MCP_SECRET ?? "";
if (!publicUrl.startsWith("https://")) throw new Error("PUBLIC_URL must be set to your https site URL");
if (secret.length < 24) throw new Error("MCP_SECRET must be set to a random string of at least 24 characters");
if (!process.env.FREEAGENT_CLIENT_ID || !process.env.FREEAGENT_CLIENT_SECRET) {
  throw new Error("Set FREEAGENT_CLIENT_ID and FREEAGENT_CLIENT_SECRET (your own FreeAgent app)");
}
// The FreeAgent redirect URI is always this server's public /callback
process.env.FREEAGENT_REDIRECT_URI = `${publicUrl}/callback`;

const config = loadConfig();
config.remoteAuthUrl = `${publicUrl}/auth/start?key=${secret}`;
const client = new FreeAgentClient(config);

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

// Stateless OAuth state: nonce.timestamp.hmac, so nothing is kept in memory between requests
function makeState(): string {
  const body = `${randomBytes(12).toString("hex")}.${Date.now()}`;
  return `${body}.${createHmac("sha256", secret).update(body).digest("hex")}`;
}
function checkState(state: string | null): boolean {
  if (!state) return false;
  const parts = state.split(".");
  if (parts.length !== 3) return false;
  const body = `${parts[0]}.${parts[1]}`;
  const expected = createHmac("sha256", secret).update(body).digest("hex");
  return safeEqual(parts[2], expected) && Date.now() - Number(parts[1]) < 15 * 60 * 1000;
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

const mcpPath = `/mcp/${secret}`;

const httpServer = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", publicUrl);

    if (url.pathname === "/") return page(res, 200, "FreeAgent MCP is running");

    if (url.pathname === "/auth/start") {
      if (!safeEqual(url.searchParams.get("key") ?? "", secret)) return page(res, 403, "Forbidden");
      res.writeHead(302, { Location: buildAuthUrl(config, makeState()) }).end();
      return;
    }

    if (url.pathname === "/callback") {
      const error = url.searchParams.get("error");
      if (error) return page(res, 400, `Authorization failed: ${error}`);
      const code = url.searchParams.get("code");
      if (!code || !checkState(url.searchParams.get("state"))) {
        return page(res, 400, "Missing code or invalid state. Start again from the connect link.");
      }
      const tokens = await exchangeAuthCode(config, code);
      const company = await verifyToken(config, tokens.access_token);
      saveTokens(config, { ...tokens, company });
      client.clearTokenCache();
      return page(res, 200, `Connected to FreeAgent (${company.name}). You can close this tab and return to Claude.`);
    }

    if (url.pathname === mcpPath) {
      // Stateless mode: a fresh server and transport per request
      const server = createFreeAgentServer(client, config);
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
  console.error(`freeagent-mcp HTTP listening on ${port} (${publicUrl}, tokens: ${config.tokenPath})`);
});
