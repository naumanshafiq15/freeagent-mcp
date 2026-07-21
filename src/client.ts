import { Config } from "./config.js";
import { readTokens, writeTokens, StoredTokens } from "./token-store.js";

export class FreeAgentError extends Error {
  constructor(
    message: string,
    public status: number,
    public body: unknown
  ) {
    super(message);
    this.name = "FreeAgentError";
  }
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}

/**
 * Thin FreeAgent v2 API client: bearer auth with automatic token refresh,
 * 429 retry with backoff, and Link-header pagination.
 */
export class FreeAgentClient {
  private tokens: StoredTokens | null = null;
  private refreshing: Promise<void> | null = null;

  constructor(private config: Config) {}

  /** Drop in-memory tokens so the next request re-reads the token file (used after re-auth). */
  clearTokenCache(): void {
    this.tokens = null;
  }

  private loadTokens(): StoredTokens {
    this.tokens ??= readTokens(this.config.tokenPath);
    if (!this.tokens) {
      throw new Error(
        `No FreeAgent tokens found at ${this.config.tokenPath}. Run the connect_freeagent tool to authorize.`
      );
    }
    if (this.tokens.sandbox !== this.config.sandbox) {
      throw new Error(
        `Stored tokens are for ${this.tokens.sandbox ? "sandbox" : "production"} but FREEAGENT_SANDBOX=${this.config.sandbox}. Run connect_freeagent to re-authorize.`
      );
    }
    return this.tokens;
  }

  private async refreshAccessToken(): Promise<void> {
    // Collapse concurrent refreshes into one request
    if (this.refreshing) return this.refreshing;
    this.refreshing = (async () => {
      const tokens = this.loadTokens();
      const res = await fetch(this.config.tokenUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization:
            "Basic " +
            Buffer.from(`${this.config.clientId}:${this.config.clientSecret}`).toString("base64"),
        },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: tokens.refresh_token,
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        throw new FreeAgentError(
          `Token refresh failed (${res.status}). Run connect_freeagent to re-authorize. ${body}`,
          res.status,
          body
        );
      }
      const data = (await res.json()) as TokenResponse;
      this.tokens = {
        access_token: data.access_token,
        // FreeAgent may or may not rotate the refresh token
        refresh_token: data.refresh_token ?? tokens.refresh_token,
        expires_at: Date.now() + data.expires_in * 1000,
        sandbox: this.config.sandbox,
        company: tokens.company,
      };
      writeTokens(this.config.tokenPath, this.tokens);
    })();
    try {
      await this.refreshing;
    } finally {
      this.refreshing = null;
    }
  }

  private async accessToken(): Promise<string> {
    const tokens = this.loadTokens();
    // Refresh 60s before expiry
    if (Date.now() > tokens.expires_at - 60_000) {
      await this.refreshAccessToken();
    }
    return this.tokens!.access_token;
  }

  async request<T = unknown>(
    method: "GET" | "POST" | "PUT" | "DELETE",
    path: string,
    opts: { query?: Record<string, string | number | boolean | undefined>; body?: unknown } = {},
    attempt = 0
  ): Promise<{ data: T; headers: Headers }> {
    // Accept both full resource URLs (FreeAgent uses URLs as IDs) and paths
    const url = new URL(
      path.startsWith("https://") ? path : this.config.apiBase + path
    );
    for (const [k, v] of Object.entries(opts.query ?? {})) {
      if (v !== undefined) url.searchParams.set(k, String(v));
    }

    const res = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${await this.accessToken()}`,
        Accept: "application/json",
        "User-Agent": "freeagent-mcp/0.1.0",
        ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });

    if (res.status === 401 && attempt === 0) {
      await this.refreshAccessToken();
      return this.request(method, path, opts, attempt + 1);
    }
    if (res.status === 429 && attempt < 3) {
      const retryAfter = Number(res.headers.get("Retry-After") ?? "5");
      await new Promise((r) => setTimeout(r, Math.min(retryAfter, 30) * 1000));
      return this.request(method, path, opts, attempt + 1);
    }
    if (!res.ok) {
      let body: unknown;
      const text = await res.text();
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
      throw new FreeAgentError(
        `FreeAgent API ${method} ${url.pathname} failed with ${res.status}: ${text.slice(0, 2000)}`,
        res.status,
        body
      );
    }

    const data = (res.status === 204 ? {} : await res.json()) as T;
    return { data, headers: res.headers };
  }

  async get<T = unknown>(
    path: string,
    query?: Record<string, string | number | boolean | undefined>
  ): Promise<T> {
    return (await this.request<T>("GET", path, { query })).data;
  }

  async post<T = unknown>(path: string, body?: unknown): Promise<T> {
    return (await this.request<T>("POST", path, { body })).data;
  }

  async put<T = unknown>(path: string, body?: unknown): Promise<T> {
    return (await this.request<T>("PUT", path, { body })).data;
  }

  async delete<T = unknown>(path: string): Promise<T> {
    return (await this.request<T>("DELETE", path, {})).data;
  }

  /**
   * Fetch a paginated list. `key` is the JSON envelope key (e.g. "invoices").
   * Follows rel="next" Link headers up to maxPages (default 4 → up to 400 items).
   */
  async getPaginated<T>(
    path: string,
    key: string,
    query: Record<string, string | number | boolean | undefined> = {},
    maxPages = 4
  ): Promise<{ items: T[]; totalCount?: number; truncated: boolean }> {
    const items: T[] = [];
    let next: string | null = null;
    let totalCount: number | undefined;
    let page = 0;

    do {
      const { data, headers } = next
        ? await this.request<Record<string, T[]>>("GET", next, {})
        : await this.request<Record<string, T[]>>("GET", path, {
            query: { per_page: 100, ...query },
          });
      items.push(...(data[key] ?? []));
      const total = headers.get("X-Total-Count");
      if (total) totalCount = Number(total);
      next = parseNextLink(headers.get("Link"));
      page++;
    } while (next && page < maxPages);

    return { items, totalCount, truncated: next !== null };
  }
}

function parseNextLink(header: string | null): string | null {
  if (!header) return null;
  for (const part of header.split(",")) {
    const m = part.match(/<([^>]+)>\s*;\s*rel=['"]?next['"]?/);
    if (m) return m[1];
  }
  return null;
}
