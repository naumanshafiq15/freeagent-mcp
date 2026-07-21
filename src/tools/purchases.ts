import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { FreeAgentClient } from "../client.js";
import { Config } from "../config.js";
import { jsonResult, listPayload, resourceUrl, safe } from "../helpers.js";
import { Bill, Expense } from "../types.js";

export function registerPurchaseTools(server: McpServer, client: FreeAgentClient, config: Config) {
  const url = (kind: string, id: string) => resourceUrl(config.apiBase, kind, id);

  server.registerTool(
    "list_bills",
    {
      description:
        "List supplier bills. view='open_or_overdue' finds unpaid bills to match against outgoing bank transactions. due_value shows the outstanding amount.",
      inputSchema: {
        view: z
          .string()
          .optional()
          .describe("all, open, overdue, open_or_overdue, open_or_overdue_payments, open_or_overdue_refunds, paid, recurring, hire_purchase, cis"),
        contact: z.string().optional().describe("Filter by contact URL/id"),
        project: z.string().optional().describe("Filter by project URL/id"),
        from_date: z.string().optional().describe("YYYY-MM-DD"),
        to_date: z.string().optional().describe("YYYY-MM-DD"),
        updated_since: z.string().optional(),
        nested_bill_items: z.boolean().optional().describe("Include line items in the list"),
      },
    },
    safe(async ({ contact, project, ...rest }) => {
      const result = await client.getPaginated<Bill>("/bills", "bills", {
        ...rest,
        contact: contact ? url("contacts", contact) : undefined,
        project: project ? url("projects", project) : undefined,
      });
      return jsonResult(listPayload("bills", result));
    })
  );

  server.registerTool(
    "get_bill",
    {
      description: "Get a single bill with its line items.",
      inputSchema: { bill: z.string().describe("Bill URL or numeric id") },
    },
    safe(async ({ bill }) => jsonResult(await client.get(url("bills", bill))))
  );

  server.registerTool(
    "create_bill",
    {
      description: "Create a supplier bill with line items (each item needs a category and total_value including tax).",
      inputSchema: {
        contact: z.string().describe("Contact URL or numeric id (the supplier)"),
        reference: z.string(),
        dated_on: z.string().describe("YYYY-MM-DD"),
        due_on: z.string().describe("YYYY-MM-DD"),
        currency: z.string().optional(),
        comments: z.string().optional(),
        ec_status: z.string().optional(),
        bill_items: z
          .array(
            z.object({
              category: z.string().describe("Category URL or nominal code"),
              total_value: z.string().describe("Including tax; decimal string"),
              description: z.string().optional(),
              sales_tax_rate: z.string().optional().describe("e.g. '20.0'"),
              sales_tax_status: z.enum(["TAXABLE", "EXEMPT", "OUT_OF_SCOPE"]).optional(),
              quantity: z.string().optional(),
              project: z.string().optional(),
            })
          )
          .min(1)
          .max(40),
      },
    },
    safe(async ({ contact, bill_items, ...rest }) => {
      const body = {
        bill: {
          contact: url("contacts", contact),
          ...rest,
          bill_items: bill_items.map((i) => ({
            ...i,
            category: url("categories", i.category),
            ...(i.project ? { project: url("projects", i.project) } : {}),
          })),
        },
      };
      return jsonResult(await client.post("/bills", body));
    })
  );

  server.registerTool(
    "list_expenses",
    {
      description: "List out-of-pocket expenses claimed by users (money owed back to them).",
      inputSchema: {
        view: z.enum(["recent", "recurring"]).optional(),
        from_date: z.string().optional().describe("YYYY-MM-DD"),
        to_date: z.string().optional().describe("YYYY-MM-DD"),
        updated_since: z.string().optional(),
        project: z.string().optional().describe("Filter by project URL/id"),
      },
    },
    safe(async ({ project, ...rest }) => {
      const result = await client.getPaginated<Expense>("/expenses", "expenses", {
        ...rest,
        project: project ? url("projects", project) : undefined,
      });
      return jsonResult(listPayload("expenses", result));
    })
  );
}
