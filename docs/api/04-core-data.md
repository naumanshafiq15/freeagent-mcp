# FreeAgent API — Core Data Resources

Extracted from https://dev.freeagent.com/docs (no OpenAPI spec exists; hand-indexed 2026-07-20).

Base URL: `https://api.freeagent.com/v2` (sandbox: `https://api.sandbox.freeagent.com/v2`).
All requests/responses are JSON (XML also supported). Resources are identified by full URL
(e.g. `"contact": "https://api.freeagent.com/v2/contacts/2"`) — the API uses URLs, not bare IDs,
as foreign keys. Timestamps are UTC ISO 8601; dates are `YYYY-MM-DD`.
Unless stated otherwise, minimum access level is `Time`.

Common list-endpoint conventions:
- `view=` — named filters (per resource, below)
- `sort=` — attribute name, prefix `-` for descending (e.g. `sort=-updated_at`)
- `updated_since=` — ISO 8601 datetime
- `nested=true` — where supported, returns associated resources as nested objects instead of URIs

---

## 1. Contacts — `/contacts`

Docs: https://dev.freeagent.com/docs/contacts — Minimum access level: `Time`.

### Endpoints

| Method | Path | Status | Notes |
|---|---|---|---|
| GET | `/contacts` | 200 | List; response root `{"contacts": [...]}` |
| GET | `/contacts/:id` | 200 | Single; root `{"contact": {...}}` |
| POST | `/contacts` | 201 + Location header | Body root `{"contact": {...}}` |
| PUT | `/contacts/:id` | 200 | |
| DELETE | `/contacts/:id` | 200 | |

### Query parameters (list)

- `view=` — `all`, `active` (default), `clients`, `suppliers`, `active_projects` (clients with active projects), `completed_projects` (clients with completed projects), `open_clients` (clients with unpaid/outstanding invoices), `open_suppliers` (suppliers with outstanding bills), `hidden`
- `sort=` — `name` (default), `created_at`, `updated_at`; prefix `-` for descending
- `updated_since=` — ISO 8601 datetime

### Attributes

| Attribute | Type | Notes |
|---|---|---|
| `url` | URI | Unique identifier (read-only) |
| `first_name` | String | Required if `organisation_name` absent |
| `last_name` | String | Required if `organisation_name` absent |
| `organisation_name` | String | Required if first/last name absent |
| `email` | String | Max 2 email recipients during trial |
| `billing_email` | String | Max 2 during trial |
| `phone_number` | String | |
| `mobile` | String | |
| `address1` / `address2` / `address3` | String | |
| `town` | String | |
| `region` | String | |
| `postcode` | String | |
| `country` | String | |
| `contact_name_on_invoices` | Boolean | Show contact name on invoices |
| `default_payment_terms_in_days` | Integer | |
| `locale` | String | Invoice language (`en`, `fr`, `de`, `es`, … 40+ options) |
| `account_balance` | Decimal (string) | Read-only; negative = contact owes you |
| `uses_contact_invoice_sequence` | Boolean | |
| `charge_sales_tax` | String | `Auto`, `Always`, or `Never` |
| `sales_tax_registration_number` | String | |
| `active_projects_count` | Integer | Read-only |
| `direct_debit_mandate_state` | String | e.g. `active` (read-only) |
| `status` | String | e.g. `Active`, `Hidden` |
| `is_cis_subcontractor` | Boolean | CIS (Construction Industry Scheme) |
| `cis_deduction_rate` | String | `cis_gross`, `cis_standard`, or `cis_higher` |
| `unique_tax_reference` | String | Subcontractor UTR |
| `subcontractor_verification_number` | String | |
| `created_at` / `updated_at` | Timestamp | UTC, read-only |

### Example — GET `/contacts/:id` (200)

