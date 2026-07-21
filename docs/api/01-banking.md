# FreeAgent API Reference: Banking

Source pages (fetched 2026-07-20, no OpenAPI spec exists):
- https://dev.freeagent.com/docs/bank_accounts
- https://dev.freeagent.com/docs/bank_transactions
- https://dev.freeagent.com/docs/bank_transaction_explanations
- https://dev.freeagent.com/docs/bank_feeds

Base URL: `https://api.freeagent.com/v2` (sandbox: `https://api.sandbox.freeagent.com/v2`).
Minimum access level for all banking endpoints: **"Banking"** (unless otherwise stated).
All monetary values are returned as decimal **strings** (e.g. `"-730.0"`). Dates are `YYYY-MM-DD`; timestamps are ISO 8601 UTC.
Resources are identified by full URIs (e.g. `https://api.freeagent.com/v2/bank_accounts/1`), not bare IDs — pass full URIs when a parameter or attribute is typed URI.

---

## 1. Bank Accounts

### Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/v2/bank_accounts` | List all bank accounts |
| GET | `/v2/bank_accounts/:id` | Get a single bank account |
| POST | `/v2/bank_accounts` | Create a bank account |
| PUT | `/v2/bank_accounts/:id` | Update a bank account |
| DELETE | `/v2/bank_accounts/:id` | Delete a bank account |

### List query parameters

- `view` — filter by account type:
  - `standard_bank_accounts`
  - `credit_card_accounts`
  - `paypal_accounts`

### Account types (`type` attribute)

- `StandardBankAccount` (default)
- `CreditCardAccount`
- `EcommerceAccount`

Note: the docs' type list names `EcommerceAccount`, while the attribute tables refer to "Additional PaypalAccount attributes" and the list filter is `paypal_accounts` — the PayPal/e-commerce account is the same third type; verify the exact `type` string against a live response before hard-coding an enum.

### Attributes (all account types)

| Attribute | Type | Required | Notes |
|-----------|------|----------|-------|
| `url` | URI | read-only | Unique identifier |
| `type` | String | yes | One of the types above |
| `name` | String | yes | Account name |
| `bank_name` | String | yes | Name of the bank |
| `currency` | String | no | Defaults to company native currency; immutable once the account has transactions |
| `is_personal` | Boolean | no | `true` = personal, `false` = business |
| `is_primary` | Boolean | read-only | `true` if this is the company's primary account |
| `status` | String | no | `active` or `hidden` |
| `opening_balance` | Decimal | no | Balance at FreeAgent start date |
| `current_balance` | Decimal | read-only | Latest balance |
| `latest_activity_date` | Date | read-only | `YYYY-MM-DD` |
| `bank_code` | String | no | `generic`, `barclays`, `natwest`, `rbs` |
| `bank_guess_enabled` | Boolean | no | Whether "guess" (auto-categorisation) is enabled |
| `created_at` | Timestamp | read-only | UTC |
| `updated_at` | Timestamp | read-only | UTC |

#### Additional `StandardBankAccount` attributes

| Attribute | Type | Notes |
|-----------|------|-------|
| `account_number` | String | Bank account number |
| `sort_code` | String | Sort code / routing number |
| `secondary_sort_code` | String | Secondary sort code |
| `iban` | String | IBAN |
| `bic` | String | BIC / SWIFT code |

#### Additional `CreditCardAccount` attributes

| Attribute | Type | Required | Notes |
|-----------|------|----------|-------|
| `account_number` | String | yes | Last four digits only |

#### Additional PayPal account attributes

| Attribute | Type | Required | Notes |
|-----------|------|----------|-------|
| `email` | String | yes | PayPal login email |

### Request/response shapes

POST/PUT payloads use a root `bank_account` element containing the writable attributes above. Responses: `201 Created` (POST), `200 OK` (GET/PUT).

List response (200):

```json
{
  "bank_accounts": [{
    "url": "https://api.freeagent.com/v2/bank_accounts/1",
    "opening_balance": "0.0",
    "type": "StandardBankAccount",
    "name": "Default bank account",
    "is_personal": false,
    "status": "active",
    "currency": "GBP",
    "current_balance": "0.0",
    "updated_at": "2011-07-28T11:25:20Z",
    "created_at": "2011-07-28T11:25:11Z"
  }]
}
```

Single account response (200):

