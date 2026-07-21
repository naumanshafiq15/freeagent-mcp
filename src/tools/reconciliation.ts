import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { FreeAgentClient } from "../client.js";
import { Config } from "../config.js";
import { idFromUrl, jsonResult, resourceUrl, safe } from "../helpers.js";
import { BankTransaction, Bill, Contact, Invoice } from "../types.js";

interface MatchCandidate {
  kind: "invoice" | "bill" | "transfer";
  target: string;
  reference?: string;
  contact_name?: string;
  amount: string;
  dated_on?: string;
  due_on?: string;
  confidence: "exact" | "probable" | "possible";
  reasons: string[];
}

interface TransactionSuggestion {
  bank_transaction: string;
  dated_on: string;
  description: string;
  amount: string;
  unexplained_amount: string;
  candidates: MatchCandidate[];
}

const DAY_MS = 86_400_000;

function dayDiff(a: string, b: string): number {
  return Math.abs(new Date(a).getTime() - new Date(b).getTime()) / DAY_MS;
}

/** Tokenise a bank statement description for fuzzy reference/name matching. */
function tokens(s: string | undefined): string[] {
  return (s ?? "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);
}

function nameMatches(description: string, name: string | undefined): boolean {
  if (!name) return false;
  const descTokens = new Set(tokens(description));
  const nameTokens = tokens(name);
  if (nameTokens.length === 0) return false;
  const hits = nameTokens.filter((t) => descTokens.has(t)).length;
  return hits >= Math.max(1, Math.ceil(nameTokens.length / 2));
}

export function registerReconciliationTools(server: McpServer, client: FreeAgentClient, config: Config) {
  const url = (kind: string, id: string) => resourceUrl(config.apiBase, kind, id);

  server.registerTool(
    "suggest_reconciliation_matches",
    {
      description:
        "Reconciliation assistant: fetches unexplained bank transactions for an account and suggests matches — open/overdue invoices for money in, open/overdue bills for money out, and possible transfers (opposite-amount unexplained transactions in other accounts). " +
        "Ranks candidates by amount match, date proximity and contact/reference appearing in the statement description. " +
        "Review the suggestions, then apply them with explain_bank_transaction. Amount tolerance defaults to 0.01.",
      inputSchema: {
        bank_account: z.string().describe("Bank account URL or numeric id"),
        from_date: z.string().optional().describe("Only consider transactions on/after this date (YYYY-MM-DD)"),
        to_date: z.string().optional().describe("Only consider transactions on/before this date (YYYY-MM-DD)"),
        max_transactions: z.number().optional().describe("Limit number of unexplained transactions processed (default 50)"),
      },
    },
    safe(async ({ bank_account, from_date, to_date, max_transactions = 50 }) => {
      const accountUrl = url("bank_accounts", bank_account);

      const [txResult, invResult, billResult, contactResult, accountsData] = await Promise.all([
        client.getPaginated<BankTransaction>("/bank_transactions", "bank_transactions", {
          bank_account: accountUrl,
          view: "unexplained",
          from_date,
          to_date,
        }),
        client.getPaginated<Invoice>("/invoices", "invoices", { view: "open_or_overdue" }),
        client.getPaginated<Bill>("/bills", "bills", { view: "open_or_overdue" }),
        client.getPaginated<Contact>("/contacts", "contacts", { view: "all" }),
        client.get<{ bank_accounts: { url: string; name: string }[] }>("/bank_accounts"),
      ]);

      const contactName = new Map(
        contactResult.items.map((c) => [
          c.url,
          c.organisation_name || [c.first_name, c.last_name].filter(Boolean).join(" "),
        ])
      );
      const accountName = new Map(accountsData.bank_accounts.map((a) => [a.url, a.name]));

      // Unexplained transactions in *other* accounts, for transfer detection
      const otherAccounts = accountsData.bank_accounts.filter((a) => a.url !== accountUrl);
      const otherTxLists = await Promise.all(
        otherAccounts.slice(0, 10).map(async (a) => {
          const r = await client.getPaginated<BankTransaction>(
            "/bank_transactions",
            "bank_transactions",
            { bank_account: a.url, view: "unexplained", from_date, to_date },
            1
          );
          return r.items;
        })
      );
      const otherUnexplained = otherTxLists.flat();

      const transactions = txResult.items.slice(0, max_transactions);
      const suggestions: TransactionSuggestion[] = [];

      for (const tx of transactions) {
        const amount = Number(tx.unexplained_amount || tx.amount);
        const candidates: MatchCandidate[] = [];

        if (amount > 0) {
          // Money in → look for open invoices
          for (const inv of invResult.items) {
            const due = Number(inv.due_value ?? NaN);
            const total = Number(inv.total_value ?? NaN);
            const amountExact = Math.abs(due - amount) <= 0.01 || Math.abs(total - amount) <= 0.01;
            if (!amountExact) continue;
            const reasons = [`amount matches invoice ${Math.abs(due - amount) <= 0.01 ? "due" : "total"} value (${amount.toFixed(2)})`];
            const cName = contactName.get(inv.contact);
            let confidence: MatchCandidate["confidence"] = "possible";
            if (inv.dated_on && dayDiff(tx.dated_on, inv.dated_on) <= 60) {
              reasons.push("invoice dated within 60 days");
              confidence = "probable";
            }
            const refInDesc =
              inv.reference && tokens(tx.description).includes(inv.reference.toLowerCase());
            if (refInDesc) reasons.push(`reference '${inv.reference}' appears in description`);
            if (nameMatches(tx.description, cName)) reasons.push(`contact name '${cName}' appears in description`);
            if (refInDesc || nameMatches(tx.description, cName)) confidence = "exact";
            candidates.push({
              kind: "invoice",
              target: inv.url,
              reference: inv.reference,
              contact_name: cName,
              amount: inv.due_value ?? inv.total_value ?? "",
              dated_on: inv.dated_on,
              due_on: inv.due_on,
              confidence,
              reasons,
            });
          }
        } else if (amount < 0) {
          // Money out → look for open bills
          for (const bill of billResult.items) {
            const due = Number(bill.due_value ?? NaN);
            const total = Number(bill.total_value ?? NaN);
            const target = Math.abs(amount);
            const amountExact = Math.abs(due - target) <= 0.01 || Math.abs(total - target) <= 0.01;
            if (!amountExact) continue;
            const reasons = [`amount matches bill ${Math.abs(due - target) <= 0.01 ? "due" : "total"} value (${target.toFixed(2)})`];
            const cName = contactName.get(bill.contact);
            let confidence: MatchCandidate["confidence"] = "possible";
            if (bill.dated_on && dayDiff(tx.dated_on, bill.dated_on) <= 60) {
              reasons.push("bill dated within 60 days");
              confidence = "probable";
            }
            const refInDesc =
              bill.reference && tokens(tx.description).includes(bill.reference.toLowerCase());
            if (refInDesc) reasons.push(`reference '${bill.reference}' appears in description`);
            if (nameMatches(tx.description, cName)) reasons.push(`supplier name '${cName}' appears in description`);
            if (refInDesc || nameMatches(tx.description, cName)) confidence = "exact";
            candidates.push({
              kind: "bill",
              target: bill.url,
              reference: bill.reference,
              contact_name: cName,
              amount: bill.due_value ?? bill.total_value ?? "",
              dated_on: bill.dated_on,
              due_on: bill.due_on,
              confidence,
              reasons,
            });
          }
        }

        // Transfers: opposite-signed unexplained transaction of same magnitude in another account, close in date
        for (const other of otherUnexplained) {
          const otherAmount = Number(other.unexplained_amount || other.amount);
          if (Math.abs(otherAmount + amount) <= 0.01 && dayDiff(tx.dated_on, other.dated_on) <= 5) {
            candidates.push({
              kind: "transfer",
              target: other.bank_account,
              contact_name: accountName.get(other.bank_account),
              amount: other.amount,
              dated_on: other.dated_on,
              confidence: dayDiff(tx.dated_on, other.dated_on) <= 1 ? "probable" : "possible",
              reasons: [
                `opposite unexplained transaction of ${other.amount} in account '${accountName.get(other.bank_account) ?? idFromUrl(other.bank_account)}' on ${other.dated_on}`,
              ],
            });
          }
        }

        const order = { exact: 0, probable: 1, possible: 2 };
        candidates.sort((a, b) => order[a.confidence] - order[b.confidence]);

        suggestions.push({
          bank_transaction: tx.url,
          dated_on: tx.dated_on,
          description: tx.description,
          amount: tx.amount,
          unexplained_amount: tx.unexplained_amount,
          candidates: candidates.slice(0, 5),
        });
      }

      const matched = suggestions.filter((s) => s.candidates.length > 0);
      const unmatched = suggestions.filter((s) => s.candidates.length === 0);

      return jsonResult({
        account: accountUrl,
        unexplained_count: txResult.items.length,
        processed: transactions.length,
        with_candidates: matched,
        no_candidates: unmatched.map((s) => ({
          bank_transaction: s.bank_transaction,
          dated_on: s.dated_on,
          description: s.description,
          amount: s.amount,
        })),
        next_step:
          "Confirm each suggestion with the user, then call explain_bank_transaction (paid_invoice / paid_bill / transfer_bank_account, or a category for unmatched items). Money-out explanations need a NEGATIVE gross_value.",
      });
    })
  );
}