```json
{
  "contact": {
    "url": "https://api.freeagent.com/v2/contacts/2",
    "first_name": "test",
    "last_name": "me",
    "organisation_name": "Acme Ltd",
    "email": "test@example.com",
    "billing_email": "billing@example.com",
    "phone_number": "12345678",
    "mobile": "9876543210",
    "address1": "11 George Street",
    "address2": "South Court",
    "address3": "Flat 6",
    "town": "London",
    "region": "Southwark",
    "postcode": "SE1 6HA",
    "country": "United Kingdom",
    "contact_name_on_invoices": true,
    "default_payment_terms_in_days": 30,
    "locale": "en",
    "account_balance": "-100.0",
    "uses_contact_invoice_sequence": false,
    "charge_sales_tax": "Auto",
    "sales_tax_registration_number": "ST12345",
    "active_projects_count": 1,
    "direct_debit_mandate_state": "active",
    "status": "Active",
    "is_cis_subcontractor": true,
    "cis_deduction_rate": "cis_standard",
    "unique_tax_reference": "1234567890",
    "subcontractor_verification_number": "V1234567890",
    "created_at": "2011-09-14T16:00:41Z",
    "updated_at": "2011-09-16T09:34:41Z"
  }
}
```

POST returns 201 with the created `contact` object (same shape).

---

## 2. Categories — `/categories`

Docs: https://dev.freeagent.com/docs/categories — Minimum access level: `My Money`.
Central to reconciliation: bank-transaction explanations, bills, expenses and invoice items
reference a category by its URL.

### Endpoints

| Method | Path | Status | Notes |
|---|---|---|---|
| GET | `/categories` | 200 | Returns ALL categories grouped in four arrays |
| GET | `/categories?sub_accounts=true` | 200 | Also include sub-accounts (e.g. `750-1` bank accounts, `901-1` per-user accounts) |
| GET | `/categories/:nominal_code` | 200 | Single category by nominal code |
| POST | `/categories` | 201 | Create custom category |
| PUT | `/categories/:nominal_code` | 200 | Only categories that contain no items can be updated |
| DELETE | `/categories/:nominal_code` | 200 | Only categories that contain no items can be deleted |

### Category URL structure

Category URLs embed the nominal code, not a numeric ID:
`https://api.freeagent.com/v2/categories/285` (nominal code `285`).
Sub-accounts append a suffix: `750-1`, `901-3`, etc.

### The four category groups (GET `/categories` response keys)

| Response key | Nominal code range | Contents |
|---|---|---|
| `admin_expenses_categories` | 200–399 | Administrative expenses |
| `cost_of_sales_categories` | 096–199 | Cost of sales |
| `income_categories` | 001–049 | Income |
| `general_categories` | everything else | Assets, liabilities, equity, other (e.g. `051` Interest Received) |

### Attributes

All categories:

| Attribute | Type | Notes |
|---|---|---|
| `url` | URI | `.../categories/:nominal_code` |
| `description` | String | Category name |
| `nominal_code` | String | Zero-padded string, e.g. `"001"`, `"285"` |
| `group_description` | String | Group name (income/expense/asset categories), e.g. `"Income (normally VATable)"` |

Spending categories (cost of sales + admin expenses) additionally:

| Attribute | Type | Notes |
|---|---|---|
| `allowable_for_tax` | Boolean | Whether the expense is tax-allowable |
| `tax_reporting_name` | String | Name used on tax returns; varies by company type |
| `auto_sales_tax_rate` | String | `"Outside of scope of VAT"`, `"Zero rate"`, `"Reduced rate"`, `"Standard rate"`, `"Exempt"` |

Income categories additionally:

| Attribute | Type | Notes |
|---|---|---|
| `auto_sales_tax_rate` | String | `"Outside of scope of VAT"`, `"Zero rate"`, `"Reduced rate"`, `"Standard rate"` (no `Exempt`) |

Sub-account attributes (only with `?sub_accounts=true`; each is a URI to the linked resource):

| Attribute | Nominal code range |
|---|---|
| `bank_account` | `750-x` |
| `capital_asset_type` | `601-x` to `607-x` |
| `stock_item` | `609-x` |
| `hire_purchase` | `792-x` to `793-x` |
| `user` | `900-x` to `910-x` |

### Create/update rules (settable attributes per band)