```json
{
  "bank_account": {
    "opening_balance": "0.0",
    "type": "StandardBankAccount",
    "name": "Default bank account",
    "is_personal": false,
    "status": "active",
    "currency": "GBP",
    "current_balance": "0.0",
    "updated_at": "2011-07-28T11:25:20Z",
    "created_at": "2011-07-28T11:25:11Z",
    "bank_guess_enabled": false
  }
}
```

---

## 2. Bank Transactions

Bank transactions are the statement lines to reconcile. They are created by bank feeds, statement uploads, or manually — **not** via a plain POST of a single transaction. A transaction is reconciled by attaching one or more *bank transaction explanations* (section 3) until `unexplained_amount` reaches `"0.0"`.

### Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/v2/bank_transactions?bank_account=:bank_account` | List transactions for an account |
| GET | `/v2/bank_transactions/:id` | Get a single transaction |
| DELETE | `/v2/bank_transaction/:id` | Delete a transaction (path is singular `bank_transaction` in the docs — likely a docs typo; test `/v2/bank_transactions/:id` too) |
| POST | `/v2/bank_transactions/statement?bank_account=:bank_account` | Upload a statement (creates transactions) |

Deletion constraint (quoted from docs): "Bank transactions can only be deleted if they are fully unexplained or if there are no explanations for the transaction."

### List query parameters

| Parameter | Type | Notes |
|-----------|------|-------|
| `bank_account` | URI | **Required.** The account whose transactions to list |
| `from_date` | Date | `YYYY-MM-DD` |
| `to_date` | Date | `YYYY-MM-DD` |
| `updated_since` | Timestamp | ISO 8601, e.g. `2017-05-22T09:00:00.000Z` |
| `view` | String | See values below (default `all`) |
| `last_uploaded` | Boolean | Return only transactions from the most recently uploaded statement |

#### `view` values (all documented values)

- `all` (default)
- `unexplained`
- `explained`
- `manual`
- `imported`
- `marked_for_review`

### Bank transaction attributes

| Attribute | Type | Notes |
|-----------|------|-------|
| `url` | URI | Unique identifier |
| `amount` | Decimal | In the company's native currency |
| `bank_account` | URI | Owning bank account |
| `dated_on` | Date | Transaction date, `YYYY-MM-DD` |
| `description` | String | Free-text description |
| `full_description` | String | Description plus transaction type and amount |
| `uploaded_at` | Timestamp | When the transaction was uploaded/imported |
| `unexplained_amount` | Decimal | Amount not yet covered by explanations; `"0.0"` when fully explained |
| `is_manual` | Boolean | `true` = manually entered, `false` = imported (feed/statement) |
| `transaction_id` | String | Unique ID (the `fitid`) |
| `matching_transactions_count` | Integer | Count of transactions with similar descriptions |
| `bank_transaction_explanations` | Array | Nested explanations (see example) |
| `created_at` | Timestamp | UTC |
| `updated_at` | Timestamp | UTC |

There is no documented transaction-level `status` or `marked_for_review` attribute — "marked for review" and "unexplained/explained" states are exposed via the `view` filter (and `marked_for_review` lives on the explanation resource).

### List response example (200)

```json
{ "bank_transactions":[
  {
    "url":"https://api.freeagent.com/v2/bank_transactions/8",
    "amount":"-730.0",
    "bank_account":"https://api.freeagent.com/v2/bank_accounts/1",
    "dated_on":"2020-07-06",
    "description":".Reichert, Kautzer and Schultz/.harness end-to-end e-business 665-454-0057 x55609",
    "full_description": ".Reichert, Kautzer and Schultz/.harness end-to-end e-business 665-454-0057 x55609/OTHER/£730.0",
    "uploaded_at": "2020-07-06T15:26:21.000Z",
    "unexplained_amount":"0.0",
    "is_manual":false,
    "transaction_id":"049b807d-83ea-4d98-854c-e84b18775d31",
    "created_at": "2020-07-06T15:26:21.000Z",
    "updated_at": "2020-07-06T15:26:21.000Z",
    "matching_transactions_count": 0,
    "bank_transaction_explanations": []
  }
]}
```

### Single transaction response example (200) — with nested explanations

