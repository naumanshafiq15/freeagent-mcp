import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { FreeAgentClient } from "../client.js";
import { Config } from "../config.js";
import { jsonResult, listPayload, resourceUrl, safe } from "../helpers.js";
import { JournalSet, LedgerTransaction, VatReturn } from "../types.js";

export function registerAccountingTools(server: McpServer, client: FreeAgentClient, config: Config) {
  const url = (kind: string, id: string) => resourceUrl(config.apiBase, kind, id);

  server.registerTool(
    "list_ledger_transactions",
    {
      description:
        "List general-ledger accounting transactions (double-entry lines). Credits are negative debit_values. Date range must be ≤ 12 months or within one accounting year. Useful for auditing what an explanation/invoice posted where.",
      inputSchema: {
        from_date: z.string().optional().describe("YYYY-MM-DD"),
        to_date: z.string().optional().describe("YYYY-MM-DD"),
        nominal_code: z.string().optional().describe("Filter to one nominal code, e.g. '750-1' or '285'"),
      },
    },
    safe(async (args) => {
      const result = await client.getPaginated<LedgerTransaction>(
        "/accounting/transactions",
        "transactions",
        args
      );
      return jsonResult(listPayload("transactions", result));
    })
  );

  server.registerTool(
    "get_trial_balance",
    {
      description:
        "Trial balance summary: balance per category/nominal code (credits negative). Without dates, reflects today.",
      inputSchema: {
        from_date: z.string().optional().describe("YYYY-MM-DD"),
        to_date: z.string().optional().describe("YYYY-MM-DD"),
      },
    },
    safe(async (args) => {
      const data = await client.get("/accounting/trial_balance/summary", args);
      return jsonResult(data);
    })
  );

  server.registerTool(
    "get_balance_sheet",
    {
      description: "Balance sheet as at a date (defaults to today).",
      inputSchema: { as_at_date: z.string().optional().describe("YYYY-MM-DD") },
    },
    safe(async (args) => {
      const data = await client.get("/accounting/balance_sheet", args);
      return jsonResult(data);
    })
  );

  server.registerTool(
    "get_profit_and_loss",
    {
      description:
        "Profit & loss summary for a period. Pass from_date/to_date (≤12 months) or accounting_period like '2024/25'. Defaults to the current accounting period to date.",
      inputSchema: {
        from_date: z.string().optional().describe("YYYY-MM-DD"),
        to_date: z.string().optional().describe("YYYY-MM-DD"),
        accounting_period: z.string().optional().describe("e.g. '2024/25' — alternative to dates"),
      },
    },
    safe(async (args) => {
      const data = await client.get("/accounting/profit_and_loss/summary", args);
      return jsonResult(data);
    })
  );

  server.registerTool(
    "get_cashflow",
    {
      description: "Historic cashflow (incoming/outgoing totals by month) for a date range.",
      inputSchema: {
        from_date: z.string().optional().describe("YYYY-MM-DD"),
        to_date: z.string().optional().describe("YYYY-MM-DD"),
      },
    },
    safe(async (args) => {
      const data = await client.get("/cashflow", args);
      return jsonResult(data);
    })
  );

  server.registerTool(
    "list_vat_returns",
    {
      description:
        "List VAT returns (filing status, due dates, payments). Use get_vat_return for the box-by-box breakdown.",
      inputSchema: {},
    },
    safe(async () => {
      const result = await client.getPaginated<VatReturn>("/vat_returns", "vat_returns");
      return jsonResult(listPayload("vat_returns", result));
    })
  );

  server.registerTool(
    "get_vat_return",
    {
      description: "Get one VAT return with its breakdown. Identified by period end date.",
      inputSchema: {
        period_ends_on: z.string().describe("VAT period end date YYYY-MM-DD"),
      },
    },
    safe(async ({ period_ends_on }) => {
      const data = await client.get(`/vat_returns/${period_ends_on}`);
      return jsonResult(data);
    })
  );

  server.registerTool(
    "list_journal_sets",
    {
      description: "List manual journal sets (optionally by date range or tag).",
      inputSchema: {
        from_date: z.string().optional().describe("YYYY-MM-DD"),
        to_date: z.string().optional().describe("YYYY-MM-DD"),
        updated_since: z.string().optional(),
        tag: z.string().optional(),
      },
    },
    safe(async (args) => {
      const result = await client.getPaginated<JournalSet>("/journal_sets", "journal_sets", args);
      return jsonResult(listPayload("journal_sets", result));
    })
  );

  server.registerTool(
    "create_journal_set",
    {
      description:
        "Create a manual journal set. Entries must balance: debit_values (credits negative) sum to zero. Use category URLs or nominal codes.",
      inputSchema: {
        dated_on: z.string().describe("YYYY-MM-DD"),
        description: z.string(),
        journal_entries: z
          .array(
            z.object({
              category: z.string().describe("Category URL or nominal code"),
              debit_value: z.string().describe("Decimal string; negative = credit"),
              description: z.string().optional(),
              user: z.string().optional().describe("User URL/id for user-linked categories"),
            })
          )
          .min(2),
      },
    },
    safe(async ({ dated_on, description, journal_entries }) => {
      const sum = journal_entries.reduce((s, e) => s + Number(e.debit_value), 0);
      if (Math.abs(sum) > 0.005) {
        throw new Error(`Journal entries must balance; debit_values sum to ${sum.toFixed(2)}`);
      }
      const body = {
        journal_set: {
          dated_on,
          description,
          journal_entries: journal_entries.map((e) => ({
            ...e,
            category: url("categories", e.category),
            ...(e.user ? { user: url("users", e.user) } : {}),
          })),
        },
      };
      const data = await client.post("/journal_sets", body);
      return jsonResult(data);
    })
  );
}
