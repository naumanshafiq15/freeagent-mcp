import { Config } from "./config.js";
import { writeTokens, StoredTokens, StoredCompany } from "./token-store.js";

export const AUTH_PORT = 8462;
export const REDIRECT_URI = `http://localhost:${AUTH_PORT}/callback`;

/** Resolved at call time so the hosted server can set FREEAGENT_REDIRECT_URI after imports. */
export function getRedirectUri(): string {
  return process.env.FREEAGENT_REDIRECT_URI || REDIRECT_URI;
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}

async function tokenRequest(config: Config, params: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(config.tokenUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization:
        "Basic " + Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64"),
    },
    body: new URLSearchParams(params),
  });
  if (!res.ok) {
    throw new Error(`Token request failed (${res.status}): ${await res.text()}`);
  }
  return (await res.json()) as TokenResponse;
}

export function buildAuthUrl(config: Config, state: string): string {
  const url = new URL(config.authUrl);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", getRedirectUri());
  url.searchParams.set("state", state);
  return url.toString();
}

export async function exchangeAuthCode(config: Config, code: string): Promise<StoredTokens> {
  const data = await tokenRequest(config, {
    grant_type: "authorization_code",
    code,
    redirect_uri: getRedirectUri(),
  });
  if (!data.refresh_token) throw new Error("Token response contained no refresh_token");
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + data.expires_in * 1000,
    sandbox: config.sandbox,
  };
}

/** Verify the token works and return the organisation it is logged into. */
export async function verifyToken(config: Config, accessToken: string): Promise<StoredCompany> {
  const res = await fetch(`${config.apiBase}/company`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
      "User-Agent": "freeagent-mcp/0.1.0",
    },
  });
  if (!res.ok) {
    throw new Error(`Token verification against /company failed (${res.status})`);
  }
  const data = (await res.json()) as { company?: Record<string, unknown> };
  return toStoredCompany(data.company);
}

/** Reduce a raw /company payload to the compact subset we persist. */
export function toStoredCompany(c: Record<string, unknown> | undefined): StoredCompany {
  return {
    name: typeof c?.name === "string" ? c.name : "(unknown company)",
    subdomain: typeof c?.subdomain === "string" ? c.subdomain : undefined,
    url: typeof c?.url === "string" ? c.url : undefined,
    type: typeof c?.type === "string" ? c.type : undefined,
    currency: typeof c?.currency === "string" ? c.currency : undefined,
  };
}

export function saveTokens(config: Config, tokens: StoredTokens): void {
  writeTokens(config.tokenPath, tokens);
}
