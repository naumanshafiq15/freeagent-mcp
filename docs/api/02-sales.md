# FreeAgent API Reference — Sales (Invoices, Estimates, Credit Notes, Recurring Invoices, Price List Items)

Extracted from https://dev.freeagent.com/docs on 2026-07-20. Base URL: `https://api.freeagent.com`.
All list endpoints paginate with `page` and `per_page` (max 100) and return `Link` headers.
Monetary values are returned as **decimal strings** (e.g. `"200.0"`). Dates are `YYYY-MM-DD`; timestamps are ISO 8601 UTC.
Minimum access level for these resources: **"Estimates and Invoices"** (Price List Items: "Invoices, Estimates and Files").

---

## 1. Invoices

Source: https://dev.freeagent.com/docs/invoices

### Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/v2/invoices` | List all invoices |
| GET | `/v2/invoices?nested_invoice_items=true` | List with nested invoice items included |
| GET | `/v2/invoices?contact=:contact_url` | Filter by contact URI |
| GET | `/v2/invoices?project=:project_url` | Filter by project URI |
| GET | `/v2/invoices/:id` | Get a single invoice (200 OK) |
| GET | `/v2/invoices/:id/pdf` | Get invoice PDF — response is base64-encoded PDF data |
| POST | `/v2/invoices` | Create invoice (201 Created + `Location` header). New invoices always start as `Draft` |
| POST | `/v2/invoices/:id/duplicate` | Duplicate an invoice with a new reference and today's date |
| PUT | `/v2/invoices/:id` | Update invoice (200 OK) |
| DELETE | `/v2/invoices/:id` | Delete invoice (200 OK) |
| POST | `/v2/invoices/:id/send_email` | Email the invoice (custom email or template) |
| PUT | `/v2/invoices/:id/transitions/mark_as_sent` | Transition status to Sent/Open |
| PUT | `/v2/invoices/:id/transitions/mark_as_scheduled` | Schedule the invoice to be emailed |
| PUT | `/v2/invoices/:id/transitions/mark_as_draft` | Revert to Draft |
| PUT | `/v2/invoices/:id/transitions/mark_as_cancelled` | Cancel the invoice |
| PUT | `/v2/invoices/:id/transitions/convert_to_credit_note` | Convert invoice into a credit note |
| POST | `/v2/invoices/:id/direct_debit` | Take a direct (GoCardless) payment for the invoice (200 OK) |
| GET | `/v2/invoices/timeline` | Invoice activity timeline |
| GET | `/v2/invoices/default_additional_text` | Get default footer/additional text |
| PUT | `/v2/invoices/default_additional_text` | Update default footer/additional text |
| DELETE | `/v2/invoices/default_additional_text` | Clear default footer/additional text |

### List query parameters

- `view` — one of:
  - `all` (default)
  - `recent_open_or_overdue`
  - `open`
  - `overdue`
  - `open_or_overdue`
  - `draft`
  - `paid`
  - `scheduled_to_email`
  - `thank_you_emails`
  - `reminder_emails`
  - `last_N_months` (e.g. `last_3_months`)
- `updated_since` — ISO 8601 timestamp, e.g. `updated_since=2017-05-22T09:00:00.000Z`
- `sort` — `created_at` (default), `updated_at`; prefix with `-` for descending (e.g. `sort=-updated_at`)
- `nested_invoice_items=true` — embed each invoice's `invoice_items` array in list responses
- `contact=:contact_url`, `project=:project_url` — filter by relation

### Invoice attributes