| Band | Nominal codes | Settable attributes |
|---|---|---|
| Income | 001–049 | `description`, `nominal_code` (`group_description`, `auto_sales_tax_rate` auto-populated) |
| Cost of Sales | 096–199 | `description`, `nominal_code`, `tax_reporting_name`, `allowable_for_tax`, `auto_sales_tax_rate` |
| Admin Expenses | 200–399 | `description`, `nominal_code`, `tax_reporting_name`, `allowable_for_tax`, `auto_sales_tax_rate` |
| Current Assets | 671–720 | `description`, `nominal_code`, `tax_reporting_name` |
| Liabilities | 731–780 | `description`, `nominal_code`, `tax_reporting_name` |
| Equity | 921–960 | `description`, `nominal_code` |

### Example — GET `/categories` (200)

```json
{
  "admin_expenses_categories": [
    {
      "url": "https://api.freeagent.com/v2/categories/285",
      "description": "Accommodation and Meals",
      "nominal_code": "285",
      "allowable_for_tax": true,
      "tax_reporting_name": "Travel and subsistence expenses",
      "auto_sales_tax_rate": "Standard rate"
    }
  ],
  "cost_of_sales_categories": [
    {
      "url": "https://api.freeagent.com/v2/categories/102",
      "description": "Commission Paid",
      "nominal_code": "102",
      "allowable_for_tax": true,
      "tax_reporting_name": "Commissions Payable",
      "auto_sales_tax_rate": "Standard rate"
    }
  ],
  "income_categories": [
    {
      "url": "https://api.freeagent.com/v2/categories/001",
      "description": "Sales",
      "nominal_code": "001",
      "auto_sales_tax_rate": "Standard rate"
    }
  ],
  "general_categories": [
    {
      "url": "https://api.freeagent.com/v2/categories/051",
      "description": "Interest Received",
      "nominal_code": "051"
    }
  ]
}
```

### Example — GET `/categories/001` (200)

```json
{
  "income_categories": {
    "url": "https://api.freeagent.com/v2/categories/001",
    "description": "Sales",
    "nominal_code": "001",
    "auto_sales_tax_rate": "Standard rate"
  }
}
```

Note: the single-category response is keyed by the group name (e.g. `income_categories`),
not a generic `category` key.

---

## 3. Company — `/company`

Docs: https://dev.freeagent.com/docs/company

### Endpoints

| Method | Path | Status | Access | Notes |
|---|---|---|---|---|
| GET | `/company` | 200 | `Time` | The authenticated company (singleton; no `:id`) |
| GET | `/company/business_categories` | 200 | | Array of allowed `business_category` values ("Accounting & Bookkeeping", "Software Development", "Web Design", 50+ others) |
| GET | `/company/tax_timeline` | 200 | `Tax, Accounting and Users` | Upcoming tax events/deadlines |

Read-only; no POST/PUT/DELETE documented.

### Attributes

| Attribute | Type | Description |
|---|---|---|
| `url` | URI | API endpoint for the authenticated company |
| `id` | Integer | Company ID (returned as string in example JSON) |
| `name` | String | Company name |
| `subdomain` | String | Company subdomain |
| `type` | String | `UkLimitedCompany`, `UkLimitedLiabilityPartnership`, `UkPartnership`, `UkSoleTrader`, `UkUnincorporatedLandlord`, `UsLimitedLiabilityCompany`, `UsPartnership`, `UsSoleProprietor`, `UsCCorp`, `UsSCorp`, `UniversalCompany` |
| `currency` | String | Base accounting currency |
| `mileage_units` | String | `miles` or `kilometers` |
| `company_start_date` | Date | Date the business/company was started (`YYYY-MM-DD`) |
| `trading_start_date` | Date | Date trading commenced (if different from `company_start_date`) |
| `first_accounting_year_end` | Date | Date the first set of annual accounts are drawn up to |
| `annual_accounting_periods` | Array | `[{ "starts_on": Date, "ends_on": Date }, ...]` |
| `freeagent_start_date` | Date | Transactions on/after this date are used to calculate accounts |
| `company_registration_number` | String | |
| `sales_tax_name` | String | e.g. `VAT`, `GST`, `Sales Tax` |
| `sales_tax_registration_status` | String | e.g. `Registered` (also `De-registered` — see `sales_tax_deregistration_effective_date`) |
| `sales_tax_registration_number` | String | |
| `sales_tax_effective_date` | Date | When current sales tax took/will take effect |
| `sales_tax_rates` | Array | Current sales tax rates applicable to the company |
| `sales_tax_is_value_added` | Boolean | `true` if VAT applies |
| `cis_enabled` | Boolean | CIS for Subcontractors enabled |
| `cis_subcontractor` | Boolean | (in example response) |
| `cis_contractor` | Boolean | (in example response) |
| `business_type` | String | Free-text description of the business |
| `business_category` | String | One of the values from `/company/business_categories` |
| `short_date_format` | String | `dd mmm yy`, `dd-mm-yyyy`, `mm/dd/yyyy`, `yyyy-mm-dd` |
| `locked_attributes` | Array | Attributes that cannot be modified |
| `created_at` / `updated_at` | Timestamp | UTC |

