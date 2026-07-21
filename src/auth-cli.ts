/**
 * One-time OAuth2 authorization flow for FreeAgent.
 *
 * Usage:
 *   npm run auth
 *     Browser flow. Requires http://localhost:8462/callback to be registered
 *     as an OAuth redirect URI on your app at https://dev.freeagent.com (My Apps).
 *
 *   npm run auth -- --refresh-token <token>
 *     No-callback flow: paste a refresh token obtained elsewhere (e.g. via
 *     https://developers.google.com/oauthplayground with your client id/secret
 *     and FreeAgent's authorize/token endpoints). Exchanges it for an access
 *     token, verifies it against the API and saves both. After this, the MCP
 *     server refreshes tokens automatically — no further auth needed.
 */
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { loadConfig } from "./config.js";
import { writeTokens } from "./token-store.js";
import { verifyToken } from "./oauth.js";

const PORT = 8462;
const REDIRECT_URI = `http://localhost:${PORT}/callback`;

const config = loadConfig();

const rtFlag = process.argv.indexOf("--refresh-token");
if (rtFlag !== -1) {
  const refreshToken = process.argv[rtFlag + 1];
  if (!refreshToken) {
    console.error("Usage: npm run auth -- --refresh-token <token>");
    process.exit(1);
  }
  try {
    const res = await fetch(config.tokenUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization:
          "Basic " +
          Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64"),
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }),
    });
    if (!res.ok) {
      throw new Error(`Refresh token exchange failed (${res.status}): ${await res.text()}`);
    }
    const data = (await res.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
    };
    // Sanity-check the token actually works before saving
    const company = await verifyToken(config, data.access_token);
    writeTokens(config.tokenPath, {
      access_token: data.access_token,
      // FreeAgent may rotate the refresh token on use
      refresh_token: data.refresh_token ?? refreshToken,
      expires_at: Date.now() + data.expires_in * 1000,
      sandbox: config.sandbox,
      company,
    });
    console.log(`Connected to FreeAgent as: ${company.name}`);
    console.log(`Tokens saved to ${config.tokenPath}`);
    console.log("You can now use the FreeAgent MCP server.");
    process.exit(0);
  } catch (err) {
    console.error(String(err));
    process.exit(1);
  }
}

const state = randomBytes(16).toString("hex");

const authUrl = new URL(config.authUrl);
authUrl.searchParams.set("client_id", config.clientId);
authUrl.searchParams.set("response_type", "code");
authUrl.searchParams.set("redirect_uri", REDIRECT_URI);
authUrl.searchParams.set("state", state);

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);
  if (url.pathname !== "/callback") {
    res.writeHead(404).end();
    return;
  }
  const code = url.searchParams.get("code");
  const returnedState = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  const finish = (status: number, msg: string) => {
    res.writeHead(status, { "Content-Type": "text/html" });
    res.end(`<html><body style="font-family:sans-serif"><h2>${msg}</h2>You can close this tab.</body></html>`);
  };

  if (error) {
    finish(400, `Authorization failed: ${error}`);
    console.error(`\nAuthorization failed: ${error}`);
    process.exit(1);
  }
  if (!code || returnedState !== state) {
    finish(400, "Missing code or state mismatch");
    console.error("\nMissing code or state mismatch — try again.");
    process.exit(1);
  }

  try {
    const tokenRes = await fetch(config.tokenUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization:
          "Basic " +
          Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64"),
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: REDIRECT_URI,
      }),
    });
    if (!tokenRes.ok) {
      const body = await tokenRes.text();
      throw new Error(`Token exchange failed (${tokenRes.status}): ${body}`);
    }
    const data = (await tokenRes.json()) as {
      access_token: string;
      refresh_token: string;
      expires_in: number;
    };
    const company = await verifyToken(config, data.access_token);
    writeTokens(config.tokenPath, {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Date.now() + data.expires_in * 1000,
      sandbox: config.sandbox,
      company,
    });
    finish(200, `✅ FreeAgent connected (${company.name})`);
    console.log(`\nConnected to: ${company.name}`);
    console.log(`Tokens saved to ${config.tokenPath}`);
    console.log("You can now use the FreeAgent MCP server.");
    process.exit(0);
  } catch (err) {
    finish(500, "Token exchange failed — see terminal");
    console.error("\n" + String(err));
    process.exit(1);
  }
});

server.listen(PORT, () => {
  console.log(`FreeAgent OAuth — ${config.sandbox ? "SANDBOX" : "production"}`);
  console.log(`\nMake sure this redirect URI is registered on your FreeAgent app:`);
  console.log(`  ${REDIRECT_URI}`);
  console.log(`\nOpening browser to authorize... If it doesn't open, visit:\n  ${authUrl}\n`);
  spawn("open", [authUrl.toString()], { stdio: "ignore", detached: true }).unref();
});