| Attribute | Type | Notes |
|-----------|------|-------|
| `url` | URI | Unique identifier (read-only) |
| `status` | String | `Draft`, `Scheduled To Email`, `Open`, `Zero Value`, `Overdue`, `Paid`, `Overpaid`, `Refunded`, `Written-off`, `Part written-off` |
| `long_status` | String | Human-readable, e.g. `"Open – due in 1 day"` |
| `contact` | URI | **Required** |
| `project` | URI | Optional project association |
| `property` | URI | Required for `UkUnincorporatedLandlord` company type |
| `dated_on` | Date | `YYYY-MM-DD` |
| `due_on` | Date | `YYYY-MM-DD` |
| `reference` | String | Uses global invoice sequence if omitted |
| `currency` | String | Defaults to the company's native currency |
| `exchange_rate` | Decimal | Rate converting invoice currency to native currency |
| `payment_terms_in_days` | Integer | `0` = "Due on Receipt" |
| `net_value` | Decimal | Pre-tax amount |
| `sales_tax_value` | Decimal | Total VAT/sales tax |
| `second_sales_tax_value` | Decimal | Universal (non-UK) accounts only |
| `total_value` | Decimal | Gross amount |
| `paid_value` | Decimal | Amount received so far |
| `due_value` | Decimal | Outstanding balance |
| `include_timeslips` | String | `null`, `billed_grouped_by_single_timeslip`, `billed_grouped_by_timeslip`, `billed_grouped_by_timeslip_task`, `billed_grouped_by_timeslip_date` |
| `include_expenses` | String | `null`, `billed_grouped_by_single_expense`, `billed_grouped_by_expense` |
| `include_estimates` | String | `null`, `billed_grouped_by_single_estimate`, `billed_grouped_by_estimate` (open/approved estimates only) |
| `comments` | String | Footer text on the invoice |
| `send_new_invoice_emails` | Boolean | Auto-email on creation (requires an email template) |
| `send_reminder_emails` | Boolean | Send unpaid reminders (requires template) |
| `send_thank_you_emails` | Boolean | Send payment confirmation (requires template) |
| `discount_percent` | Decimal | Discount applied to whole invoice |
| `contact_name` | String | Read-only display name, always taken from the contact |
| `client_contact_name` | String | Overrides contact name shown on the invoice |
| `payment_terms` | String | Custom payment terms text override |
| `po_reference` | String | Overrides the project's PO reference |
| `bank_account` | URI | Bank account shown for remittance advice |
| `omit_header` | Boolean | Hide company logo and address |
| `show_project_name` | Boolean | Display project name under "Other Information" |
| `always_show_bic_and_iban` | Boolean | Force bank details display |
| `ec_status` | String | `UK/Non-EC`, `EC Goods`, `EC Services`, `Reverse Charge`, `EC VAT MOSS` (post-2021 Brexit restrictions apply) |
| `place_of_supply` | String | Required for `EC VAT MOSS` |
| `cis_rate` | String | Construction Industry Scheme band name |
| `cis_deduction_rate` | Decimal | CIS percentage |
| `cis_deduction` | Decimal | Total CIS amount deducted |
| `cis_deduction_suffered` | Decimal | CIS already paid |
| `involves_sales_tax` | Boolean | Whether VAT applies |
| `is_interim_uk_vat` | Boolean | VAT "Registration Applied For" status |
| `paid_on` | Date | Date fully paid |
| `written_off_date` | Date | Date written off |
| `recurring_invoice` | URI | Source recurring invoice profile, if generated from one |
| `payment_url` | URI | Online payment link |
| `payment_methods` | Hash | See below |
| `invoice_items` | Array | Line items (see below) |
| `created_at` | Timestamp | UTC (read-only) |
| `updated_at` | Timestamp | UTC (read-only) |

### Invoice item attributes

| Attribute | Type | Notes |
|-----------|------|-------|
| `url` | URI | Unique identifier (read-only) |
| `position` | Decimal | Line order, starts at 1 |
| `item_type` | String | `Hours`, `Days`, `Weeks`, `Months`, `Years`, `Products`, `Services`, `Training`, `Expenses`, `Comment`, `Bills`, `Discount`, `Credit`, `VAT`, `Stock`; blank = "No Unit" |
| `description` | String | **Required** |
| `quantity` | Decimal | Defaults to 0 |
| `price` | Decimal | Required for non-time item types |
| `sales_tax_rate` | Decimal | Standard sales tax rate applied |
| `second_sales_tax_rate` | Decimal | Universal accounts only |
| `sales_tax_status` | String | `TAXABLE` or `EXEMPT` |
| `second_sales_tax_status` | String | `TAXABLE` or `EXEMPT` (universal accounts) |
| `stock_item` | URI | Required when `item_type` is `Stock` |
| `category` | URI | Accounting category |
| `project` | URI | Project association |
| `id` | Integer | Required when updating/deleting an existing item via PUT on the invoice |
| `_destroy` | Integer | Set to `1` (with `id`) to delete the item |

### `payment_methods` hash

Availability depends on company configuration and invoice currency:

```json
{
  "paypal": true,
  "gocardless_preauth": false,
  "gocardless_instant_bank_pay": false,
  "stripe": false,
  "tyl": false
}
```

Rules: PayPal requires a PayPal bank account; GoCardless Direct Debit (`gocardless_preauth`) requires an active agreement with the contact and GBP; GoCardless Instant Bank Pay is GBP only; Stripe supported currencies only; Tyl GBP only.

### Example — List invoices (200 OK)

```json
{
  "invoices": [
    {
      "url": "https://api.freeagent.com/v2/invoices/1",
      "contact": "https://api.freeagent.com/v2/contacts/2",
      "dated_on": "2011-08-29",
      "due_on": "2011-09-28",
      "reference": "001",
      "currency": "GBP",
      "exchange_rate": "1.0",
      "net_value": "0.0",
      "sales_tax_value": "0.0",
      "total_value": "200.0",
      "paid_value": "50.0",
      "due_value": "150.0",
      "status": "Open",
      "long_status": "Open – due in about 1 month",
      "comments": "An example invoice comment.",
      "omit_header": false,
      "send_thank_you_emails": false,
      "send_reminder_emails": false,
      "send_new_invoice_emails": false,
      "bank_account": "https://api.freeagent.com/v2/bank_accounts/1",
      "always_show_bic_and_iban": false,
      "payment_terms_in_days": 30,
      "ec_status": "EC Goods",
      "payment_methods": {
        "paypal": true,
        "stripe": false
      },
      "created_at": "2011-08-29T00:00:00Z",
      "updated_at": "2011-08-29T00:00:00Z"
    }
  ]
}
```

### Example — Get single invoice (200 OK)