Additional attributes for VAT-registered UK companies:

| Attribute | Type | Description |
|---|---|---|
| `vat_first_return_period_ends_on` | Date | When the first VAT return period ends |
| `initial_vat_basis` | String | VAT accounting basis at registration — `Invoice` or `Cash` |
| `initially_on_frs` | Boolean | `true` if company was on a Flat Rate Scheme at the VAT registration date |
| `initial_vat_frs_type` | String | Flat Rate Scheme the company registered under |
| `sales_tax_deregistration_effective_date` | Date | Date of VAT de-registration, if `sales_tax_registration_status` is De-registered |

### Example — GET `/company` (200)

```json
{ "company":
  {
    "url": "https://api.freeagent.com/v2/company",
    "id": "12345",
    "name": "My Company",
    "subdomain": "mycompany",
    "type": "UkLimitedCompany",
    "currency": "GBP",
    "mileage_units": "miles",
    "company_start_date": "2020-05-01",
    "freeagent_start_date": "2020-05-01",
    "first_accounting_year_end": "2011-04-30",
    "annual_accounting_periods": [
      { "starts_on": "2020-05-01", "ends_on": "2021-04-30" },
      { "starts_on": "2021-05-01", "ends_on": "2022-04-30" }
    ],
    "company_registration_number": "123456",
    "sales_tax_registration_status": "Registered",
    "sales_tax_registration_number": "123456",
    "cis_enabled": true,
    "cis_subcontractor": true,
    "cis_contractor": false
  }
}
```

### Example — GET `/company/tax_timeline` (200)

```json
{
  "timeline_items": [
    {
      "description": "VAT Return 09 11",
      "nature": "Electronic Submission and Payment Due",
      "dated_on": "2011-11-07",
      "amount_due": "-214.16",
      "is_personal": false
    }
  ]
}
```

---

## 4. Users — `/users`

Docs: https://dev.freeagent.com/docs/users
Minimum access level: `Tax, Accounting & Users` — except `GET /users/me` and updating your
own profile, which need only `Time`.

### Endpoints

| Method | Path | Status | Notes |
|---|---|---|---|
| GET | `/users` | 200 | List; root `{"users": [...]}` |
| GET | `/users/:id` | 200 | Single; root `{"user": {...}}` |
| GET | `/users/me` | 200 | Authenticated user's profile |
| POST | `/users` | 201 | |
| PUT | `/users/:id` | 200 | |
| PUT | `/users/me` | 200 | Update own profile |
| DELETE | `/users/:id` | 200 | |

### Query parameters (list)

- `view=` — `all` (default), `staff` (Owner/Director/Partner/Company Secretary/Employee/Shareholder roles), `active_staff` (non-hidden staff), `advisors` (Accountant role), `active_advisors` (non-hidden accountants)

### Attributes

| Attribute | Type | Required | Notes |
|---|---|---|---|
| `url` | URI | yes | Unique identifier (read-only) |
| `email` | String | yes | Login address |
| `first_name` | String | yes | |
| `last_name` | String | yes | |
| `role` | String | yes | `Owner`, `Director`, `Partner`, `Company Secretary`, `Employee`, `Shareholder`, `Accountant` |
| `permission_level` | Integer | | 0–8, see below |
| `ni_number` | String | | UK National Insurance number |
| `unique_tax_reference` | String | yes | 10-digit UK tax reference |
| `opening_mileage` | Decimal | | Starting mileage |
| `send_invitation` | Boolean | | Write-only on create: trigger password invitation email |
| `current_payroll_profile` | Object | | Read-only payroll data |
| `created_at` / `updated_at` | Timestamp | | UTC |

