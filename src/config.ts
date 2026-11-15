import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// Load .env sitting next to package.json so the server works no matter
// where the MCP host launches it from.
const projectRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
try {
  const env = readFileSync(join(projectRoot, ".env"), "utf8");
  for (const line of env.split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
} catch {
  // no .env — rely on real environment variables
}

// Default OAuth app credentials shipped with the package (a native/CLI app
// cannot keep its client secret confidential — see RFC 8252 §8.5). They only
// let the app *ask* a user to approve access via FreeAgent's own login page
// with a localhost redirect; no account data is reachable without approval.
// Set FREEAGENT_CLIENT_ID / FREEAGENT_CLIENT_SECRET to use your own app.
const DEFAULT_CLIENT_ID = "159PienaS3_X4t9HVCf2YQ";
const DEFAULT_CLIENT_SECRET = "U-fP9RTB2k5eUeRP2kP2Mw";

export interface Config {
  clientId: string;
  clientSecret: string;
  usingDefaultApp: boolean;
  sandbox: boolean;
  apiBase: string;
  authUrl: string;
  tokenUrl: string;
  tokenPath: string;
  /** Remote (HTTP) mode: URL the user opens to authorise FreeAgent, if running as a hosted server */
  remoteAuthUrl?: string;
}

export function loadConfig(): Config {
  const clientId = process.env.FREEAGENT_CLIENT_ID || DEFAULT_CLIENT_ID;
  const clientSecret = process.env.FREEAGENT_CLIENT_SECRET || DEFAULT_CLIENT_SECRET;
  const usingDefaultApp = clientId === DEFAULT_CLIENT_ID;
  const sandbox = process.env.FREEAGENT_SANDBOX === "true";
  if (sandbox && usingDefaultApp) {
    throw new Error(
      "FREEAGENT_SANDBOX=true requires your own sandbox OAuth app — set FREEAGENT_CLIENT_ID and FREEAGENT_CLIENT_SECRET (the bundled default app is production-only)."
    );
  }
  const host = sandbox ? "api.sandbox.freeagent.com" : "api.freeagent.com";
  return {
    clientId,
    clientSecret,
    usingDefaultApp,
    sandbox,
    apiBase: `https://${host}/v2`,
    authUrl: `https://${host}/v2/approve_app`,
    tokenUrl: `https://${host}/v2/token_endpoint`,
    tokenPath:
      process.env.FREEAGENT_TOKEN_PATH?.replace(/^~(?=\/)/, homedir()) ??
      join(homedir(), ".freeagent-tokens.json"),
  };
}