```json
{
  "invoice": {
    "contact": "https://api.freeagent.com/v2/contacts/2",
    "project": "https://api.freeagent.com/v2/projects/3",
    "dated_on": "2011-08-29",
    "due_on": "2011-09-02",
    "reference": "003",
    "currency": "GBP",
    "exchange_rate": "1.0",
    "net_value": "0.0",
    "total_value": "200.0",
    "paid_value": "50.0",
    "due_value": "150.0",
    "status": "Open",
    "long_status": "Open – due in 4 days",
    "comments": "An example invoice comment.",
    "omit_header": false,
    "always_show_bic_and_iban": false,
    "send_thank_you_emails": false,
    "send_reminder_emails": false,
    "send_new_invoice_emails": false,
    "bank_account": "https://api.freeagent.com/v2/bank_accounts/1",
    "payment_terms_in_days": 5,
    "ec_status": "EC Goods",
    "payment_methods": {
      "paypal": true,
      "stripe": false
    },
    "created_at": "2011-08-29T00:00:00Z",
    "updated_at": "2011-08-29T00:00:00Z",
    "invoice_items": [
      {
        "description": "Test InvoiceItem",
        "item_type": "Hours",
        "price": "0.0",
        "quantity": "0.0"
      }
    ]
  }
}
```

### Example — Create invoice (POST /v2/invoices, 201 Created)

Request:

```json
{
  "invoice": {
    "contact": "https://api.freeagent.com/v2/contacts/2",
    "dated_on": "2011-08-29",
    "due_on": "2011-09-02",
    "reference": "003",
    "currency": "GBP",
    "payment_terms_in_days": 5,
    "total_value": "200.0",
    "invoice_items": [
      {
        "description": "Test InvoiceItem",
        "item_type": "Hours",
        "price": "0.0",
        "quantity": "0.0"
      }
    ]
  }
}
```

Response body mirrors the single-invoice shape with `"status": "Draft"`, `"long_status": "Draft"`, `"paid_value": "0.0"`, `"due_value": "200.0"`, plus a `Location` header with the new resource URL.

### Example — Update invoice items (PUT /v2/invoices/:id)

Use `id` to target an existing line item and `_destroy: 1` to remove it:

```json
{
  "invoice": {
    "invoice_items": [
      { "id": 1, "description": "Updated Item", "price": "100.0" },
      { "id": 2, "_destroy": 1 }
    ]
  }
}
```

### Example — Email invoice (POST /v2/invoices/:id/send_email)

```json
{
  "invoice": {
    "email": {
      "to": "client@example.com",
      "from": "invoicing@company.com",
      "subject": "Invoice",
      "body": "Please find attached",
      "email_to_sender": true,
      "attachments": [
        {
          "file_name": "test.csv",
          "content_type": "text/csv",
          "data": "base64encodeddata"
        }
      ]
    }
  }
}
```

Or send using the account's saved email template:

```json
{ "invoice": { "email": { "use_template": true } } }
```

### Example — Timeline response (GET /v2/invoices/timeline)

```json
{
  "invoice_timeline_items": [
    {
      "reference": "007",
      "summary": "Payment: 007: £14.40 received",
      "description": "New Invoice",
      "dated_on": "2011-09-02",
      "amount": "14.4"
    }
  ]
}
```

### State transitions summary

- `PUT /v2/invoices/:id/transitions/mark_as_sent` — Draft → Open (Sent)
- `PUT /v2/invoices/:id/transitions/mark_as_scheduled` — schedule for emailing
- `PUT /v2/invoices/:id/transitions/mark_as_draft` — revert to Draft
- `PUT /v2/invoices/:id/transitions/mark_as_cancelled` — cancel
- `PUT /v2/invoices/:id/transitions/convert_to_credit_note` — convert to a credit note
- `POST /v2/invoices/:id/direct_debit` — take GoCardless direct debit payment (200 OK, requires active preauth agreement, GBP)

---

## 2. Estimates

Source: https://dev.freeagent.com/docs/estimates

### Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/v2/estimates` | List all estimates |
| GET | `/v2/estimates?nested_estimate_items=true` | List with nested estimate items |
| GET | `/v2/estimates?contact=:contact_url` | Filter by contact |
| GET | `/v2/estimates?project=:project_url` | Filter by project |
| GET | `/v2/estimates?invoice=:invoice_url` | Filter by the invoice an estimate was converted into |
| GET | `/v2/estimates/:id` | Get single estimate |
| GET | `/v2/estimates/:id/pdf` | Get estimate PDF (base64) |
| POST | `/v2/estimates` | Create estimate (201 Created + `Location` header) |
| PUT | `/v2/estimates/:id` | Update estimate |
| POST | `/v2/estimates/:id/duplicate` | Duplicate estimate |
| DELETE | `/v2/estimates/:id` | Delete estimate |
| POST | `/v2/estimates/:id/send_email` | Email the estimate |
| PUT | `/v2/estimates/:id/transitions/mark_as_sent` | Mark as Sent |
| PUT | `/v2/estimates/:id/transitions/mark_as_draft` | Revert to Draft |
| PUT | `/v2/estimates/:id/transitions/mark_as_approved` | Approve |
| PUT | `/v2/estimates/:id/transitions/mark_as_rejected` | Reject |
| PUT | `/v2/estimates/:id/transitions/convert_to_invoice` | Convert to an invoice |
| POST | `/v2/estimate_items` | Create an estimate item (standalone endpoint) |
| PUT | `/v2/estimate_items/:id` | Update an estimate item |
| DELETE | `/v2/estimate_items/:id` | Delete an estimate item |
| GET | `/v2/estimates/default_additional_text` | Get default additional text |
| PUT | `/v2/estimates/default_additional_text` | Set default additional text |
| DELETE | `/v2/estimates/default_additional_text` | Clear default additional text |

