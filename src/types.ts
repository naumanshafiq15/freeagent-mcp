/**
 * TypeScript types for the FreeAgent v2 API, hand-derived from
 * https://dev.freeagent.com/docs (no OpenAPI spec exists).
 * See docs/api/*.md in this repo for the indexed reference.
 *
 * Conventions:
 * - Resources are identified by full URL (`url` attribute); references to
 *   other resources are also URLs.
 * - Monetary values are decimal strings (e.g. "-730.0").
 * - Dates are "YYYY-MM-DD"; timestamps are ISO 8601 UTC.
 */

// ---------------------------------------------------------------- Banking

export type BankAccountType = "StandardBankAccount" | "CreditCardAccount" | "EcommerceAccount";

export interface BankAccount {
  url: string;
  type: BankAccountType;
  name: string;
  bank_name?: string;
  currency: string;
  is_personal: boolean;
  is_primary?: boolean;
  status?: "active" | "hidden";
  opening_balance?: string;
  current_balance: string;
  latest_activity_date?: string;
  account_number?: string;
  sort_code?: string;
  iban?: string;
  bic?: string;
  email?: string;
  created_at: string;
  updated_at: string;
}

export interface BankTransaction {
  url: string;
  amount: string;
  bank_account: string;
  dated_on: string;
  description: string;
  full_description?: string;
  uploaded_at?: string;
  unexplained_amount: string;
  is_manual: boolean;
  transaction_id?: string;
  matching_transactions_count?: number;
  bank_transaction_explanations?: BankTransactionExplanation[];
  created_at: string;
  updated_at: string;
}

export interface BankTransactionExplanation {
  url: string;
  bank_transaction?: string;
  bank_account?: string;
  dated_on: string;
  description?: string;
  gross_value: string;
  category?: string;
  entry_type?: string;
  type?: string;
  paid_invoice?: string;
  paid_bill?: string;
  paid_user?: string;
  transfer_bank_account?: string;
  foreign_currency_value?: string;
  project?: string;
  rebill_type?: "cost" | "markup" | "price";
  rebill_factor?: string;
  receipt_reference?: string;
  cheque_number?: string;
  sales_tax_status?: "TAXABLE" | "EXEMPT" | "OUT_OF_SCOPE";
  sales_tax_rate?: string;
  sales_tax_value?: string;
  ec_status?: string;
  place_of_supply?: string;
  stock_item?: string;
  stock_altering_quantity?: number;
  capital_asset?: string;
  disposed_asset?: string;
  marked_for_review?: boolean;
  is_money_in?: boolean;
  is_money_out?: boolean;
  is_locked?: boolean;
  locked_attributes?: string[];
  locked_reason?: string;
  is_deletable?: boolean;
  attachment?: Attachment | AttachmentUpload;
  updated_at?: string;
}

export interface Attachment {
  url: string;
  content_type: string;
  file_name: string;
  file_size: number;
  description?: string;
}

export interface AttachmentUpload {
  data: string; // base64
  file_name: string;
  content_type: string;
  description?: string;
}

export interface BankFeed {
  url: string;
  bank_account: string;
  state: string;
  feed_type: "api" | "open_banking";
  bank_service_name?: string;
  sca_expires_at?: string;
  created_at: string;
  updated_at: string;
}

export interface StatementLine {
  dated_on: string;
  amount?: number;
  description?: string;
  fitid?: string;
  transaction_type?: string;
}

// ---------------------------------------------------------------- Sales

export interface InvoiceItem {
  url?: string;
  position?: number;
  item_type?: string;
  quantity?: string;
  description?: string;
  price?: string;
  sales_tax_rate?: string;
  sales_tax_status?: string;
  second_sales_tax_rate?: string;
  category?: string;
  project?: string;
  stock_item?: string;
}

export interface Invoice {
  url: string;
  contact: string;
  project?: string;
  reference?: string;
  dated_on: string;
  due_on?: string;
  payment_terms_in_days?: number;
  currency?: string;
  exchange_rate?: string;
  net_value?: string;
  sales_tax_value?: string;
  total_value?: string;
  paid_value?: string;
  due_value?: string;
  status: string;
  long_status?: string;
  comments?: string;
  ec_status?: string;
  place_of_supply?: string;
  po_reference?: string;
  written_off_date?: string;
  paid_on?: string;
  invoice_items?: InvoiceItem[];
  payment_url?: string;
  created_at?: string;
  updated_at?: string;
}

export interface CreditNote {
  url: string;
  contact: string;
  reference?: string;
  dated_on: string;
  currency?: string;
  net_value?: string;
  total_value?: string;
  paid_value?: string;
  due_value?: string;
  status: string;
  credit_note_items?: InvoiceItem[];
  created_at?: string;
  updated_at?: string;
}