### Permission levels

```
0: No Access
1: Time
2: My Money
3: Contacts & Projects
4: Invoices, Estimates & Files
5: Bills
6: Banking
7: Tax, Accounting & Users
8: Full
```

### Example — GET `/users/:id` (200)

```json
{ "user":
  {
    "url": "https://api.freeagent.com/v2/users/1",
    "first_name": "Development",
    "last_name": "Team",
    "email": "dev@example.com",
    "role": "Director",
    "permission_level": 8,
    "ni_number": "QQ123456C",
    "unique_tax_reference": "1234567890",
    "opening_mileage": 0,
    "updated_at": "2011-08-24T08:10:23Z",
    "created_at": "2011-07-28T11:25:11Z"
  }
}
```

POST body uses the same `{"user": {...}}` shape (omit `url`/timestamps; optionally include `send_invitation`).

---

## 5. Projects — `/projects`

Docs: https://dev.freeagent.com/docs/projects — Minimum access level: `Time`.

### Endpoints

| Method | Path | Status | Notes |
|---|---|---|---|
| GET | `/projects` | 200 | List; root `{"projects": [...]}` |
| GET | `/projects?contact=<contact URL>` | 200 | Filter by contact (full contact URI as value) |
| GET | `/projects/:id` | 200 | Single; root `{"project": {...}}` |
| POST | `/projects` | 201 + Location header | |
| PUT | `/projects/:id` | 200 | |
| DELETE | `/projects/:id` | 200 | |

### Query parameters (list)

- `view=` — `active`, `completed`, `cancelled`, `hidden`
- `sort=` — `name` (default), `contact_name`, `contact_display_name`, `created_at`, `updated_at`; `-` prefix for descending
- `updated_since=` — ISO 8601 datetime
- `contact=` — full contact URI
- `nested=true` — return full contact details nested in each project

### Attributes

| Attribute | Type | Required | Description |
|---|---|---|---|
| `url` | URI | yes | Unique identifier (read-only) |
| `contact` | URI | yes | Contact to bill for the project |
| `name` | String | yes | Free-text project name |
| `status` | String | yes | `Active`, `Completed`, `Cancelled`, `Hidden` |
| `contract_po_reference` | String | | Contract / purchase order reference |
| `uses_project_invoice_sequence` | Boolean | yes | Project-level invoice sequence |
| `currency` | String | yes | ISO code (USD, GBP, EUR, …) |
| `budget` | Decimal | yes | Zero if no budget |
| `budget_units` | String | yes | `Hours`, `Days`, or `Monetary` (ex-VAT) |
| `hours_per_day` | Decimal | | e.g. `8.0` |
| `normal_billing_rate` | Decimal | | |
| `billing_period` | String | | `hour` or `day` |
| `is_ir35` | Boolean | | Falls under IR35 |
| `starts_on` / `ends_on` | Date | | `YYYY-MM-DD` |
| `include_unbilled_time_in_profitability` | Boolean | | |
| `contact_name` | String | | Read-only, in responses |
| `is_deletable` | Boolean | | Read-only, single GET only |
| `created_at` / `updated_at` | Timestamp | | UTC |

### Example — GET `/projects/:id` (200)

```json
{
  "project": {
    "name": "Test Project",
    "contact": "https://api.freeagent.com/v2/contacts/1",
    "contact_name": "Acme Trading",
    "budget": 0,
    "is_ir35": false,
    "status": "Active",
    "budget_units": "Hours",
    "normal_billing_rate": "0.0",
    "hours_per_day": "8.0",
    "uses_project_invoice_sequence": false,
    "currency": "GBP",
    "billing_period": "hour",
    "include_unbilled_time_in_profitability": true,
    "is_deletable": false,
    "created_at": "2011-09-14T16:05:57Z",
    "updated_at": "2011-09-14T16:05:57Z"
  }
}
```