### List query parameters

- `view` — `all` (default), `recent`, `draft`, `non_draft`, `sent`, `approved`, `rejected`, `invoiced`
- `from_date=YYYY-MM-DD`, `to_date=YYYY-MM-DD`
- `updated_since` — ISO 8601 timestamp
- `nested_estimate_items=true`
- `contact`, `project`, `invoice` — relation filters (full resource URLs)

### Estimate attributes

| Attribute | Type | Required | Description |
|-----------|------|----------|-------------|
| `url` | URI | yes | Unique identifier (read-only) |
| `status` | String | yes | `Draft`, `Sent`, `Open`, `Approved`, `Rejected`, `Invoiced` |
| `estimate_type` | String | yes | `Estimate`, `Quote`, `Proposal` |
| `contact` | URI | | Contact reference |
| `project` | URI | yes | Project being estimated |
| `reference` | String | yes | Free-text reference |
| `dated_on` | Date | yes | `YYYY-MM-DD` |
| `currency` | String | | Estimate's currency |
| `notes` | String | | Additional text |
| `discount_percent` | Decimal | | Discount applied to whole estimate |
| `client_contact_name` | String | | Overrides default contact name |
| `ec_status` | String | | `UK/Non-EC`, `EC Goods`, `EC Services`, `Reverse Charge`, `EC VAT MOSS` |
| `place_of_supply` | String | | For `EC VAT MOSS` |
| `estimate_items` | Array | | Line items |
| `net_value` | Decimal | | Calculated from items (read-only) |
| `sales_tax_value` | Decimal | | Calculated tax total |
| `include_sales_tax_on_total_value` | Boolean | | Defaults to `true` |
| `created_at` | Timestamp | | UTC (read-only) |
| `updated_at` | Timestamp | | UTC (read-only) |

### Estimate item attributes

| Attribute | Type | Required | Description |
|-----------|------|----------|-------------|
| `url` | URI | | Unique identifier (read-only) |
| `position` | Integer | yes | Starts at 1 |
| `item_type` | String | yes | `Hours`, `Days`, `Weeks`, `Months`, `Years`, `-no unit-`, `Products`, `Services`, `Training`, `Expenses`, `Comments`, `Bills`, `Discount`, `Credit` |
| `quantity` | Decimal | yes | |
| `price` | Decimal | yes | |
| `description` | String | | Free-text |
| `sales_tax_rate` | Decimal | | Standard rate |
| `sales_tax_value` | Decimal | | Tax amount |
| `sales_tax_status` | String | | `TAXABLE` or `EXEMPT` |
| `second_sales_tax_rate` | Decimal | | Universal accounts only |
| `second_sales_tax_status` | String | | Universal accounts only |
| `second_sales_tax_value` | Decimal | | Universal accounts only |
| `category` | URI | | Accounting category |
| `created_at` | Timestamp | | (read-only) |
| `updated_at` | Timestamp | | (read-only) |

### Example — List estimates (200 OK)

```json
{
  "estimates": [
    {
      "url": "https://api.freeagent.com/v2/estimates/1",
      "contact": "https://api.freeagent.com/v2/contacts/1",
      "reference": "001",
      "estimate_type": "Estimate",
      "dated_on": "2011-09-15",
      "status": "Draft",
      "notes": "An example of some additional text.",
      "currency": "GBP",
      "net_value": "25.22",
      "sales_tax_value": "5.04266",
      "sales_tax_status": "TAXABLE",
      "include_sales_tax_on_total_value": true,
      "updated_at": "2011-09-15T10:30:32Z",
      "created_at": "2011-09-15T10:29:51Z"
    }
  ]
}
```

### Example — Single estimate with items (200 OK)

```json
{
  "estimate": {
    "url": "https://api.freeagent.com/v2/estimates/1",
    "contact": "https://api.freeagent.com/v2/contacts/1",
    "reference": "001",
    "estimate_type": "Estimate",
    "dated_on": "2011-09-15",
    "status": "Draft",
    "notes": "An example of some additional text.",
    "currency": "GBP",
    "net_value": "25.22",
    "sales_tax_value": "5.04266",
    "updated_at": "2011-09-15T10:30:32Z",
    "created_at": "2011-09-15T10:29:51Z",
    "estimate_items": [
      {
        "url": "https://api.freeagent.com/v2/estimate_items/1",
        "position": "1",
        "item_type": "Hours",
        "quantity": "1.03333333",
        "price": "12.2",
        "description": "Development",
        "sales_tax_value": "20.0",
        "sales_tax_status": "TAXABLE",
        "category": "https://api.freeagent.com/v2/categories/001",
        "updated_at": "2011-09-15T10:30:22Z",
        "created_at": "2011-09-15T10:30:22Z"
      }
    ]
  }
}
```

### Example — Create estimate item (POST /v2/estimate_items)

Request (note the top-level `estimate` URI alongside the `estimate_item` object):

```json
{
  "estimate": "https://api.freeagent.com/v2/estimates/1",
  "estimate_item": {
    "position": 1,
    "item_type": "Hours",
    "quantity": "1.03333333",
    "price": "12.2",
    "description": "Development",
    "sales_tax_status": "TAXABLE",
    "category": "https://api.freeagent.com/v2/categories/001"
  }
}
```

Response (200 OK):