```json
{ "bank_transaction":
  {
    "url":"https://api.freeagent.com/v2/bank_transactions/15",
    "amount":"-730.0",
    "bank_account":"https://api.freeagent.com/v2/bank_accounts/1",
    "dated_on":"2020-07-06",
    "description":".Reichert, Kautzer and Schultz/.harness end-to-end e-business 665-454-0057 x55609",
    "full_description": ".Reichert, Kautzer and Schultz/.harness end-to-end e-business 665-454-0057 x55609/OTHER/£730.0",
    "uploaded_at": "2020-07-06T15:26:21.000Z",
    "unexplained_amount":"0.0",
    "is_manual":false,
    "transaction_id":"049b807d-83ea-4d98-854c-e84b18775d31",
    "created_at": "2020-07-06T15:26:21.000Z",
    "updated_at": "2020-07-06T15:26:21.000Z",
    "matching_transactions_count": 0,
    "bank_transaction_explanations":[
      {
        "url":"https://api.freeagent.com/v2/bank_transaction_explanations/8",
        "bank_transaction":"https://api.freeagent.com/v2/bank_transactions/8",
        "bank_account":"https://api.freeagent.com/v2/bank_accounts/1",
        "dated_on":"2020-07-06",
        "description":"harness end-to-end e-business",
        "entry_type":"Business Entertaining",
        "gross_value":"-730.0",
        "is_deletable":true
      }
    ]
  }
}
```

Note the nested explanation includes an `entry_type` (human-readable category name) not shown on the standalone explanation resource.

### Statement upload

`POST /v2/bank_transactions/statement?bank_account=:bank_account`

Accepts either a JSON array of transactions (root element `statement`) or a file upload in OFX, QBO, QIF, or CSV format.

Per-transaction attributes in the JSON body:

| Attribute | Required | Default | Notes |
|-----------|----------|---------|-------|
| `dated_on` | yes | — | `YYYY-MM-DD` |
| `description` | no | `""` | |
| `amount` | no | `0` | Numeric (not string) in the example |
| `fitid` | no | — | Unique transaction ID for dedupe |
| `transaction_type` | no | `OTHER` | One of: `CREDIT`, `DEBIT`, `INT`, `DIV`, `FEE`, `SRVCHG`, `DEP`, `ATM`, `POS`, `XFER`, `CHECK`, `PAYMENT`, `CASH`, `DIRECTDEP`, `DIRECTDEBIT`, `REPEATPMT`, `OTHER` |

Request body example:

```json
{ "statement" :
  [
    {
      "dated_on" : "2019-07-01",
      "amount" : -100,
      "description" : "Local Council",
      "fitid" : "049b807d-83ea-4d98-854c-e84b18775d31"
    },
    {
      "dated_on" : "2019-07-05",
      "amount" : 3560,
      "description" : "Sales",
      "fitid" : "8956efc9-549a-45e4-b3e9-fadb8f070ec6"
    }
  ]
}
```

---

## 3. Bank Transaction Explanations

An explanation records *what a bank transaction was for*. This is the core reconciliation resource: creating an explanation against a `bank_transaction` reduces that transaction's `unexplained_amount` by the explanation's `gross_value`; a transaction may carry multiple explanations (split), and it counts as `explained` when `unexplained_amount` is zero. Deleting an explanation restores the parent transaction's unexplained amount. If you create an explanation with `bank_account` (no `bank_transaction`), FreeAgent creates a **new manual bank transaction** in that account and explains it.

### Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/v2/bank_transaction_explanations?bank_account=:bank_account` | List explanations for an account |
| GET | `/v2/bank_transaction_explanations/:id` | Get a single explanation |
| POST | `/v2/bank_transaction_explanations` | Create an explanation |
| PUT | `/v2/bank_transaction_explanations/:id` | Update an explanation |
| DELETE | `/v2/bank_transaction_explanations/:id` | Delete an explanation (allowed when `is_deletable` is true) |

### List query parameters

| Parameter | Notes |
|-----------|-------|
| `bank_account` | Required for listing (URI) |
| `from_date` / `to_date` | Date range, `YYYY-MM-DD` |
| `updated_since` | ISO 8601 timestamp |

### Core attributes

| Attribute | Type | Required | Notes |
|-----------|------|----------|-------|
| `url` | URI | read-only | Unique identifier |
| `bank_transaction` | URI | required if `bank_account` absent | The transaction being explained |
| `bank_account` | URI | required if `bank_transaction` absent | Creates + explains a new manual transaction in this account |
| `dated_on` | Date | yes | Explanation date |
| `gross_value` | Decimal | yes | Amount in the bank account's currency; negative = money out, positive = money in |
| `description` | String | conditional | Optional; not required for transfers and invoice/bill receipts |
| `category` | URI | conditional | Accounting category (`/v2/categories/:nominal_code`); required for plain money in/out, omitted when `paid_invoice`/`paid_bill`/`paid_user`/`transfer_bank_account` implies the category |
| `type` | String | read-only | Explanation type, e.g. `"Payment"`, `"Invoice Receipt"` |