POST request body is the same object under `{"project": {...}}` minus read-only fields.

---

## 6. Tasks — `/tasks`

Docs: https://dev.freeagent.com/docs/tasks — Minimum access level: `Time`.
Tasks belong to a project. `billing_rate` requires `Contacts & Projects` permission to read/write.

### Endpoints

| Method | Path | Status | Notes |
|---|---|---|---|
| GET | `/tasks` | 200 | List all; root `{"tasks": [...]}` |
| GET | `/tasks?project=<project URL>` | 200 | List tasks for one project |
| GET | `/tasks/:id` | 200 | Single; root `{"task": {...}}` |
| POST | `/tasks?project=<project URL>` | 201 | Project specified via query param, not body |
| PUT | `/tasks/:id` | 200 | |
| DELETE | `/tasks/:id` | 200 | |

(The docs page contains a typo showing `DELETE .../users/:id` for task removal; the correct
path is `DELETE /tasks/:id`.)

### Query parameters (list)

- `view=` — `all` (default), `active`, `completed`, `hidden`
- `sort=` — `name` (default), `project`, `billing_rate`, `created_at`, `updated_at`; `-` prefix for descending
- `updated_since=` — ISO 8601 datetime
- `project=` — full project URI

### Attributes

| Attribute | Type | Required | Notes |
|---|---|---|---|
| `url` | URI | yes | Unique identifier (read-only) |
| `project` | URI | | Owning project (in responses; set via `?project=` on create) |
| `name` | String | yes | |
| `currency` | String | | ISO code |
| `is_billable` | Boolean | | |
| `billing_rate` | Decimal (string) | | Requires Contacts & Projects permission |
| `billing_period` | String | | `hour` or `day` |
| `status` | String | | `Active`, `Completed`, `Hidden` |
| `is_deletable` | Boolean | | Read-only |
| `created_at` / `updated_at` | Timestamp | | UTC |

### Example — GET `/tasks/:id` (200)

```json
{
  "task": {
    "url": "https://api.freeagent.com/v2/tasks/1",
    "project": "https://api.freeagent.com/v2/projects/1",
    "name": "Sample Task",
    "currency": "GBP",
    "is_billable": true,
    "billing_rate": "0.0",
    "billing_period": "hour",
    "status": "Active",
    "created_at": "2011-08-16T11:06:57Z",
    "updated_at": "2011-08-16T11:06:57Z",
    "is_deletable": false
  }
}
```

---

## 7. Timeslips — `/timeslips`

Docs: https://dev.freeagent.com/docs/timeslips — Minimum access level: `Time`.

### Endpoints

| Method | Path | Status | Notes |
|---|---|---|---|
| GET | `/timeslips` | 200 | List; root `{"timeslips": [...]}` |
| GET | `/timeslips/:id` | 200 | Single; root `{"timeslip": {...}}` |
| POST | `/timeslips` | 201 | |
| PUT | `/timeslips/:id` | 200 | |
| DELETE | `/timeslips/:id` | 200 | |
| POST | `/timeslips/:id/timer` | 200 | Start a running timer on the timeslip |
| DELETE | `/timeslips/:id/timer` | 200 | Stop the running timer |

### Query parameters (list)

- `from_date=` / `to_date=` — `YYYY-MM-DD`
- `updated_since=` — ISO 8601 datetime
- `view=` — `all`, `unbilled`, `running`
- `user=` / `task=` / `project=` — full resource URIs
- `nested=true|false` — return associated user/project/task as nested objects

### Attributes

| Attribute | Type | Required | Notes |
|---|---|---|---|
| `url` | URI | yes | Unique identifier (read-only) |
| `task` | URI | yes | |
| `user` | URI | yes | |
| `project` | URI | yes | |
| `dated_on` | Date | yes | `YYYY-MM-DD` |
| `hours` | Decimal (string) | | `1.5` = 1h30m |
| `comment` | String | | Free text |
| `billed_on_invoice` | URI | | Invoice the timeslip was billed on (read-only) |
| `timer` | Object | | Present only while a timer is running |
| `created_at` / `updated_at` | Timestamp | | UTC |