```json
{
  "estimate_item": {
    "url": "https://api.freeagent.com/v2/estimate_items/2",
    "position": "1",
    "item_type": "Hours",
    "quantity": "1.03333333",
    "price": "12.2",
    "description": "Development",
    "sales_tax_value": "20.0",
    "sales_tax_status": "TAXABLE",
    "category": "https://api.freeagent.com/v2/categories/001",
    "updated_at": "2011-09-15T10:30:22Z",
    "created_at": "2011-09-15T10:30:22Z"
  }
}
```

### Example — Email estimate (POST /v2/estimates/:id/send_email)

```json
{
  "estimate": {
    "email": {
      "to": "recipient@example.com",
      "from": "John Doe <johndoe@example.com>",
      "subject": "Your Estimate",
      "body": "Please find attached your estimate.",
      "email_to_sender": true,
      "attachments": [
        {
          "file_name": "testFile.csv",
          "content_type": "text/csv",
          "data": "MTIvMDkvMjAyMiw1LjAwLGJ1cmdlcgo="
        }
      ]
    }
  }
}
```

Or with template: `{ "estimate": { "email": { "use_template": true } } }`

### Example — PDF response (GET /v2/estimates/:id/pdf, 200 OK)

```json
{ "pdf": { "content": "... base64 encoded PDF data ..." } }
```

### Example — Default additional text

GET/PUT response: `{ "default_additional_text": "Please respond within 21 working days" }`
PUT request: `{ "default_additional_text": "Respond to this quote within 7 days" }`

### Status transitions summary

Draft → `mark_as_sent` → Sent/Open → `mark_as_approved` (Approved) or `mark_as_rejected` (Rejected); `convert_to_invoice` creates an invoice from the estimate (status becomes Invoiced; the converted estimate can be found via `GET /v2/estimates?invoice=:invoice_url`); `mark_as_draft` reverts to Draft.

---

## 3. Credit Notes

Source: https://dev.freeagent.com/docs/credit_notes

### Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/v2/credit_notes` | List all credit notes |
| GET | `/v2/credit_notes/:id` | Get single credit note |
| GET | `/v2/credit_notes/:id/pdf` | Get credit note PDF (base64) |
| POST | `/v2/credit_notes` | Create credit note (201 Created) |
| PUT | `/v2/credit_notes/:id` | Update credit note |
| DELETE | `/v2/credit_notes/:id` | Delete credit note |
| POST | `/v2/credit_notes/:id/send_email` | Email the credit note |
| PUT | `/v2/credit_notes/:id/transitions/mark_as_sent` | Mark as Sent/Open |
| PUT | `/v2/credit_notes/:id/transitions/mark_as_draft` | Revert to Draft |

### List query parameters

- `view` — `all`, `recent_open_or_overdue`, `open`, `overdue`, `open_or_overdue`, `draft`, `refunded`, `last_N_months`
- `updated_since` — ISO 8601 timestamp
- `sort` — `created_at` (default), `updated_at`; `-` prefix for descending
- `nested_credit_note_items=true`
- `contact=:contact_url`, `project=:project_url`

### Credit note attributes

| Attribute | Type | Notes |
|-----------|------|-------|
| `url` | URI | Unique identifier (read-only) |
| `status` | String | `Draft`, `Open`, `Overdue`, `Refunded`, `Written-off` |
| `long_status` | String | e.g. `"Open – due in about 1 month"` |
| `reference` | String | |
| `contact` | URI | **Required** |
| `project` | URI | Optional |
| `property` | URI | For landlord company types |
| `dated_on` | Date | **Required**, `YYYY-MM-DD` |
| `due_on` | Date | `YYYY-MM-DD` |
| `payment_terms_in_days` | Integer | `0` = Due on Receipt |
| `payment_terms` | String | Custom payment terms text |
| `currency` | String | |
| `exchange_rate` | Decimal | |
| `net_value` | Decimal | Negative for credits (e.g. `"-100.0"`) |
| `sales_tax_value` | Decimal | |
| `second_sales_tax_value` | Decimal | Universal accounts only |
| `total_value` | Decimal | |
| `refunded_value` | Decimal | Amount refunded so far |
| `due_value` | Decimal | Outstanding credit balance |
| `discount_percent` | Decimal | |
| `involves_sales_tax` | Boolean | |
| `is_interim_uk_vat` | Boolean | |
| `ec_status` | String | `UK/Non-EC`, `EC Goods`, `EC Services`, `Reverse Charge`, `EC VAT MOSS` |
| `place_of_supply` | String | For EC VAT MOSS |
| `cis_rate` | String | CIS band name |
| `cis_deduction_rate` | Decimal | |
| `cis_deduction` | Decimal | |
| `cis_deduction_suffered` | Decimal | |
| `comments` | String | Footer text |
| `contact_name` | String | Read-only, from contact |
| `client_contact_name` | String | Override display name |
| `po_reference` | String | |
| `bank_account` | URI | |
| `omit_header` | Boolean | |
| `show_project_name` | Boolean | |
| `refunded_on` | Date | Date fully refunded |
| `written_off_date` | Date | |
| `credit_note_items` | Array | Line items (see below) |
| `created_at` / `updated_at` | Timestamp | UTC (read-only) |

### Credit note item attributes

