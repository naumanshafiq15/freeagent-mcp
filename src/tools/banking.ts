import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { FreeAgentClient } from "../client.js";
import { Config } from "../config.js";
import { jsonResult, listPayload, resourceUrl, safe } from "../helpers.js";
import {
  BankAccount,
  BankTransaction,
  BankTransactionExplanation,
  StatementLine,
} from "../types.js";

const explanationFields = {
  dated_on: z.string().optional().describe("Explanation date YYYY-MM-DD (defaults to the transaction date behaviour server-side)"),
  gross_value: z
    .string()
    .optional()
    .describe("Amount as decimal string; NEGATIVE for money out, positive for money in (e.g. '-120.50')"),
  description: z.string().optional(),
  category: z
    .string()
    .optional()
    .describe("Category URL or nominal code, for plain money in/out. Omit when paid_invoice/paid_bill/transfer_bank_account is set"),
  paid_invoice: z.string().optional().describe("Invoice URL/id — explain as a customer payment of this invoice"),
  paid_bill: z.string().optional().describe("Bill URL/id — explain as payment of this supplier bill"),
  paid_user: z.string().optional().describe("User URL/id — for expense repayments/drawings (combine with a user-type category)"),
  transfer_bank_account: z.string().optional().describe("Other bank account URL/id — explain as a transfer between own accounts"),
  foreign_currency_value: z.string().optional().describe("Amount in the invoice/bill's foreign currency, if different from the account currency"),
  project: z.string().optional().describe("Project URL/id to link spend to"),
  rebill_type: z.enum(["cost", "markup", "price"]).optional(),
  rebill_factor: z.string().optional(),
  receipt_reference: z.string().optional(),
  cheque_number: z.string().optional(),
  sales_tax_status: z.enum(["TAXABLE", "EXEMPT", "OUT_OF_SCOPE"]).optional(),
  sales_tax_rate: z.string().optional().describe("VAT rate percentage, e.g. '20.0'"),
  sales_tax_value: z.string().optional(),
  ec_status: z.string().optional().describe("'UK/Non-EC', 'EC Goods', 'EC Services', 'Reverse Charge' or 'EC VAT MOSS'"),
  marked_for_review: z.boolean().optional(),
};