export interface Estimate {
  url: string;
  contact: string;
  reference?: string;
  dated_on: string;
  currency?: string;
  net_value?: string;
  total_value?: string;
  status: string;
  estimate_items?: InvoiceItem[];
  created_at?: string;
  updated_at?: string;
}

// ---------------------------------------------------------------- Purchases

export interface BillItem {
  url?: string;
  category?: string;
  description?: string;
  total_value?: string;
  sales_tax_rate?: string;
  sales_tax_value?: string;
  second_sales_tax_rate?: string;
  project?: string;
  stock_item?: string;
  stock_altering_quantity?: string;
  unit?: string;
  quantity?: string;
}

export interface Bill {
  url: string;
  contact: string;
  reference?: string;
  dated_on: string;
  due_on?: string;
  currency?: string;
  exchange_rate?: string;
  net_value?: string;
  sales_tax_value?: string;
  total_value?: string;
  paid_value?: string;
  due_value?: string;
  status: string;
  long_status?: string;
  ec_status?: string;
  bill_items?: BillItem[];
  project?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Expense {
  url: string;
  user: string;
  category: string;
  dated_on: string;
  gross_value: string;
  native_gross_value?: string;
  sales_tax_rate?: string;
  sales_tax_value?: string;
  description?: string;
  currency?: string;
  mileage?: string;
  vehicle_type?: string;
  engine_type?: string;
  engine_size?: string;
  reclaim_mileage?: number;
  receipt_reference?: string;
  project?: string;
  rebill_type?: string;
  rebill_factor?: string;
  attachment?: Attachment;
  created_at?: string;
  updated_at?: string;
}

// ---------------------------------------------------------------- Core data

export interface Contact {
  url: string;
  first_name?: string;
  last_name?: string;
  organisation_name?: string;
  email?: string;
  billing_email?: string;
  phone_number?: string;
  mobile?: string;
  address1?: string;
  address2?: string;
  address3?: string;
  town?: string;
  region?: string;
  postcode?: string;
  country?: string;
  contact_name_on_invoices?: boolean;
  default_payment_terms_in_days?: number;
  charge_sales_tax?: string;
  sales_tax_registration_number?: string;
  active_projects_count?: number;
  account_balance?: string;
  status?: string;
  uses_contact_invoice_sequence?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Category {
  url: string;
  description: string;
  nominal_code: string;
  category_group?: string;
  allowable_for_tax?: boolean;
  tax_reporting_name?: string;
  auto_sales_tax_rate?: string;
  group_description?: string;
}

export interface CategoriesResponse {
  admin_expenses_categories: Category[];
  cost_of_sales_categories: Category[];
  income_categories: Category[];
  general_categories: Category[];
}

export interface Company {
  url: string;
  name: string;
  subdomain?: string;
  type: string;
  currency: string;
  mileage_units?: string;
  company_start_date?: string;
  freeagent_start_date?: string;
  first_accounting_year_end?: string;
  company_registration_number?: string;
  sales_tax_registration_status?: string;
  sales_tax_registration_number?: string;
  address1?: string;
  town?: string;
  postcode?: string;
  country?: string;
  contact_email?: string;
  business_type?: string;
  short_date_format?: string;
}

export interface User {
  url: string;
  first_name: string;
  last_name: string;
  email: string;
  role?: string;
  permission_level?: number;
  opening_mileage?: string;
  updated_at?: string;
  created_at?: string;
}

export interface Project {
  url: string;
  name: string;
  contact?: string;
  budget?: string;
  budget_units?: string;
  status?: string;
  currency?: string;
  billing_period?: string;
  normal_billing_rate?: string;
  hours_per_day?: string;
  uses_project_invoice_sequence?: boolean;
  is_ir35?: boolean;
  starts_on?: string;
  ends_on?: string;
  created_at?: string;
  updated_at?: string;
}

// ---------------------------------------------------------------- Accounting

export interface LedgerTransaction {
  url: string;
  dated_on: string;
  description?: string;
  category?: string;
  category_name?: string;
  nominal_code?: string;
  debit_value?: string;
  foreign_currency_data?: unknown;
  source_item_url?: string;
}

export interface JournalEntry {
  url?: string;
  category: string;
  description?: string;
  debit_value: string;
  user?: string;
  stock_item?: string;
  stock_altering_quantity?: string;
}

export interface JournalSet {
  url: string;
  dated_on: string;
  description?: string;
  tag?: string;
  journal_entries?: JournalEntry[];
  created_at?: string;
  updated_at?: string;
}

export interface VatReturn {
  url?: string;
  period_ends_on?: string;
  period_starts_on?: string;
  status?: string;
  filed_at?: string;
  [key: string]: unknown;
}