### Sales tax attributes

| Attribute | Type | Notes |
|-----------|------|-------|
| `sales_tax_status` | String | `TAXABLE`, `EXEMPT`, `OUT_OF_SCOPE` |
| `sales_tax_rate` | Decimal | Standard or EC VAT MOSS rate (percentage) |
| `sales_tax_value` | Decimal | Tax amount |
| `second_sales_tax_rate` | Decimal | Universal (dual-tax) accounts only |
| `second_sales_tax_value` | Decimal | Universal accounts only |
| `ec_status` | String | `UK/Non-EC`, `EC Goods`, `EC Services`, `Reverse Charge`, `EC VAT MOSS` |
| `place_of_supply` | String | Required when `ec_status` = `EC VAT MOSS` |

### Type-specific attributes

Payment / Refund (money out with a category):
- `project` (URI, optional) — link spend to a project
- `rebill_type` (String, required if rebilling) — `cost`, `markup`, or `price`
- `rebill_factor` (Decimal) — required for `markup` / `price`
- `receipt_reference` (String)

Invoice Receipt / Credit Note Refund:
- `paid_invoice` (URI, required) — the invoice (or credit note) being paid
- `foreign_currency_value` (Decimal) — amount in the invoice's foreign currency, when it differs from the account currency

Bill Payment / Refund:
- `paid_bill` (URI, required) — the bill being paid
- `foreign_currency_value` (Decimal) — foreign currency equivalent

Money paid to/from a user (e.g. expenses repayment, drawings, salary-type categories):
- `paid_user` (URI, required) — the user

Transfer between own accounts:
- `transfer_bank_account` (URI, required) — the other account (destination for money out, source for money in)

Stock:
- `stock_item` (URI, required)
- `stock_altering_quantity` (Integer, required)

Capital assets:
- `capital_asset` (URI, read-only)
- `asset_life_years` (String, deprecated) — depreciation years
- `disposed_asset` (URI) — asset being disposed

Opening balances:
- `direct_contact` (URI) — contact for opening-balance tracking

### Other attributes

| Attribute | Type | Notes |
|-----------|------|-------|
| `cheque_number` | String | Cheque reference |
| `attachment` | Object | Upload on create: `{ data (base64), file_name, description, content_type }`; max 5MB; content types: `image/png`, `image/jpeg`, `image/gif`, `application/x-pdf`. Returned on read as `{ url, content_type, file_name, file_size }` |
| `marked_for_review` | Boolean | Explanation pending approval |
| `is_money_in` | Boolean | read-only |
| `is_money_out` | Boolean | read-only |
| `is_money_paid_to_user` | Boolean | read-only |
| `is_locked` | Boolean | read-only — edit restricted |
| `locked_attributes` | Array | read-only — attribute names that cannot be modified |
| `locked_reason` | String | read-only |
| `is_deletable` | Boolean | read-only — whether DELETE is permitted |

### Recipes: attribute combinations per reconciliation scenario

All POST/PUT payloads are wrapped in a root `bank_transaction_explanation` element.

1. Money out with a category (payment): `bank_transaction`, `dated_on`, `gross_value` (negative), `category`, `description`; optionally `project` + `rebill_type`/`rebill_factor`, `receipt_reference`, sales tax fields, `attachment`.
2. Money in with a category (sale/other income): same as above with positive `gross_value` and an income category.
3. Invoice receipt (customer paid an invoice): `bank_transaction`, `dated_on`, `gross_value` (positive), `paid_invoice`; add `foreign_currency_value` for foreign-currency invoices. No `category` (implied).
4. Bill payment (paying a supplier bill): `bank_transaction`, `dated_on`, `gross_value` (negative), `paid_bill`; optionally `foreign_currency_value`.
5. Transfer between own accounts: `bank_transaction` (or `bank_account`), `dated_on`, `gross_value`, `transfer_bank_account`. No `category`, no `description` required. Explaining one side as a transfer creates the matching entry in the other account.
6. Money paid to/from a user: `bank_transaction`, `dated_on`, `gross_value`, `category` (a user-type category such as expenses/drawings), `paid_user`.
7. Split transaction: create multiple explanations against the same `bank_transaction`, each with a partial `gross_value`, until `unexplained_amount` is `0.0`.

