#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadConfig } from "./config.js";
import { FreeAgentClient } from "./client.js";
import { readTokens } from "./token-store.js";
import { createFreeAgentServer } from "./server.js";

const config = loadConfig();
const client = new FreeAgentClient(config);
const server = createFreeAgentServer(client, config);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error(
  `freeagent-mcp running (${config.sandbox ? "sandbox" : "production"}, ` +
    `org: ${readTokens(config.tokenPath)?.company?.name ?? "not connected"}, tokens: ${config.tokenPath})`
);