Timer object:

| Attribute | Type | Notes |
|---|---|---|
| `running` | Boolean | Always `true` when the timer object is exposed |
| `start_from` | Datetime | Effective start; elapsed = now − `start_from` |

### Example — GET `/timeslips` (200)

```json
{
  "timeslips": [{
    "url": "https://api.freeagent.com/v2/timeslips/25",
    "user": "https://api.freeagent.com/v2/users/1",
    "project": "https://api.freeagent.com/v2/projects/1",
    "task": "https://api.freeagent.com/v2/tasks/1",
    "dated_on": "2011-08-15",
    "hours": "12.0",
    "timer": {
      "running": true,
      "start_from": "2011-08-16T01:32:00Z"
    },
    "updated_at": "2011-08-16T13:32:00Z",
    "created_at": "2011-08-16T13:32:00Z"
  }]
}
```

POST body: `{"timeslip": {"task": <URI>, "user": <URI>, "project": <URI>, "dated_on": "YYYY-MM-DD", "hours": "1.5", "comment": "..."}}`.

---

## 8. Stock Items — `/stock_items`

Docs: https://dev.freeagent.com/docs/stock_items
Minimum access level: `Invoices, Estimates and Files` — read-only API (list + get only).

### Endpoints

| Method | Path | Status | Notes |
|---|---|---|---|
| GET | `/stock_items` | 200 | List; root `{"stock_items": [...]}` |
| GET | `/stock_items/:id` | 200 | Single; root `{"stock_item": {...}}` |

### Query parameters (list)

- `sort=` — `created_at` (default), `description`, `updated_at`; `-` prefix for descending

### Attributes

| Attribute | Type | Notes |
|---|---|---|
| `url` | URI | Unique identifier |
| `description` | String | Free-text description / code identifying the item |
| `opening_quantity` | Integer | Stock on hand as of the FreeAgent Start Date |
| `opening_balance` | Decimal | Value of stock on hand as of the FreeAgent Start Date |
| `cost_of_sale_category` | URI | Spending category used for accounting (links to `/categories/...`) |
| `stock_on_hand` | Integer | Current inventory level |
| `created_at` / `updated_at` | Timestamp | UTC |

---

## 9. Attachments — `/attachments`

Docs: https://dev.freeagent.com/docs/attachments
Access: same access level as the item the file is attached to.

### Endpoints

| Method | Path | Status | Notes |
|---|---|---|---|
| GET | `/attachments/:id` | 200 | Single; root `{"attachment": {...}}` |
| DELETE | `/attachments/:id` | 200 | |

**There is no standalone upload endpoint.** Attachments are created through the PARENT
resource (expense, bill, bank transaction explanation, …) by including an `attachment`
object in that resource's POST/PUT body, with the file Base64-encoded:

```json
{
  "expense": {
    "...": "...",
    "attachment": {
      "data": "<binary file data encoded as base64>",
      "file_name": "receipt.png",
      "description": "Receipt for coffee",
      "content_type": "image/png"
    }
  }
}
```

Upload sub-attributes (per the expenses/bills docs):

| Attribute | Type | Notes |
|---|---|---|
| `data` | String | Binary data of the file, Base64-encoded |
| `file_name` | String | |
| `description` | String | Free text |
| `content_type` | String | Must be one of the allowed types below |

Allowed content types: `image/png`, `image/x-png`, `image/jpeg`, `image/jpg`, `image/gif`,
`application/x-pdf`. Maximum file size: 5 MB. Alternatively, link an EXISTING attachment by
passing a `file` field (attachment URI) instead of uploading new data.

### Read attributes

| Attribute | Type | Notes |
|---|---|---|
| `url` | URI | Unique identifier |
| `content_src` | URI | URL to the original full-size file (S3 pre-signed; temporary) |
| `content_src_medium` | URI | Medium thumbnail URL (if a thumbnail exists) |
| `content_src_small` | URI | Small thumbnail URL (if a thumbnail exists) |
| `expires_at` | Timestamp | When the `content_src` URLs expire |
| `content_type` | String | MIME type |
| `file_name` | String | Original file name |
| `file_size` | Integer | Bytes |
| `description` | String | Free text |