| Attribute | Type | Notes |
|-----------|------|-------|
| `url` | URI | Read-only (note: item URLs use `/v2/invoice_items/:id`) |
| `position` | Decimal | Starts at 1 |
| `item_type` | String | `Hours`, `Days`, `Weeks`, `Months`, `Years`, `Products`, `Services`, `Training`, `Expenses`, `Comment`, `Bills`, `Discount`, `Credit`, `VAT` |
| `quantity` | Decimal | |
| `description` | String | |
| `price` | Decimal | Negative for credit amounts |
| `sales_tax_rate` | Decimal | |
| `second_sales_tax_rate` | Decimal | Universal accounts only |
| `sales_tax_status` | String | `TAXABLE` or `EXEMPT` |
| `second_sales_tax_status` | String | Universal accounts only |
| `stock_item` | URI | |
| `category` | URI | |
| `project` | URI | |
| `id` | Integer | For updates/deletes via PUT on the credit note |
| `_destroy` | Integer | Set to `1` to delete the item |

### Example — List credit notes (200 OK)

```json
{
  "credit_notes": [
    {
      "url": "https://api.freeagent.com/v2/credit_notes/1",
      "contact": "https://api.freeagent.com/v2/contacts/2",
      "dated_on": "2011-08-29",
      "due_on": "2011-09-28",
      "reference": "001",
      "currency": "GBP",
      "exchange_rate": "1.0",
      "net_value": "0.0",
      "sales_tax_value": "0.0",
      "involves_sales_tax": true,
      "is_interim_uk_vat": false,
      "total_value": "200.0",
      "refunded_value": "50.0",
      "due_value": "150.0",
      "status": "Open",
      "long_status": "Open – due in about 1 month",
      "comments": "An example credit note comment.",
      "omit_header": false,
      "payment_terms_in_days": 30,
      "created_at": "2019-12-17T10:14:07.000Z",
      "updated_at": "2019-12-17T10:14:15.000Z",
      "bank_account": "https://api.freeagent.com/v2/bank_accounts/1",
      "contact_name": "Nathan Barley"
    }
  ]
}
```

### Example — Get single credit note with items (200 OK)

```json
{
  "credit_note": {
    "url": "https://api.freeagent.com/v2/credit_notes/1",
    "contact": "https://api.freeagent.com/v2/contacts/2",
    "project": "https://api.freeagent.com/v2/projects/2",
    "property": "https://api.freeagent.com/v2/properties/1",
    "dated_on": "2020-01-01",
    "due_on": "2020-01-01",
    "reference": "001",
    "currency": "GBP",
    "exchange_rate": "1.0",
    "net_value": "-100.0",
    "sales_tax_value": "-20.0",
    "involves_sales_tax": true,
    "is_interim_uk_vat": false,
    "total_value": "-120.0",
    "refunded_value": "0.0",
    "due_value": "-120.0",
    "status": "Open",
    "long_status": "Open – due today",
    "comments": "Sample credit note",
    "discount_percent": "0.0",
    "client_contact_name": "Nathan Barley",
    "payment_terms": "30 days",
    "po_reference": "PO-123",
    "bank_account": "https://api.freeagent.com/v2/bank_accounts/1",
    "contact_name": "Nathan Barley",
    "omit_header": false,
    "show_project_name": false,
    "ec_status": "UK/Non-EC",
    "place_of_supply": "GB",
    "cis_rate": null,
    "cis_deduction_rate": "0.0",
    "cis_deduction": "0.0",
    "cis_deduction_suffered": "0.0",
    "payment_terms_in_days": 0,
    "refunded_on": null,
    "written_off_date": null,
    "created_at": "2020-01-21T11:42:38.000Z",
    "updated_at": "2020-01-21T11:43:12.000Z",
    "credit_note_items": [
      {
        "url": "https://api.freeagent.com/v2/invoice_items/1",
        "position": 1,
        "description": "Refund",
        "item_type": "Hours",
        "quantity": "1.0",
        "price": "-100.0",
        "sales_tax_rate": "20.0",
        "second_sales_tax_rate": "0.0",
        "sales_tax_status": "TAXABLE",
        "second_sales_tax_status": null,
        "stock_item": null,
        "category": "https://api.freeagent.com/v2/categories/001",
        "project": "https://api.freeagent.com/v2/projects/2"
      }
    ]
  }
}
```

### Example — Create credit note (POST /v2/credit_notes, 201 Created)

Request:

```json
{
  "credit_note": {
    "contact": "https://api.freeagent.com/v2/contacts/2",
    "project": "https://api.freeagent.com/v2/projects/2",
    "property": "https://api.freeagent.com/v2/properties/1",
    "dated_on": "2020-01-01",
    "due_on": "2020-01-01",
    "reference": "001",
    "currency": "GBP",
    "exchange_rate": "1.0",
    "payment_terms_in_days": 0,
    "comments": "Refund for returned items",
    "discount_percent": "0.0",
    "client_contact_name": "Nathan Barley",
    "payment_terms": "Due on Receipt",
    "po_reference": "PO-123",
    "bank_account": "https://api.freeagent.com/v2/bank_accounts/1",
    "omit_header": false,
    "show_project_name": false,
    "ec_status": "UK/Non-EC",
    "place_of_supply": "GB",
    "cis_rate": null,
    "cis_deduction_rate": "0.0",
    "involves_sales_tax": true,
    "credit_note_items": [
      {
        "description": "Refund",
        "item_type": "Hours",
        "quantity": "1.0",
        "price": "-100.0",
        "sales_tax_rate": "20.0",
        "sales_tax_status": "TAXABLE",
        "category": "https://api.freeagent.com/v2/categories/001"
      }
    ]
  }
}
```

