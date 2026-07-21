import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { FreeAgentClient } from "../client.js";
import { Config } from "../config.js";
import { jsonResult, listPayload, resourceUrl, safe } from "../helpers.js";
import { CategoriesResponse, Contact, Project, User } from "../types.js";

export function registerCoreDataTools(server: McpServer, client: FreeAgentClient, config: Config) {
  const url = (kind: string, id: string) => resourceUrl(config.apiBase, kind, id);

  server.registerTool(
    "get_company",
    {
      description:
        "Get company details: type, native currency, VAT registration status, accounting dates. Good first call to orient in an account.",
      inputSchema: {},
    },
    safe(async () => jsonResult(await client.get("/company")))
  );

  server.registerTool(
    "list_users",
    {
      description: "List users in the company (needed for paid_user explanations and expenses).",
      inputSchema: {},
    },
    safe(async () => {
      const result = await client.getPaginated<User>("/users", "users");
      return jsonResult(listPayload("users", result));
    })
  );

  server.registerTool(
    "list_categories",
    {
      description:
        "List all accounting categories in four groups (income 001-049, cost_of_sales 096-199, admin_expenses 200-399, general). Category URLs embed the nominal code. Use these when explaining bank transactions, creating bills or journals.",
      inputSchema: {
        sub_accounts: z
          .boolean()
          .optional()
          .describe("Include sub-accounts like per-bank-account (750-1) and per-user (901-1) codes"),
      },
    },
    safe(async ({ sub_accounts }) => {
      const data = await client.get<CategoriesResponse>("/categories", {
        sub_accounts,
      });
      // Compact: strip verbose per-category fields for the listing
      const compact = (cats: { url: string; description: string; nominal_code: string; auto_sales_tax_rate?: string }[] = []) =>
        cats.map((c) => ({
          nominal_code: c.nominal_code,
          description: c.description,
          url: c.url,
          ...(c.auto_sales_tax_rate ? { auto_sales_tax_rate: c.auto_sales_tax_rate } : {}),
        }));
      return jsonResult({
        income_categories: compact(data.income_categories),
        cost_of_sales_categories: compact(data.cost_of_sales_categories),
        admin_expenses_categories: compact(data.admin_expenses_categories),
        general_categories: compact(data.general_categories),
      });
    })
  );

  server.registerTool(
    "list_contacts",
    {
      description:
        "List contacts (customers and suppliers). Views: all, active (default), clients, suppliers, open_clients (unpaid invoices), open_suppliers (outstanding bills), hidden. account_balance is negative when the contact owes you.",
      inputSchema: {
        view: z.string().optional(),
        sort: z.string().optional().describe("name (default), created_at, updated_at; prefix - for descending"),
        updated_since: z.string().optional(),
      },
    },
    safe(async (args) => {
      const result = await client.getPaginated<Contact>("/contacts", "contacts", args);
      return jsonResult(listPayload("contacts", result));
    })
  );

  server.registerTool(
    "get_contact",
    {
      description: "Get a single contact.",
      inputSchema: { contact: z.string().describe("Contact URL or numeric id") },
    },
    safe(async ({ contact }) => jsonResult(await client.get(url("contacts", contact))))
  );

  server.registerTool(
    "create_contact",
    {
      description: "Create a contact. Provide organisation_name and/or first_name+last_name.",
      inputSchema: {
        organisation_name: z.string().optional(),
        first_name: z.string().optional(),
        last_name: z.string().optional(),
        email: z.string().optional(),
        phone_number: z.string().optional(),
        address1: z.string().optional(),
        town: z.string().optional(),
        postcode: z.string().optional(),
        country: z.string().optional(),
        default_payment_terms_in_days: z.number().optional(),
        charge_sales_tax: z.enum(["Auto", "Always", "Never"]).optional(),
      },
    },
    safe(async (args) => {
      if (!args.organisation_name && !(args.first_name && args.last_name)) {
        throw new Error("Provide organisation_name or first_name + last_name");
      }
      return jsonResult(await client.post("/contacts", { contact: args }));
    })
  );

  server.registerTool(
    "list_projects",
    {
      description: "List projects (status filter via view: active, completed, cancelled, hidden).",
      inputSchema: {
        view: z.string().optional(),
        contact: z.string().optional().describe("Filter by contact URL/id"),
        updated_since: z.string().optional(),
      },
    },
    safe(async ({ contact, ...rest }) => {
      const result = await client.getPaginated<Project>("/projects", "projects", {
        ...rest,
        contact: contact ? url("contacts", contact) : undefined,
      });
      return jsonResult(listPayload("projects", result));
    })
  );
}