### Example — GET `/attachments/:id` (200)

```json
{
  "attachment": {
    "url": "https://api.freeagent.com/v2/attachments/3",
    "content_src": "https://s3.amazonaws.com/freeagent-dev/attachments/1/original.png?...",
    "content_src_medium": "https://5tak8uqfvj.execute-api.eu-west-1.amazonaws.com/thumbnail/...",
    "content_src_small": "https://5tak8uqfvj.execute-api.eu-west-1.amazonaws.com/thumbnail/...",
    "expires_at": "2020-12-03T10:27:52.000Z",
    "content_type": "image/png",
    "file_name": "barcode.png",
    "file_size": 7673,
    "description": "Receipt for coffee"
  }
}
```

---

## 10. Notes — `/notes`

Docs: https://dev.freeagent.com/docs/notes — Minimum access level: `Contacts and Projects`.
Notes belong to either a contact or a project, selected via query parameter (not body).

### Endpoints

| Method | Path | Status | Notes |
|---|---|---|---|
| GET | `/notes?contact=<contact URL>` | 200 | List notes for a contact |
| GET | `/notes?project=<project URL>` | 200 | List notes for a project |
| GET | `/notes/:id` | 200 | Single; root `{"note": {...}}` |
| POST | `/notes?contact=<contact URL>` | 200/201 | Create for contact; body requires `note` text |
| POST | `/notes?project=<project URL>` | 200/201 | Create for project; body requires `note` text |
| PUT | `/notes/:id` | 200 | Body: `note` field with revised text |
| DELETE | `/notes/:id` | 200 | |

### Attributes

| Attribute | Type | Notes |
|---|---|---|
| `url` | URI | Unique identifier |
| `note` | String | Note content (the only writable field) |
| `parent_url` | URI | The contact or project owning the note (read-only) |
| `author` | String | Name of the user who created the note (read-only) |
| `created_at` / `updated_at` | Timestamp | UTC |

---

## 11. Email Addresses — `/email_addresses`

Docs: https://dev.freeagent.com/docs/email_addresses — Minimum access level: `Time`.

Single read-only endpoint returning the verified sender email addresses for the account
(usable e.g. as invoice-email senders).

| Method | Path | Status |
|---|---|---|
| GET | `/email_addresses` | 200 |

### Example response (200)

```json
{
  "email_addresses": [
    "John Smith <jsmith@example.com>"
  ]
}
```

Response is a flat array of `"Name <email@domain>"` strings — no objects, no parameters,
no other methods.

---

## 12. Properties — `/properties`

Docs: https://dev.freeagent.com/docs/properties
Minimum access level: `Tax, Accounting & Users`.
Only applicable for companies of type `UkUnincorporatedLandlord` — other company types
cannot have or create properties.

### Endpoints

| Method | Path | Status | Notes |
|---|---|---|---|
| GET | `/properties` | 200 | List; root `{"properties": [...]}` |
| GET | `/properties/:id` | 200 | Single |
| POST | `/properties` | 201 | Body root `{"property": {...}}` |
| PUT | `/properties/:id` | 200 | |
| DELETE | `/properties/:id` | 200 | |

No query parameters documented.

### Attributes

| Attribute | Type | Required | Notes |
|---|---|---|---|
| `url` | URI | yes | Unique identifier |
| `address1` | String | yes | |
| `address2` | String or null | | |
| `address3` | String or null | | |
| `town` | String or null | | |
| `region` | String or null | | |
| `postcode` | String or null | | |
| `country` | String | | "currently defaults to United Kingdom and cannot be overriden" |

### Example — GET `/properties` (200)

```json
{
  "properties": [
    {
      "url": "https://api.freeagent.com/v2/properties/4",
      "address1": "Apartment 1901",
      "address2": "Elliott Bay Towers",
      "town": "Seattle",
      "region": "Washington",
      "postcode": "98101",
      "country": "United Kingdom"
    }
  ]
}
```