Response mirrors the single credit note shape with `"status": "Draft"` and `"long_status": "Draft"`.

### Example — Email credit note (POST /v2/credit_notes/:id/send_email)

```json
{
  "credit_note": {
    "email": {
      "to": "recipient@example.com",
      "from": "sender@example.com",
      "subject": "Subject line",
      "body": "Message content",
      "email_to_sender": true,
      "attachments": [
        {
          "file_name": "document.csv",
          "content_type": "text/csv",
          "data": "base64-encoded-content"
        }
      ]
    }
  }
}
```

---

## 4. Credit Note Reconciliations

Source: https://dev.freeagent.com/docs/credit_note_reconciliations

A credit note reconciliation links a **credit note** to an **invoice**, applying `gross_value` of the credit against the invoice's outstanding balance (both resources referenced by URI).

### Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/v2/credit_note_reconciliations` | List all reconciliations |
| GET | `/v2/credit_note_reconciliations/:id` | Get single reconciliation |
| POST | `/v2/credit_note_reconciliations` | Create (201 Created) |
| PUT | `/v2/credit_note_reconciliations/:id` | Update |
| DELETE | `/v2/credit_note_reconciliations/:id` | Delete |

### List query parameters

- `updated_since=2017-05-22T09:00:00.000Z`
- `from_date=YYYY-MM-DD`
- `to_date=YYYY-MM-DD`

### Attributes

| Attribute | Type | Required | Description |
|-----------|------|----------|-------------|
| `url` | URI | yes | Unique identifier (read-only) |
| `gross_value` | Decimal | yes | "Amount reconciled between the credit note and invoice" |
| `dated_on` | Date | yes | `YYYY-MM-DD` |
| `exchange_rate` | Decimal | | "Rate at which invoice amount is converted into company's native currency" |
| `currency` | String | yes | Reconciliation's currency |
| `invoice` | URI | yes | Invoice being reconciled |
| `credit_note` | URI | yes | Credit note being reconciled |
| `created_at` / `updated_at` | Timestamp | | UTC (read-only) |

### Example — List (200 OK)

```json
{
  "credit_note_reconciliations": [
    {
      "url": "https://api.freeagent.com/v2/credit_note_reconciliations/1",
      "gross_value": "100.0",
      "dated_on": "2020-06-29",
      "currency": "GBP",
      "exchange_rate": "1.0",
      "invoice": "https://api.freeagent.com/v2/invoices/1",
      "credit_note": "https://api.freeagent.com/v2/credit_notes/1"
    }
  ]
}
```

### Example — Create (201 Created)

```json
{
  "credit_note_reconciliation": {
    "url": "https://api.freeagent.com/v2/credit_note_reconciliations/2",
    "gross_value": "3.0",
    "dated_on": "2020-08-10",
    "currency": "GBP",
    "exchange_rate": "1.0",
    "invoice": "https://api.freeagent.com/v2/invoices/1",
    "credit_note": "https://api.freeagent.com/v2/credit_notes/2",
    "updated_at": "2020-08-10T15:06:28.225Z",
    "created_at": "2020-08-10T15:06:28.225Z"
  }
}
```

---

## 5. Recurring Invoices

Source: https://dev.freeagent.com/docs/recurring_invoices

**Read-only resource** — only GET endpoints are documented; recurring invoice profiles cannot be created, updated, or deleted through the API.

### Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/v2/recurring_invoices` | List all recurring invoice profiles |
| GET | `/v2/recurring_invoices/:id` | Get single recurring invoice |
| GET | `/v2/recurring_invoices?contact=:contact_url` | Filter by contact |

### List query parameters

- `view` — `draft`, `active`, `inactive`

### Attributes

| Attribute | Type | Notes |
|-----------|------|-------|
| `url` | URI | Unique identifier |
| `frequency` | String | `Weekly`, `Two Weekly`, `Four Weekly`, `Monthly`, `Two Monthly`, `Quarterly`, `Biannually`, `Annually`, `2-Yearly` |
| `recurring_status` | String | `Draft` or `Active` |
| `recurring_end_date` | Date | `YYYY-MM-DD`; blank if recurring forever |
| `next_recurs_on` | Date | Next recurrence date, `YYYY-MM-DD` |
| `contact` | URI | |
| `contact_name` | String | |
| `dated_on` | Date | |
| `reference` | String | |
| `currency` | String | |
| `exchange_rate` | Decimal | |
| `net_value` | Decimal | |
| `sales_tax_value` | Decimal | |
| `total_value` | Decimal | |
| `payment_terms_in_days` | Integer | |
| `omit_header` | Boolean | |
| `always_show_bic_and_iban` | Boolean | |
| `payment_methods` | Hash | Same shape as Invoice `payment_methods` |
| `invoice_items` | Array | Nested items: `url`, `position`, `description`, `item_type`, `price`, `quantity`, `sales_tax_rate`, `sales_tax_status`, `category` |

Remaining attributes follow the Invoice attribute definitions (see section 1).

Invoices generated from a profile link back via the invoice's `recurring_invoice` URI attribute.

### Example — List recurring invoices (200 OK)

