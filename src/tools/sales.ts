import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { FreeAgentClient } from "../client.js";
import { Config } from "../config.js";
import { jsonResult, listPayload, resourceUrl, safe } from "../helpers.js";
import { CreditNote, Estimate, Invoice } from "../types.js";

const invoiceItemSchema = z.object({
  description: z.string(),
  item_type: z
    .string()
    .optional()
    .describe("Hours, Days, Weeks, Months, Years, Products, Services, Training, Expenses, Comment, Discount, Credit, VAT, Stock; omit for 'No Unit'"),
  quantity: z.string().optional().describe("Decimal string, defaults to 0"),
  price: z.string().optional().describe("Unit price (required for non-time item types)"),
  sales_tax_rate: z.string().optional().describe("e.g. '20.0'"),
  sales_tax_status: z.enum(["TAXABLE", "EXEMPT"]).optional(),
  category: z.string().optional().describe("Category URL or nominal code"),
  project: z.string().optional(),
});

export function registerSalesTools(server: McpServer, client: FreeAgentClient, config: Config) {
  const url = (kind: string, id: string) => resourceUrl(config.apiBase, kind, id);

  server.registerTool(
    "list_invoices",
    {
      description:
        "List invoices. view='open_or_overdue' is the go-to for finding unpaid invoices to match against incoming bank transactions. due_value shows the outstanding amount.",
      inputSchema: {
        view: z
          .string()
          .optional()
          .describe(
            "all, recent_open_or_overdue, open, overdue, open_or_overdue, draft, paid, scheduled_to_email, thank_you_emails, reminder_emails, or last_N_months (e.g. last_3_months)"
          ),
        contact: z.string().optional().describe("Filter by contact URL/id"),
        project: z.string().optional().describe("Filter by project URL/id"),
        updated_since: z.string().optional().describe("ISO 8601 timestamp"),
        sort: z.string().optional().describe("created_at or updated_at; prefix - for descending"),
        nested_invoice_items: z.boolean().optional().describe("Include line items in the list"),
      },
    },
    safe(async ({ contact, project, ...rest }) => {
      const result = await client.getPaginated<Invoice>("/invoices", "invoices", {
        ...rest,
        contact: contact ? url("contacts", contact) : undefined,
        project: project ? url("projects", project) : undefined,
      });
      return jsonResult(listPayload("invoices", result));
    })
  );

  server.registerTool(
    "get_invoice",
    {
      description: "Get a single invoice with its line items.",
      inputSchema: { invoice: z.string().describe("Invoice URL or numeric id") },
    },
    safe(async ({ invoice }) => jsonResult(await client.get(url("invoices", invoice))))
  );

  server.registerTool(
    "create_invoice",
    {
      description:
        "Create a draft invoice. New invoices always start as Draft — use update_invoice_status to mark as sent.",
      inputSchema: {
        contact: z.string().describe("Contact URL or numeric id"),
        dated_on: z.string().describe("YYYY-MM-DD"),
        payment_terms_in_days: z.number().describe("0 = due on receipt"),
        reference: z.string().optional().describe("Omit to use the global invoice sequence"),
        currency: z.string().optional(),
        comments: z.string().optional().describe("Footer text"),
        po_reference: z.string().optional(),
        ec_status: z.string().optional(),
        invoice_items: z.array(invoiceItemSchema).optional(),
      },
    },
    safe(async ({ contact, invoice_items, ...rest }) => {
      const body = {
        invoice: {
          contact: url("contacts", contact),
          ...rest,
          ...(invoice_items
            ? {
                invoice_items: invoice_items.map((i) => ({
                  ...i,
                  ...(i.category ? { category: url("categories", i.category) } : {}),
                  ...(i.project ? { project: url("projects", i.project) } : {}),
                })),
              }
            : {}),
        },
      };
      return jsonResult(await client.post("/invoices", body));
    })
  );

  server.registerTool(
    "update_invoice_status",
    {
      description: "Transition an invoice's status: mark as sent, scheduled, draft or cancelled.",
      inputSchema: {
        invoice: z.string().describe("Invoice URL or numeric id"),
        transition: z.enum(["mark_as_sent", "mark_as_scheduled", "mark_as_draft", "mark_as_cancelled"]),
      },
    },
    safe(async ({ invoice, transition }) => {
      await client.put(`${url("invoices", invoice)}/transitions/${transition}`);
      return jsonResult({ ok: true, transition });
    })
  );

  server.registerTool(
    "list_credit_notes",
    {
      description: "List credit notes (view: all, open, overdue, open_or_overdue, draft, refunded, recent_open_or_overdue, last_N_months).",
      inputSchema: {
        view: z.string().optional(),
        contact: z.string().optional().describe("Filter by contact URL/id"),
        updated_since: z.string().optional(),
      },
    },
    safe(async ({ contact, ...rest }) => {
      const result = await client.getPaginated<CreditNote>("/credit_notes", "credit_notes", {
        ...rest,
        contact: contact ? url("contacts", contact) : undefined,
      });
      return jsonResult(listPayload("credit_notes", result));
    })
  );

  server.registerTool(
    "list_estimates",
    {
      description: "List estimates (view: all, recent, draft, non_draft, sent, approved, rejected, invoiced).",
      inputSchema: {
        view: z.string().optional(),
        updated_since: z.string().optional(),
      },
    },
    safe(async (args) => {
      const result = await client.getPaginated<Estimate>("/estimates", "estimates", args);
      return jsonResult(listPayload("estimates", result));
    })
  );
}