### Example POST request — invoice receipt (201 Created)

```json
{
  "bank_transaction_explanation": {
    "bank_transaction": "https://api.freeagent.com/v2/bank_transactions/8",
    "dated_on": "2019-05-01",
    "description": "Client payment received",
    "gross_value": "500.0",
    "paid_invoice": "https://api.freeagent.com/v2/invoices/123",
    "sales_tax_status": "TAXABLE",
    "sales_tax_rate": "0.0",
    "sales_tax_value": "0.0"
  }
}
```

### Example POST request — transfer between accounts

```json
{
  "bank_transaction_explanation": {
    "bank_account": "https://api.freeagent.com/v2/bank_accounts/1",
    "transfer_bank_account": "https://api.freeagent.com/v2/bank_accounts/2",
    "dated_on": "2019-05-01",
    "gross_value": "-170.0"
  }
}
```

### Example response (payment with project rebilling and attachment)

```json
{
  "bank_transaction_explanation": {
    "url": "https://api.freeagent.com/v2/bank_transaction_explanations/20",
    "bank_transaction": "https://api.freeagent.com/v2/bank_transactions/20",
    "bank_account": "https://api.freeagent.com/v2/bank_accounts/1",
    "category": "https://api.freeagent.com/v2/categories/366",
    "dated_on": "2019-12-01",
    "description": "Professional services",
    "gross_value": "-90.0",
    "project": "https://api.freeagent.com/v2/projects/1",
    "rebill_type": "markup",
    "rebill_factor": "0.25",
    "updated_at": "2020-02-06T11:08:28.000Z",
    "sales_tax_status": "TAXABLE",
    "sales_tax_rate": "20.0",
    "sales_tax_value": "-15.00",
    "is_deletable": true,
    "attachment": {
      "url": "https://api.freeagent.com/v2/attachments/3",
      "content_type": "application/pdf",
      "file_name": "receipt.pdf",
      "file_size": 466028
    }
  }
}
```

---

## 4. Bank Feeds

Read-only resource describing automated transaction imports into bank accounts.

### Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/v2/bank_feeds` | List all bank feeds |
| GET | `/v2/bank_feeds/:id` | Get a single bank feed (404 if not found) |

### Attributes

| Attribute | Type | Notes |
|-----------|------|-------|
| `url` | URI | Unique identifier |
| `bank_account` | URI | Account the feed imports into |
| `state` | String | Feed status, e.g. `enabled` |
| `feed_type` | String | `api` or `open_banking` |
| `bank_service_name` | String | Bank display name |
| `sca_expires_at` | DateTime | ISO 8601; Strong Customer Authentication expiry (API feeds only) |
| `created_at` | Timestamp | UTC |
| `updated_at` | Timestamp | UTC |

### Response examples (200 OK)

Single feed:

```json
{
    "bank_feed": {
        "url": "http://api.freeagent.com/v2/bank_feeds/7",
        "bank_account": "https://api.freeagent.com/v2/bank_accounts/22",
        "state": "enabled",
        "created_at": "2020-11-17T09:50:02.000Z",
        "updated_at": "2020-11-17T09:50:02.000Z",
        "feed_type": "api",
        "bank_service_name": "Mettle",
        "sca_expires_at": "2021-01-01T01:01:01.000Z"
    }
}
```

List: same objects inside a `"bank_feeds": [ ... ]` array.

---

## Reconciliation flow summary (for MCP tool design)

1. `GET /v2/bank_accounts` — pick the account.
2. `GET /v2/bank_transactions?bank_account=...&view=unexplained` (+ `from_date`/`to_date`/`updated_since`) — find lines needing reconciliation; `unexplained_amount` shows what remains.
3. For each transaction, `POST /v2/bank_transaction_explanations` with the appropriate recipe (category / `paid_invoice` / `paid_bill` / `paid_user` / `transfer_bank_account`).
4. Fix mistakes with `PUT`/`DELETE /v2/bank_transaction_explanations/:id` (check `is_deletable`/`is_locked` first).
5. `view=marked_for_review` surfaces auto-explained items awaiting approval; `marked_for_review` lives on the explanation.