```json
{
  "recurring_invoices": [
    {
      "url": "https://api.freeagent.com/v2/recurring_invoices/1",
      "contact": "https://api.freeagent.com/v2/contacts/1",
      "contact_name": "Nathan Barley",
      "dated_on": "2012-02-29",
      "frequency": "Weekly",
      "next_recurs_on": "2012-03-07",
      "recurring_end_date": "2012-05-16",
      "recurring_status": "Draft",
      "reference": "002",
      "currency": "GBP",
      "exchange_rate": "1.0",
      "net_value": "2.0",
      "sales_tax_value": "0.4",
      "total_value": "2.4",
      "omit_header": false,
      "always_show_bic_and_iban": false,
      "payment_terms_in_days": 30,
      "payment_methods": {
        "paypal": true,
        "stripe": false
      }
    }
  ]
}
```

### Example — Get single recurring invoice (200 OK)

```json
{
  "recurring_invoice": {
    "url": "https://api.freeagent.com/v2/recurring_invoices/1",
    "contact": "https://api.freeagent.com/v2/contacts/1",
    "contact_name": "Nathan Barley",
    "dated_on": "2012-02-29",
    "frequency": "Weekly",
    "next_recurs_on": "2012-03-07",
    "recurring_end_date": "2012-05-16",
    "recurring_status": "Draft",
    "reference": "002",
    "currency": "GBP",
    "exchange_rate": "1.0",
    "net_value": "2.0",
    "sales_tax_value": "0.4",
    "total_value": "2.4",
    "omit_header": false,
    "always_show_bic_and_iban": false,
    "payment_terms_in_days": 30,
    "invoice_items": [
      {
        "url": "https://api.freeagent.com/v2/invoice_items/1",
        "position": 1,
        "description": "Item",
        "item_type": "Hours",
        "price": "2.0",
        "quantity": "1.0",
        "sales_tax_rate": "20.0",
        "sales_tax_status": "TAXABLE",
        "category": "https://api.freeagent.com/v2/categories/001"
      }
    ],
    "payment_methods": {
      "paypal": true,
      "stripe": false
    }
  }
}
```

---

## 6. Price List Items

Source: https://dev.freeagent.com/docs/price_list_items

Reusable line items that can be inserted into invoices and estimates by `code`.

### Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/v2/price_list_items` | List all price list items |
| GET | `/v2/price_list_items/:id` | Get single item |
| POST | `/v2/price_list_items` | Create (201 Created) |
| PUT | `/v2/price_list_items/:id` | Update |
| DELETE | `/v2/price_list_item/:id` | Delete (note: docs show singular `price_list_item` in the delete path) |

### List query parameters

- `sort` — `created_at` (default), `code`, `updated_at`; `-` prefix for descending (e.g. `?sort=-created_at`)

### Attributes

| Attribute | Type | Required | Description |
|-----------|------|----------|-------------|
| `url` | URI | yes | Unique identifier (read-only) |
| `code` | String | yes | Unique name/code used on invoices/estimates |
| `quantity` | Decimal | yes | |
| `item_type` | String | yes | `Hours`, `Days`, `Weeks`, `Months`, `Years`, `Products`, `Services`, `Training`, `Expenses`, `Comment`, `Bills`, `Discount`, `Credit`, `VAT`, `Stock` |
| `description` | String | yes | Free-text description |
| `price` | Decimal | | Unit price |
| `vat_status` | String | | `out_of_scope` (default), `reduced`, `standard`, `zero` |
| `sales_tax_rate` | Decimal | | Standard sales tax rate |
| `second_sales_tax_rate` | Decimal | | Secondary sales tax rate (universal accounts) |
| `category` | URI | | Income accounting category |
| `stock_item` | URI | | Stock item reference |
| `created_at` / `updated_at` | Timestamp | | UTC (read-only) |

### Example — Create (POST /v2/price_list_items)

Request:

```json
{
  "price_list_item": {
    "code": "A001",
    "description": "Apple",
    "vat_status": "standard",
    "price": "1.99",
    "item_type": "Products",
    "quantity": "1"
  }
}
```

Response (201 Created):

```json
{
  "price_list_item": {
    "category": "https://api.freeagent.com/v2/categories/001",
    "code": "A001",
    "vat_status": "standard",
    "description": "Apple",
    "url": "https://api.freeagent.com/v2/price_list_items/17",
    "sales_tax_rate": "0.0",
    "price": "1.99",
    "item_type": "Products",
    "second_sales_tax_rate": "0.0",
    "quantity": "1.0",
    "created_at": "2023-05-25T12:43:36Z",
    "updated_at": "2023-05-25T12:43:36Z"
  }
}
```

### Example — Update (PUT /v2/price_list_items/:id)

```json
{
  "price_list_item": {
    "description": "Pear",
    "price": "3.99"
  }
}
```

### Example — List (200 OK)

```json
{
  "price_list_items": [
    {
      "url": "https://api.freeagent.com/v2/price_list_items/1",
      "code": "A001",
      "item_type": "Products",
      "quantity": "1.0",
      "price": "10.99",
      "description": "Apple",
      "sales_tax_rate": "0.0",
      "second_sales_tax_rate": "0.0",
      "vat_status": "standard",
      "category": "https://api.freeagent.com/v2/categories/2",
      "created_at": "2023-05-22T09:22:45Z",
      "updated_at": "2023-05-25T12:43:36Z"
    }
  ]
}
```
