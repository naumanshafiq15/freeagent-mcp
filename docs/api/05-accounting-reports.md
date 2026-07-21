# FreeAgent API — Accounting, Reports & Tax

Extracted from dev.freeagent.com docs (no OpenAPI spec exists). Base URL: `https://api.freeagent.com/v2`.
All endpoints require OAuth2 Bearer auth and `Accept: application/json`. Decimal values are returned as JSON strings (e.g. `"30.0"`).

Sources:
- https://dev.freeagent.com/docs/transactions
- https://dev.freeagent.com/docs/journal_sets
- https://dev.freeagent.com/docs/trial_balance
- https://dev.freeagent.com/docs/balance_sheet
- https://dev.freeagent.com/docs/profit_and_loss
- https://dev.freeagent.com/docs/cashflow
- https://dev.freeagent.com/docs/vat_returns
- https://dev.freeagent.com/docs/sales_tax
- https://dev.freeagent.com/docs/sales_tax_periods
- https://dev.freeagent.com/docs/currencies
- https://dev.freeagent.com/docs/final_accounts_reports

---

## 1. Accounting Transactions (General Ledger)

Read-only general ledger entries. Minimum access level: **Tax, Accounting & Users**.

### List all transactions

```
GET https://api.freeagent.com/v2/accounting/transactions
```

**Query parameters:**

| Param | Format | Notes |
|---|---|---|
| `from_date` | `YYYY-MM-DD` | Start of date range |
| `to_date` | `YYYY-MM-DD` | End of date range |
| `nominal_code` | String | Filter to a single nominal code (view filter) |

Date constraint (verbatim): "Requested date periods must be equal or less than 12 months or be contained within a single accounting year."

### Get a single transaction

```
GET https://api.freeagent.com/v2/accounting/transactions/:id
```

**Attributes:**

| Attribute | Type | Description |
|---|---|---|
| `url` | URI | Unique transaction identifier |
| `dated_on` | Date | Transaction date (`YYYY-MM-DD`) |
| `created_at` | Timestamp | Creation timestamp |
| `updated_at` | Timestamp | Last update timestamp |
| `description` | String | Transaction source description |
| `category` | URI | Category resource URL |
| `category_name` | String | Category name |
| `nominal_code` | String | Category nominal code (e.g. `750-1`) |
| `debit_value` | Decimal (string) | Debit value; **credit values are negative** |
| `source_item_url` | URI | Source accounting item (e.g. a bank transaction explanation) |
| `foreign_currency_data` | Object | Contains `currency_code` and `debit_value` when non-native currency; empty object otherwise |

**Response example:**

```json
{
    "transactions": [
        {
            "url": "https://api.freeagent.com/v2/accounting/transactions/1",
            "dated_on": "2023-01-02",
            "created_at": "2023-04-20T10:12:44.000Z",
            "updated_at": "2023-04-20T10:12:44.000Z",
            "description": "Sale",
            "category": "https://api.freeagent.com/v2/categories/750",
            "category_name": "Bank Account",
            "nominal_code": "750-1",
            "debit_value": "30.0",
            "source_item_url": "https://api.freeagent.com/v2/bank_transaction_explanations/1",
            "foreign_currency_data": {}
        }
    ]
}
```

---

## 2. Journal Sets (Manual Journals)

### Endpoints

```
GET    https://api.freeagent.com/v2/journal_sets                     # list
GET    https://api.freeagent.com/v2/journal_sets/:id                 # single
GET    https://api.freeagent.com/v2/journal_sets/opening_balances    # opening balances journal
POST   https://api.freeagent.com/v2/journal_sets                     # create -> 201 + Location header
PUT    https://api.freeagent.com/v2/journal_sets/:id                 # update -> 200 OK
DELETE https://api.freeagent.com/v2/journal_sets/:id                 # delete -> 200 OK
```

**List query parameters:** `from_date`, `to_date`, `updated_since`, `tag`.

