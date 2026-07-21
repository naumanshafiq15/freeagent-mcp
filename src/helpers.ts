import { FreeAgentError } from "./client.js";

/** FreeAgent uses full URLs as resource identifiers. Accept either a URL or a bare numeric id. */
export function resourceUrl(base: string, kind: string, idOrUrl: string): string {
  if (idOrUrl.startsWith("https://")) return idOrUrl;
  return `${base}/${kind}/${idOrUrl}`;
}

/** Extract the numeric id from a FreeAgent resource URL for compact display. */
export function idFromUrl(url: string | undefined | null): string | undefined {
  if (!url) return undefined;
  const m = url.match(/\/(\d+)$/);
  return m ? m[1] : url;
}

export interface ToolResult {
  [key: string]: unknown;
  content: { type: "text"; text: string }[];
  isError?: boolean;
}

export function jsonResult(data: unknown): ToolResult {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}

export function textResult(text: string): ToolResult {
  return { content: [{ type: "text", text }] };
}

export function errorResult(err: unknown): ToolResult {
  let text: string;
  if (err instanceof FreeAgentError) {
    text = `FreeAgent API error (HTTP ${err.status}): ${
      typeof err.body === "object" ? JSON.stringify(err.body) : err.message
    }`;
  } else {
    text = err instanceof Error ? err.message : String(err);
  }
  return { content: [{ type: "text", text }], isError: true };
}

/** Wrap a tool handler with uniform error reporting. */
export function safe<A>(fn: (args: A) => Promise<ToolResult>): (args: A) => Promise<ToolResult> {
  return async (args: A) => {
    try {
      return await fn(args);
    } catch (err) {
      return errorResult(err);
    }
  };
}

/** Attach list-pagination metadata to a result payload. */
export function listPayload<T>(
  key: string,
  result: { items: T[]; totalCount?: number; truncated: boolean }
): Record<string, unknown> {
  return {
    [key]: result.items,
    count: result.items.length,
    ...(result.totalCount !== undefined ? { total_count: result.totalCount } : {}),
    ...(result.truncated
      ? { note: "Results truncated — narrow the date range or filters to see the rest." }
      : {}),
  };
}