export function registerBankingTools(server: McpServer, client: FreeAgentClient, config: Config) {
  const url = (kind: string, id: string) => resourceUrl(config.apiBase, kind, id);

  server.registerTool(
    "list_bank_accounts",
    {
      description:
        "List FreeAgent bank accounts with balances. Optionally filter by type. Bank account URLs from here are needed for listing transactions.",
      inputSchema: {
        view: z
          .enum(["standard_bank_accounts", "credit_card_accounts", "paypal_accounts"])
          .optional(),
      },
    },
    safe(async ({ view }) => {
      const result = await client.getPaginated<BankAccount>("/bank_accounts", "bank_accounts", {
        view,
      });
      return jsonResult(listPayload("bank_accounts", result));
    })
  );

  server.registerTool(
    "list_bank_transactions",
    {
      description:
        "List bank transactions (statement lines) for a bank account. Use view='unexplained' to find lines needing reconciliation — unexplained_amount shows what remains to explain. view='marked_for_review' shows auto-explained items awaiting approval.",
      inputSchema: {
        bank_account: z.string().describe("Bank account URL or numeric id (required)"),
        view: z
          .enum(["all", "unexplained", "explained", "manual", "imported", "marked_for_review"])
          .optional(),
        from_date: z.string().optional().describe("YYYY-MM-DD"),
        to_date: z.string().optional().describe("YYYY-MM-DD"),
        updated_since: z.string().optional().describe("ISO 8601 timestamp"),
      },
    },
    safe(async ({ bank_account, view, from_date, to_date, updated_since }) => {
      const result = await client.getPaginated<BankTransaction>(
        "/bank_transactions",
        "bank_transactions",
        {
          bank_account: url("bank_accounts", bank_account),
          view,
          from_date,
          to_date,
          updated_since,
        }
      );
      return jsonResult(listPayload("bank_transactions", result));
    })
  );

  server.registerTool(
    "get_bank_transaction",
    {
      description:
        "Get a single bank transaction including its nested explanations (how it was reconciled).",
      inputSchema: { transaction: z.string().describe("Bank transaction URL or numeric id") },
    },
    safe(async ({ transaction }) => {
      const data = await client.get(url("bank_transactions", transaction));
      return jsonResult(data);
    })
  );

  server.registerTool(
    "explain_bank_transaction",
    {
      description:
        "Create a bank transaction explanation — the core reconciliation action. Recipes: " +
        "(1) money in/out with a category: set category (+ description); " +
        "(2) customer invoice payment: set paid_invoice; " +
        "(3) supplier bill payment: set paid_bill; " +
        "(4) transfer between own accounts: set transfer_bank_account; " +
        "(5) money to/from a user (expenses/drawings): set paid_user + a user-type category; " +
        "(6) split: call multiple times with partial gross_values until unexplained_amount is 0. " +
        "Provide either bank_transaction (explain an existing statement line) OR bank_account (creates and explains a new manual transaction).",
      inputSchema: {
        bank_transaction: z.string().optional().describe("Bank transaction URL/id to explain"),
        bank_account: z
          .string()
          .optional()
          .describe("Bank account URL/id — only when creating a new manual transaction instead"),
        ...explanationFields,
      },
    },
    safe(async ({ bank_transaction, bank_account, category, paid_invoice, paid_bill, paid_user, transfer_bank_account, project, ...rest }) => {
      if (!bank_transaction && !bank_account) {
        throw new Error("Provide either bank_transaction or bank_account");
      }
      const body = {
        bank_transaction_explanation: {
          ...(bank_transaction ? { bank_transaction: url("bank_transactions", bank_transaction) } : {}),
          ...(bank_account ? { bank_account: url("bank_accounts", bank_account) } : {}),
          ...(category ? { category: url("categories", category) } : {}),
          ...(paid_invoice ? { paid_invoice: url("invoices", paid_invoice) } : {}),
          ...(paid_bill ? { paid_bill: url("bills", paid_bill) } : {}),
          ...(paid_user ? { paid_user: url("users", paid_user) } : {}),
          ...(transfer_bank_account
            ? { transfer_bank_account: url("bank_accounts", transfer_bank_account) }
            : {}),
          ...(project ? { project: url("projects", project) } : {}),
          ...rest,
        },
      };
      const data = await client.post("/bank_transaction_explanations", body);
      return jsonResult(data);
    })
  );

  server.registerTool(
    "update_bank_transaction_explanation",
    {
      description:
        "Update an existing bank transaction explanation. Check is_locked/locked_attributes first — locked attributes cannot be changed.",
      inputSchema: {
        explanation: z.string().describe("Explanation URL or numeric id"),
        ...explanationFields,
      },
    },
    safe(async ({ explanation, category, paid_invoice, paid_bill, paid_user, transfer_bank_account, project, ...rest }) => {
      const body = {
        bank_transaction_explanation: {
          ...(category ? { category: url("categories", category) } : {}),
          ...(paid_invoice ? { paid_invoice: url("invoices", paid_invoice) } : {}),
          ...(paid_bill ? { paid_bill: url("bills", paid_bill) } : {}),
          ...(paid_user ? { paid_user: url("users", paid_user) } : {}),
          ...(transfer_bank_account
            ? { transfer_bank_account: url("bank_accounts", transfer_bank_account) }
            : {}),
          ...(project ? { project: url("projects", project) } : {}),
          ...Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)),
        },
      };
      const data = await client.put(url("bank_transaction_explanations", explanation), body);
      return jsonResult(data);
    })
  );

  server.registerTool(
    "delete_bank_transaction_explanation",
    {
      description:
        "Delete a bank transaction explanation (un-reconcile). Only allowed when the explanation's is_deletable is true; restores the parent transaction's unexplained_amount.",
      inputSchema: { explanation: z.string().describe("Explanation URL or numeric id") },
    },
    safe(async ({ explanation }) => {
      await client.delete(url("bank_transaction_explanations", explanation));
      return jsonResult({ deleted: true });
    })
  );

  server.registerTool(
    "list_bank_transaction_explanations",
    {
      description: "List bank transaction explanations for a bank account (optionally by date range).",
      inputSchema: {
        bank_account: z.string().describe("Bank account URL or numeric id"),
        from_date: z.string().optional().describe("YYYY-MM-DD"),
        to_date: z.string().optional().describe("YYYY-MM-DD"),
        updated_since: z.string().optional().describe("ISO 8601 timestamp"),
      },
    },
    safe(async ({ bank_account, from_date, to_date, updated_since }) => {
      const result = await client.getPaginated<BankTransactionExplanation>(
        "/bank_transaction_explanations",
        "bank_transaction_explanations",
        { bank_account: url("bank_accounts", bank_account), from_date, to_date, updated_since }
      );
      return jsonResult(listPayload("bank_transaction_explanations", result));
    })
  );

  server.registerTool(
    "upload_bank_statement",
    {
      description:
        "Upload bank statement lines to an account as JSON (creates bank transactions to be explained). Use fitid per line for dedupe on re-upload.",
      inputSchema: {
        bank_account: z.string().describe("Bank account URL or numeric id"),
        statement: z
          .array(
            z.object({
              dated_on: z.string().describe("YYYY-MM-DD"),
              amount: z.number().describe("Negative = money out"),
              description: z.string().optional(),
              fitid: z.string().optional().describe("Unique id for dedupe"),
              transaction_type: z.string().optional().describe("e.g. CREDIT, DEBIT, XFER, PAYMENT, OTHER"),
            })
          )
          .describe("Statement lines to import"),
      },
    },
    safe(async ({ bank_account, statement }) => {
      const data = await client.request(
        "POST",
        "/bank_transactions/statement",
        {
          query: { bank_account: url("bank_accounts", bank_account) },
          body: { statement: statement as StatementLine[] },
        }
      );
      return jsonResult(data.data ?? { uploaded: statement.length });
    })
  );
}
