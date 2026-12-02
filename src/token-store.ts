import { readFileSync, writeFileSync, chmodSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

/** The organisation the stored tokens belong to, captured at authorization time. */
export interface StoredCompany {
  name: string;
  subdomain?: string;
  /** FreeAgent resource URL of the company */
  url?: string;
  type?: string;
  currency?: string;
}

export interface StoredTokens {
  access_token: string;
  refresh_token: string;
  /** Unix ms timestamp when the access token expires */
  expires_at: number;
  sandbox: boolean;
  /** Which FreeAgent organisation these tokens are logged into */
  company?: StoredCompany;
}

export function readTokens(path: string): StoredTokens | null {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as StoredTokens;
  } catch {
    return null;
  }
}

export function writeTokens(path: string, tokens: StoredTokens): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(tokens, null, 2) + "\n");
  chmodSync(path, 0o600);
}