### Journal Set attributes

| Attribute | Type | Required | Notes |
|---|---|---|---|
| `url` | URI | yes | Unique identifier |
| `dated_on` | Date | yes | `YYYY-MM-DD`; not applicable to opening balances |
| `description` | String | yes | Free-text description |
| `journal_entries` | Array | yes | Array of journal entries (below) |
| `tag` | String | no | "Tagged journal sets will not be editable by users in the app" |
| `bank_accounts` | Array | no | Read-only, opening balances only |
| `stock_items` | Array | no | Read-only, opening balances only |

### Journal Entry attributes

| Attribute | Type | Required | Context |
|---|---|---|---|
| `url` | URI | yes (existing) | Unique identifier of the entry |
| `category` | URI | yes | Accounting category resource URL |
| `debit_value` | Decimal (string) | yes | Debit amount; negative = credit |
| `description` | String | no | Entry description |
| `capital_asset_type` | URI | no | For capital asset categories 601–607 |
| `user` | URI | no | For user-linked categories (e.g. director's loan) |
| `stock_item` | URI | no | For stock categories |
| `stock_altering_quantity` | Integer | required with stock_item | Quantity change |
| `bank_account` | URI | no | Historical data only |
| `property` | URI | no | UK landlords (P&L categories) |
| `contact` | URI | no | Opening balance debtors/creditors |

Entries in a journal set must balance (debits sum to zero across the set).

### Create request example

```json
{
  "journal_set": {
    "dated_on": "2011-07-28",
    "description": "An example journal set",
    "tag": "MYAPPTAG",
    "journal_entries": [
      {
        "category": "https://api.freeagent.com/v2/categories/001",
        "description": "A Sales Correction",
        "debit_value": "-123.45"
      },
      {
        "category": "https://api.freeagent.com/v2/categories/901",
        "user": "https://api.freeagent.com/v2/users/1",
        "description": "Director's Capital Introduced",
        "debit_value": "123.45"
      }
    ]
  }
}
```

Response: `201 Created` with `Location` header containing the new resource URL.

### Update request example

Existing entries are addressed by `url`; `"_destroy": true` removes an entry; entries without `url` are added.

```json
{
  "journal_set": {
    "journal_entries": [
      {
        "url": "https://api.freeagent.com/v2/journal_sets/37/journal_entries/17",
        "_destroy": true
      },
      {
        "url": "https://api.freeagent.com/v2/journal_sets/37/journal_entries/18",
        "debit_value": "-20.0"
      },
      {
        "category": "https://api.freeagent.com/v2/categories/001",
        "debit_value": "-20.0"
      }
    ]
  }
}
```

Response: `200 OK`. Delete responds `200 OK`.

---

## 3. Trial Balance

Minimum access level: **Tax, Accounting & Users**.

```
GET https://api.freeagent.com/v2/accounting/trial_balance/summary
GET https://api.freeagent.com/v2/accounting/trial_balance/summary/opening_balances
```

**Query parameters (summary endpoint, both optional):**

| Param | Format | Behavior |
|---|---|---|
| `from_date` | `YYYY-MM-DD` | With `to_date`, custom range applies |
| `to_date` | `YYYY-MM-DD` | Alone: data spans from accounting period start to this date |

No dates: results reflect the current date.

**Response:** a `trial_balance_summary` array of objects:

| Attribute | Type | Description |
|---|---|---|
| `category` | URI (string) | Category resource URL |
| `nominal_code` | String | Legacy code format |
| `display_nominal_code` | String | Full category code for UI display |
| `name` | String | Category description |
| `total` | Decimal | Balance amount (credits negative) |
| `bank_account` | URI, optional | Present for bank account rows |
| `user` | URI, optional | Present for user-related categories |

---

## 4. Balance Sheet

### Get balance sheet

```
GET https://api.freeagent.com/v2/accounting/balance_sheet
```

**Query parameter:** `as_at_date` (optional, `YYYY-MM-DD`).

**Response (200 OK):**

```json
{
    "balance_sheet": {
        "accounting_period_start_date": "2023-03-01",
        "as_at_date": "2023-09-30",
        "currency": "GBP",
        "capital_assets": {
            "accounts": [
                {
                    "name": "Other Capital Asset Brought Forward",
                    "nominal_code": "601-4",
                    "total_debit_value": 800
                }
            ],
            "net_book_value": 1099
        },
        "current_assets": {
            "accounts": [
                {
                    "name": "Trade Debtors",
                    "nominal_code": "681",
                    "total_debit_value": 2040
                }
            ]
        },
        "current_liabilities": {
            "accounts": [
                {
                    "name": "Trade Creditors",
                    "nominal_code": "796",
                    "total_debit_value": -865
                }
            ]
        },
        "net_current_assets": 10806,
        "total_assets": 11905,
        "owners_equity": {
            "accounts": [
                {
                    "name": "Share Premium",
                    "nominal_code": "670",
                    "total_debit_value": -30
                }
            ],
            "retained_profit": -11875
        },
        "total_owners_equity": -11905
    }
}
```

Structure summary: sections `capital_assets` (with `net_book_value`), `current_assets`, `current_liabilities`, `owners_equity` (with `retained_profit`) each contain an `accounts` array of `{ name: string, nominal_code: string, total_debit_value: number }`; top-level numeric totals `net_current_assets`, `total_assets`, `total_owners_equity`; plus `accounting_period_start_date`, `as_at_date`, `currency`.

### Get opening balances

```
GET https://api.freeagent.com/v2/accounting/balance_sheet/opening_balances
```

**Response (200 OK):**

```json
{
    "balance_sheet": {
        "currency": "GBP",
        "capital_assets": {
            "net_book_value": 0
        },
        "current_assets": {
            "accounts": [
                {
                    "name": "Bank Account: Default bank account",
                    "nominal_code": "750-1",
                    "total_debit_value": 100
                }
            ]
        },
        "current_liabilities": {
            "accounts": [
                {
                    "name": "Suspense Account",
                    "nominal_code": "999",
                    "total_debit_value": -100
                }
            ]
        },
        "net_current_assets": 0,
        "total_assets": 0,
        "owners_equity": {
            "retained_profit": 0
        },
        "total_owners_equity": 0
    }
}
```

---

## 5. Profit & Loss

Minimum access level: **Tax, Accounting & Users**.

```
GET https://api.freeagent.com/v2/accounting/profit_and_loss/summary
```

**Query parameters:**

| Param | Format | Default |
|---|---|---|
| `from_date` | `YYYY-MM-DD` | Start of current accounting period |
| `to_date` | `YYYY-MM-DD` | Today |
| `accounting_period` | `YYYY/YY` (e.g. `2022/23`) | Alternative to the date params |

Constraint (verbatim): "Requested date periods must be equal to or less than 12 months or be contained within a single accounting year."

**Response structure (200 OK):**

```json
{
  "profit_and_loss_summary": {
    "from": "date",
    "to": "date",
    "income": "decimal",
    "expenses": "decimal",
    "operating_profit": "decimal",
    "less": [
      {
        "title": "string",
        "total": "decimal"
      }
    ],
    "retained_profit": "decimal",
    "retained_profit_brought_forward": "decimal",
    "retained_profit_carried_forward": "decimal"
  }
}
```

`less` is an array of deduction lines (e.g. Corporation Tax, Dividends), each `{ title, total }`.

---

## 6. Cashflow

Read-only access to **historic** cashflow data. Future-dated requests return `0` totals (no projections). Minimum access level: **Banking**.

```
GET https://api.freeagent.com/v2/cashflow
```

**Query parameters:** `from_date` (`YYYY-MM-DD`), `to_date` (`YYYY-MM-DD`).

**Response (200 OK):**

```json
{
  "cashflow": {
    "from": "2019-07-01",
    "to": "2019-09-30",
    "incoming": {
      "total": "68869.76",
      "months": [
        {
          "month": 7,
          "year": 2019,
          "total": "21387.76"
        }
      ]
    },
    "outgoing": {
      "total": "56276.55",
      "months": [
        {
          "month": 7,
          "year": 2019,
          "total": "16322.05"
        }
      ]
    },
    "balance": "12593.21"
  }
}
```

`incoming`/`outgoing` each have `total` (decimal string) and `months` array of `{ month: int, year: int, total: decimal string }`. `balance` = incoming minus outgoing.

---

## 7. VAT Returns

VAT returns are identified by their **period end date** — `:period_ends_on` (a `YYYY-MM-DD` date) is the path ID. Returns are generated per VAT period; each covers `period_starts_on` to `period_ends_on` with filing due by `filing_due_on`.

### Endpoints

```
GET https://api.freeagent.com/v2/vat_returns                    # list (Tax, Accounting & Users)
GET https://api.freeagent.com/v2/vat_returns/:period_ends_on    # detail incl. breakdown (Tax, Accounting & Users)
PUT https://api.freeagent.com/v2/vat_returns/:period_ends_on/mark_as_filed     # Full Access
PUT https://api.freeagent.com/v2/vat_returns/:period_ends_on/mark_as_unfiled   # Full Access
PUT https://api.freeagent.com/v2/vat_returns/:period_ends_on/payments/:payment_date/mark_as_paid
PUT https://api.freeagent.com/v2/vat_returns/:period_ends_on/payments/:payment_date/mark_as_unpaid
```

All respond `200 OK` with the full VAT return object. After `mark_as_filed`, `filing_status` becomes `"marked_as_filed"`; after `mark_as_unfiled`, `"unfiled"`; payment endpoints toggle payment `status` between `"marked_as_paid"` and `"unpaid"`.

### VAT Return attributes

| Attribute | Type | Description (verbatim where quoted) |
|---|---|---|
| `url` | URI | Unique identifier for the record |
| `period_ends_on` | Date | "The end date of the period covered by the return" |
| `period_starts_on` | Date | "The start date of the period covered by the return" |
| `payments` | Array | "An array of Payments" |
| `filing_due_on` | Date | "The date on which submission is due" |
| `filing_status` | String | "One of `unfiled`, `pending`, `rejected`, `filed` or `marked_as_filed`" |
| `filed_at` | Datetime | "For returns which have been filed online, the date and time at which that happened" |
| `filed_reference` | String | "For returns which have been filed online, the form bundle number returned by the submission" |
| `breakdown` | Object | "A Breakdown object" (detail endpoint only) |

**Payment attributes:**

| Attribute | Type | Description |
|---|---|---|
| `label` | String | "A human-readable name for the payment" |
| `due_on` | Date | "The date on which a payment is due" |
| `amount_due` | Decimal | "May be negative in the case of a refund" |
| `status` | String | "One of `unpaid` or `marked_as_paid`. `paid` reserved for future use." |

**Breakdown:** `{ title: String, rows: Array }`. **Breakdown Row:** `{ title: String, value: Decimal, key: String, box_number: String }` — the 9 UK VAT boxes with keys `vatDueSales`, `vatDueAcquisitions`, `totalVatDue`, `vatReclaimedCurrPeriod`, `netVatDue`, `totalValueSalesExVAT`, `totalValuePurchasesExVAT`, `totalValueGoodsSuppliedExVAT`, `totalValueGoodsAcquiredExVAT`.

### List response example

```json
{
    "vat_returns": [
        {
            "url": "https://api.freeagent.com/v2/vat_returns/2023-07-31",
            "period_ends_on": "2023-07-31",
            "period_starts_on": "2023-05-01",
            "payments": [
                {
                    "label": "Payment Due",
                    "amount_due": "5450.91",
                    "due_on": "2023-09-07",
                    "status": "unpaid"
                }
            ],
            "filing_due_on": "2023-09-07",
            "filing_status": "filed",
            "filed_at": "2023-10-10T10:32:49.000+00:00",
            "filed_reference": "00000000001"
        }
    ]
}
```

### Detail response example (with breakdown)

```json
{
    "vat_return": {
        "url": "https://api.freeagent.com/v2/vat_returns/2023-07-31",
        "period_ends_on": "2023-07-31",
        "period_starts_on": "2023-05-01",
        "payments": [
            {
                "label": "Payment Due",
                "amount_due": "5450.91",
                "due_on": "2023-09-07",
                "status": "unpaid"
            }
        ],
        "filing_due_on": "2023-09-07",
        "filing_status": "filed",
        "filed_at": "2023-10-10T10:32:49.000+00:00",
        "filed_reference": "00000000001",
        "breakdown": {
            "title": "VAT Return 01 May 23 to 31 Jul 23",
            "rows": [
                { "title": "VAT due on sales and other outputs", "value": "9658.63", "key": "vatDueSales", "box_number": 1 },
                { "title": "VAT due on acquisitions from other EC Member States", "value": "0.0", "key": "vatDueAcquisitions", "box_number": 2 },
                { "title": "Total VAT due", "value": "9658.63", "key": "totalVatDue", "box_number": 3 },
                { "title": "VAT reclaimed on purchases and other inputs (including acquisitions from the EC)", "value": "4207.72", "key": "vatReclaimedCurrPeriod", "box_number": 4 },
                { "title": "Net VAT to be paid to Customs or reclaimed by you", "value": "5450.91", "key": "netVatDue", "box_number": 5 },
                { "title": "Total value of sales and all other outputs excluding any VAT", "value": "48293.0", "key": "totalValueSalesExVAT", "box_number": 6 },
                { "title": "Total value of purchases and all other inputs excluding any VAT", "value": "21039.0", "key": "totalValuePurchasesExVAT", "box_number": 7 },
                { "title": "Total value of all supplies of goods and related costs, excluding any VAT, to other EC Member States", "value": "0.0", "key": "totalValueGoodsSuppliedExVAT", "box_number": 8 },
                { "title": "Total value of all acquisitions of goods and related costs, excluding any VAT, from other EC Member States", "value": "0.0", "key": "totalValueGoodsAcquiredExVAT", "box_number": 9 }
            ]
        }
    }
}
```

---

## 8. Sales Tax (behavioral reference, applies across resources)

The `/docs/sales_tax` page is a cross-cutting guide, not a single resource. Key attributes: `sales_tax_rate`, `manual_sales_tax_amount`, `sales_tax_value` (read-only calculated), `sales_tax_status`, `ec_status`, `place_of_supply`.

### Expenses, Bills, and Bill Items

- Neither `sales_tax_rate` nor `manual_sales_tax_amount` given (or `"sales_tax_rate": "Auto"`): API auto-applies the correct rate for the category.
- `sales_tax_rate` given: `sales_tax_value` is calculated from the gross value. Example: gross `-100.0` with rate `20` yields `sales_tax_value` of 16.67 (20% of 83.33).
- `manual_sales_tax_amount` given: response contains that amount and `sales_tax_value`, but no `sales_tax_rate`. Derive the rate with:
  ```
  net_value = abs(gross_value) - manual_sales_tax_amount
  sales_tax_rate = (manual_sales_tax_amount / net_value) * 100
  ```
- **Priority rule:** if both `manual_sales_tax_amount` and `sales_tax_rate` are provided, the rate is ignored.
- Exemptions: `"sales_tax_status": "EXEMPT"` or `"sales_tax_status": "OUT_OF_SCOPE"`.

Example expense request:

```json
{
  "expense": {
    "user": "https://api.freeagent.com/v2/users/1",
    "category": "https://api.freeagent.com/v2/categories/285",
    "dated_on": "2019-10-22",
    "gross_value": "-100.0",
    "sales_tax_rate": "20",
    "description": "Example of setting a sales_tax_rate manually",
    "receipt_reference": "001"
  }
}
```

### Invoices

- Sales tax is set via `sales_tax_rate` **at the invoice item level only** (percentage added to each item's price).
- Omitting the rate defers to the contact's `charge_sales_tax` attribute: `Always`, `Never`, or `Auto`.
- Exemptions: `"sales_tax_status": "EXEMPT"` on the item instead of a rate.
- Invoice response includes read-only `sales_tax_value` (sum of all item taxes); cannot be set manually.

### EC VAT MOSS

- Tag sales with `"ec_status": "EC VAT MOSS"`.
- Required: `place_of_supply` (country name) on MOSS invoices/estimates; `place_of_supply` **and** `sales_tax_rate` on bank transaction explanations.
- Valid `place_of_supply` countries: Austria, Belgium, Bulgaria, Croatia, Cyprus, Czech Republic, Denmark, Estonia, Finland, France, Germany, Greece, Hungary, Ireland, Italy, Latvia, Lithuania, Luxembourg, Malta, Netherlands, Poland, Portugal, Romania, Slovakia, Slovenia, Spain, Sweden.

### Sales tax rates lookup endpoint (EC MOSS)

```
GET https://api.freeagent.com/v2/ec_moss/sales_tax_rates?country=Austria&date=2017-01-01
```

| Param | Description |
|---|---|
| `country` | The `place_of_supply` value (EU member state name) |
| `date` | Transaction date, `YYYY-MM-DD` |

**Response:**

```json
{
  "sales_tax_rates": [
    { "percentage": "20.0", "band": "Standard" },
    { "percentage": "13.0", "band": "Reduced" },
    { "percentage": "12.0", "band": "Parking" }
  ]
}
```

---

## 9. Sales Tax Periods

"Only available to US and Universal companies." Access: **Estimates & Invoices** to read; **Full Access** to create/update/delete.

### Endpoints

```
GET    https://api.freeagent.com/v2/sales_tax_periods        # list -> 200
GET    https://api.freeagent.com/v2/sales_tax_periods/:id    # single -> 200
POST   https://api.freeagent.com/v2/sales_tax_periods        # create -> 201 + Location header
PUT    https://api.freeagent.com/v2/sales_tax_periods/:id    # update -> 200
DELETE https://api.freeagent.com/v2/sales_tax_periods/:id    # delete -> 200 ("Deleting a locked period is not allowed.")
```

Create/update payloads use a root `sales_tax_period` element. **Required on create:** `sales_tax_name`, `sales_tax_registration_status`, `sales_tax_is_value_added`, `effective_date`.

### Attributes

| Attribute | Type |
|---|---|
| `url` | URI |
| `sales_tax_name` | String |
| `sales_tax_rate_1` | Decimal (string) |
| `sales_tax_rate_2` | Decimal (string) |
| `sales_tax_rate_3` | Decimal (string) |
| `sales_tax_is_value_added` | Boolean |
| `sales_tax_registration_status` | String (e.g. `"Registered"`) |
| `sales_tax_registration_number` | String |
| `effective_date` | Date (`YYYY-MM-DD`) |
| `is_locked` | Boolean (read-only) |
| `second_sales_tax_name` | String |
| `second_sales_tax_rate_1` | Decimal (string) |
| `second_sales_tax_rate_2` | Decimal (string) |
| `second_sales_tax_rate_3` | Decimal (string) |
| `second_sales_tax_is_compound` | Boolean |

### Response example (single / create)

```json
{
  "sales_tax_period": {
    "url": "https://api.freeagent.com/v2/sales_tax_periods/2",
    "sales_tax_name": "First Tax",
    "sales_tax_rate_1": "2.0",
    "sales_tax_rate_2": "3.0",
    "sales_tax_rate_3": "4.0",
    "sales_tax_is_value_added": true,
    "sales_tax_registration_status": "Registered",
    "sales_tax_registration_number": "12345678",
    "effective_date": "2016-09-21",
    "is_locked": false,
    "second_sales_tax_name": "Second Tax",
    "second_sales_tax_rate_1": "10.0",
    "second_sales_tax_rate_2": "20.0",
    "second_sales_tax_rate_3": "50.0",
    "second_sales_tax_is_compound": true
  }
}
```

List response is the same object shape inside a `sales_tax_periods` array.

---

## 10. Currencies

The currencies page is a **reference list, not an API endpoint** — no HTTP endpoint, parameters, or JSON schema are documented. "Currencies are represented using three digit ISO 4217 codes" wherever a `currency` attribute appears (invoices, balance sheet, etc.).

Supported codes (as listed):

AED, AMD, AOA, ARS, AUD, AWG, AZN, BBD, BDT, BGN, BRL, BWP, CAD, CHF, CLP, CNY, COP, CRC, CUC, CUP, CZK, DKK, DOP, EGP, EUR, FJD, GBP, GEL, GHS, GTQ, GYD, HKD, HNL, HRK, HUF, IDR, ILS, INR, ISK, JMD, JPY, KES, KRW, KWD, KYD, KZT, LAK, LBP, LKR, LTL, LVL, MAD, MDL, MGA, MUR, MVR, MWK, MXN, MYR, MZN, NAD, NGN, NOK, NPR, NZD, OMR, PEN, PHP, PKR, PLN, QAR, RON, RSD, RUB, RWF, SAR, SCR, SEK, SGD, THB, TND, TRY, TTD, TWD, TZS, UAH, UGX, USD, UYU, VEF, VND, VUV, XAF, XCD, XOF, ZAR, ZMK

---

## 11. Final Accounts Reports

Identified by period end date (`:period_ends_on`, `YYYY-MM-DD`), like VAT returns. Access: **Tax, Accounting & Users** to read; **Full Access** or **Account Manager** for filing operations.

### Endpoints

```
GET https://api.freeagent.com/v2/final_accounts_reports                                   # list
GET https://api.freeagent.com/v2/final_accounts_reports/:period_ends_on                   # detail
PUT https://api.freeagent.com/v2/final_accounts_reports/:period_ends_on/mark_as_filed     # -> filing_status "marked_as_filed"
PUT https://api.freeagent.com/v2/final_accounts_reports/:period_ends_on/mark_as_unfiled   # -> filing_status "unfiled"
```

All respond `200 OK`.

### Attributes

| Attribute | Type | Description |
|---|---|---|
| `url` | URI | Unique identifier for the record |
| `period_ends_on` | Date | End date of the period |
| `period_starts_on` | Date | Start date of the period |
| `filing_due_on` | Date | The date on which submission is due |
| `filing_status` | String | One of: `draft`, `unfiled`, `pending`, `rejected`, `filed`, `marked_as_filed` |
| `filed_at` | Datetime | Date/time of online filing (if applicable) |
| `filed_reference` | String | Reference number from online submission (if applicable) |

### List response example

```json
{
    "final_accounts_reports": [
        {
            "url": "https://api.freeagent.com/v2/final_accounts_reports/2022-12-31",
            "period_ends_on": "2022-12-31",
            "period_starts_on": "2022-01-01",
            "filing_due_on": "2023-09-30",
            "filing_status": "pending"
        },
        {
            "url": "https://api.freeagent.com/v2/final_accounts_reports/2023-12-31",
            "period_ends_on": "2023-12-31",
            "period_starts_on": "2023-01-01",
            "filing_due_on": "2024-09-30",
            "filing_status": "draft"
        }
    ]
}
```

Detail / mark_as_filed / mark_as_unfiled responses return the same object shape under a `final_accounts_report` root key.
