#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadConfig } from "./config.js";
import { FreeAgentClient } from "./client.js";
import { readTokens } from "./token-store.js";
import { registerAuthTools } from "./tools/auth.js";
import { registerBankingTools } from "./tools/banking.js";
import { registerSalesTools } from "./tools/sales.js";
import { registerPurchaseTools } from "./tools/purchases.js";
import { registerCoreDataTools } from "./tools/core-data.js";
import { registerAccountingTools } from "./tools/accounting.js";
import { registerReconciliationTools } from "./tools/reconciliation.js";

const config = loadConfig();
const client = new FreeAgentClient(config);

// The organisation is captured at authorization time so the assistant knows
// which FreeAgent account it is logged into without an extra API call.
const storedCompany = readTokens(config.tokenPath)?.company;
const instructions = storedCompany
  ? `Connected to the FreeAgent organisation "${storedCompany.name}"` +
    (storedCompany.subdomain ? ` (${storedCompany.subdomain})` : "") +
    (storedCompany.currency ? `, base currency ${storedCompany.currency}` : "") +
    `${config.sandbox ? " [SANDBOX]" : ""}. All tools operate on this organisation's books. ` +
    "Use check_auth_status to re-verify, or connect_freeagent with force=true to switch accounts."
  : "Not yet connected to a FreeAgent organisation. Run connect_freeagent to authorize, then check_auth_status to confirm which organisation is logged in.";

const server = new McpServer(
  {
    name: "freeagent",
    version: "0.1.0",
  },
  { instructions }
);

registerAuthTools(server, client, config);
registerCoreDataTools(server, client, config);
registerBankingTools(server, client, config);
registerSalesTools(server, client, config);
registerPurchaseTools(server, client, config);
registerAccountingTools(server, client, config);
registerReconciliationTools(server, client, config);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error(
  `freeagent-mcp running (${config.sandbox ? "sandbox" : "production"}, ` +
    `org: ${storedCompany?.name ?? "not connected"}, tokens: ${config.tokenPath})`
);
