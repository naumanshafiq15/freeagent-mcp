# FreeAgent API — Purchases

Extracted from dev.freeagent.com on 2026-07-20 (no OpenAPI spec exists; hand-indexed).
Covers: Bills, Expenses, Capital Assets, Capital Asset Types, Hire Purchases, Depreciation Profiles.

Base URL: `https://api.freeagent.com/v2`
All decimal amounts are returned as JSON **strings** (e.g. `"100.0"`). Timestamps are UTC ISO 8601. Dates are `YYYY-MM-DD`. Resources are referenced by full URI (e.g. `"contact": "https://api.freeagent.com/v2/contacts/1"`).

---

## 1. Bills

Source: https://dev.freeagent.com/docs/bills
Minimum access level: **Bills**.

### Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/v2/bills` | List all bills |
| GET | `/v2/bills/:id` | Get a single bill (includes nested `bill_items`) |
| POST | `/v2/bills` | Create a bill (201 Created, `Location` header has new bill URL) |
| PUT | `/v2/bills/:id` | Update a bill |
| DELETE | `/v2/bills/:id` | Delete a bill |

### List query parameters (`GET /v2/bills`)

- `view` — one of:
  - `all` (default)
  - `open`
  - `overdue`
  - `open_or_overdue`
  - `open_or_overdue_payments`
  - `open_or_overdue_refunds`
  - `paid`
  - `recurring`
  - `hire_purchase`
  - `cis`
- `from_date=YYYY-MM-DD`, `to_date=YYYY-MM-DD`
- `updated_since=ISO8601-timestamp`
- `nested_bill_items=true` — include bill items nested in the list response
- `contact=<contact URI>` — e.g. `?contact=https://api.freeagent.com/v2/contacts/2`
- `project=<project URI>` — e.g. `?project=https://api.freeagent.com/v2/projects/2`

### Bill attributes

| Attribute | Type | Req | Notes |
|---|---|---|---|
| `url` | URI | — | Unique identifier (read-only) |
| `contact` | URI | ✔ | Contact the bill is from |
| `reference` | String | ✔ | Free-text reference |
| `dated_on` | Date | ✔ | Bill date |
| `due_on` | Date | ✔ | Due date |
| `paid_on` | Date | | Present only when fully paid |
| `status` | String | | Read-only: `Zero Value`, `Open`, `Paid`, `Overdue`, `Refunded` |
| `long_status` | String | | Status plus relative due date, e.g. `"Open - due in about 1 month"` |
| `currency` | String | | Defaults to company's native currency |
| `total_value` | Decimal | | Including tax |
| `total_value_ex_tax` | Decimal | | Excluding tax |
| `net_value` | Decimal | | Net amount |
| `paid_value` | Decimal | | Amount paid so far |
| `due_value` | Decimal | | Amount still due |
| `native_due_value` | Decimal | | Due amount in native currency |
| `exchange_rate` | Decimal | | Currency conversion rate |
| `sales_tax_value` | Decimal | | Total sales tax |
| `second_sales_tax_value` | Decimal | | Universal accounts only |
| `ec_status` | String | | `UK/Non-EC`, `EC Goods`, `EC Services`, `Reverse Charge` |
| `comments` | String | | Free-text |
| `project` | URI | | Project reference |
| `rebill_type` | String | | `cost`, `markup`, `price` |
| `rebill_factor` | Decimal | | Required when `rebill_type` is `markup` or `price` |
| `rebill_to_project` | URI | | Project to rebill to |
| `rebilled_on_invoice_item` | URI | | Read-only; invoice the bill was rebilled on |
| `property` | URI | | Landlord companies only |
| `recurring` | String | | `Weekly`, `Two Weekly`, `Four Weekly`, `Two Monthly`, `Quarterly`, `Biannually`, `Annually`, `2-Yearly` |
| `recurring_end_date` | Date | | `YYYY-MM-DD` |
| `is_paid_by_hire_purchase` | Boolean | | Defaults to `false` |
| `attachment` | Object | | Upload: base64 `data`, `file_name`, `description`, `content_type`; max 5MB. Response: `url`, `content_src`, `content_type`, `file_name`, `file_size` |
| `cis_deduction_band` | String | | UK CIS: `cis_gross`, `cis_standard`, `cis_higher` |
| `cis_deduction_rate` | Decimal | | CIS rate (e.g. `"0.2"`) |
| `cis_deduction` | Decimal | | Deduction value |
| `cis_deduction_suffered` | Decimal | | Suffered deduction |
| `bill_items` | Array | ✔ | Up to 40 items |
| `created_at` / `updated_at` | Timestamp | — | UTC, read-only |

### Bill item attributes

| Attribute | Type | Req | Notes |
|---|---|---|---|
| `url` | URI | | Blank/omitted for new items; required on update (`""` = new item) |
| `bill` | URI | | Parent bill (read-only) |
| `category` | URI | ✔ | Accounting category |
| `description` | String | ✔ | Required when category is a capital asset category |
| `total_value` | Decimal | ✔ | Including taxes |
| `total_value_ex_tax` | Decimal | | Excluding taxes |
| `sales_tax_rate` | Decimal | | Standard rate, e.g. `"20.0"` |
| `sales_tax_value` | Decimal | | Read-only in responses |
| `manual_sales_tax_amount` | Decimal | | In native currency |
| `second_sales_tax_rate` | Decimal | | Universal accounts only |
| `second_sales_tax_value` | Decimal | | Universal accounts only |
| `sales_tax_status` | String | | `TAXABLE`, `EXEMPT`, `OUT_OF_SCOPE` |
| `second_sales_tax_status` | String | | Universal accounts only |
| `unit` | String | | `-no unit-`, `Hours`, `Days`, `Weeks`, `Months`, `Years`, `Products`, `Services`, `Training`, `Stock` |
| `quantity` | Decimal | | Defaults to `1` |
| `stock_item` | URI | | Required if unit/category is Stock |
| `stock_item_description` | String | | Read-only |
| `stock_altering_quantity` | Decimal | | For Stock items |
| `capital_asset` | URI/Object | | Read-only URI in responses; on create, pass nested `depreciation_profile` (see section 6) |
| `depreciation_schedule` | String | | **Deprecated** — use `capital_asset.depreciation_profile` |
| `project` | URI | | Project reference |
| `cis_deduction_rate` | Decimal | | CIS rate for the item |
| `_destroy` | Integer | | Update only: set `1` to delete this item |

### Create a bill — request body

```json
{
  "bill": {
    "contact": "https://api.freeagent.com/v2/contacts/1",
    "reference": "REF100",
    "dated_on": "2020-09-14",
    "due_on": "2020-10-14",
    "bill_items": [
      {
        "category": "https://api.freeagent.com/v2/categories/609",
        "description": "Description",
        "sales_tax_rate": "20.0",
        "total_value": "100.0"
      }
    ]
  }
}
```

Update (`PUT /v2/bills/:id`): same shape; each existing bill item must include its `url`. Use `"url": ""` for new items and `"_destroy": 1` to remove an item.

### Get a single bill — response (200 OK)

```json
{
  "bill": {
    "url": "https://api.freeagent.com/v2/bills/1",
    "contact": "https://api.freeagent.com/v2/contacts/1",
    "reference": "REF100",
    "dated_on": "2020-09-14",
    "due_on": "2020-10-14",
    "currency": "GBP",
    "total_value": "100.0",
    "net_value": "-83.33",
    "exchange_rate": "0.673193",
    "paid_value": "80.0",
    "due_value": "20.0",
    "sales_tax_value": "-16.67",
    "status": "Open",
    "long_status": "Open - due in about 1 month",
    "rebill_type": "price",
    "rebill_factor": "20",
    "rebill_to_project": "https://api.freeagent.com/v2/projects/1",
    "rebilled_on_invoice_item": "https://api.freeagent.com/v2/invoices/1",
    "updated_at": "2020-09-14T16:00:41Z",
    "created_at": "2020-09-14T16:00:41Z",
    "attachment": {
      "url": "https://api.freeagent.com/v2/attachments/3",
      "content_src": "https://s3.amazonaws.com/freeagent-dev/attachments/1/original.png?...",
      "content_type": "image/png",
      "file_name": "barcode.png",
      "file_size": 7673
    },
    "bill_items": [
      {
        "url": "https://api.freeagent.com/v2/bill_items/1",
        "bill": "https://api.freeagent.com/v2/bills/1",
        "description": "Alex Gregory - Bill REF100",
        "category": "https://api.freeagent.com/v2/categories/609-1",
        "quantity": "1.0",
        "unit": "Stock",
        "total_value": "100.0",
        "total_value_ex_tax": "83.33",
        "sales_tax_status": "TAXABLE",
        "second_sales_tax_status": "TAXABLE",
        "sales_tax_rate": "20.0",
        "sales_tax_value": "-16.67",
        "second_sales_tax_rate": "0.0",
        "second_sales_tax_value": "0.0",
        "stock_item": "https://api.freeagent.com/v2/stock_item/42"
      }
    ],
    "is_paid_by_hire_purchase": false
  }
}
```

### List all bills — response (200 OK)

List responses wrap objects in `"bills": [...]` and do not nest `bill_items` unless `nested_bill_items=true`. CIS fields appear when applicable:

```json
{
  "bills": [
    {
      "url": "https://api.freeagent.com/v2/bills/1",
      "contact": "https://api.freeagent.com/v2/contacts/1",
      "reference": "acsad",
      "dated_on": "2020-07-28",
      "due_on": "2020-08-27",
      "currency": "GBP",
      "total_value": "213.0",
      "net_value": "-177.5",
      "exchange_rate": "0.09702361",
      "paid_value": "164.5",
      "due_value": "13.0",
      "native_due_value": "1.27",
      "sales_tax_value": "-35.5",
      "status": "Open",
      "long_status": "Open - due in about 1 month",
      "rebill_type": "price",
      "rebill_factor": "20",
      "rebill_to_project": "https://api.freeagent.com/v2/projects/1",
      "rebilled_on_invoice_item": "https://api.freeagent.com/v2/invoices/1",
      "updated_at": "2020-07-28T12:43:36Z",
      "created_at": "2020-07-28T12:43:36Z",
      "attachment": {
        "url": "https://api.freeagent.com/v2/attachments/3",
        "content_src": "https://s3.amazonaws.com/freeagent-dev/attachments/1/original.png?...",
        "content_type": "image/png",
        "file_name": "barcode.png",
        "file_size": 7673
      },
      "cis_deduction_band": "cis_standard",
      "cis_deduction_rate": "0.2",
      "cis_deduction": "35.5",
      "cis_deduction_suffered": "32.9",
      "is_paid_by_hire_purchase": false
    }
  ]
}
```

---

## 2. Expenses

Source: https://dev.freeagent.com/docs/expenses
Minimum access level: **My Money**.
Root element: `expense` (single) / `expenses` (list and batch create).

### Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/v2/expenses` | List all expenses |
| GET | `/v2/expenses/:id` | Get a single expense |
| POST | `/v2/expenses` | Create an expense (201 Created). Batch create: POST an array under `expenses` |
| PUT | `/v2/expenses/:id` | Update an expense |
| DELETE | `/v2/expenses/:id` | Delete an expense |
| GET | `/v2/expenses/mileage_settings` | Get mileage rates and engine type/size options |

### List query parameters (`GET /v2/expenses`)

- `view` — `recent` or `recurring`
- `from_date=YYYY-MM-DD`, `to_date=YYYY-MM-DD`
- `updated_since=ISO8601-timestamp`
- `project=<project URI>`

### Expense attributes

| Attribute | Type | Req | Notes |
|---|---|---|---|
| `url` | URI | — | Unique identifier (read-only) |
| `user` | URI | ✔ | The claimant |
| `category` | URI/String | ✔ | Category URI, or the string `"Mileage"` for mileage claims |
| `dated_on` | Date | ✔ | `YYYY-MM-DD` |
| `gross_value` | Decimal | ✔* | Required except for Mileage claims. Negative = money out (e.g. `"-20.0"`) |
| `native_gross_value` | Decimal | | Gross value in native currency |
| `currency` | String | | ISO code, e.g. `USD` |
| `sales_tax_rate` | Decimal | | |
| `sales_tax_value` | Decimal | | |
| `native_sales_tax_value` | Decimal | | |
| `manual_sales_tax_amount` | Decimal | | |
| `sales_tax_status` | String | | `TAXABLE`, `EXEMPT`, `OUT_OF_SCOPE` |
| `ec_status` | String | ✔ | `UK/Non-EC`, `EC Goods`, `EC Services`, `Reverse Charge` |
| `description` | String | ✔ | |
| `receipt_reference` | String | | Receipt reference |
| `attachment` | Object | | Upload (max 5MB): `data` (base64), `file_name`, `description`, `content_type` (`image/png`, `image/x-png`, `image/jpeg`, `image/jpg`, `image/gif`, `application/x-pdf`). Link an existing attachment via `file`. Response: `url`, `content_src`, `content_type`, `file_name`, `file_size` |
| `project` | URI | | |
| `rebill_type` | String | | `cost`, `markup`, `price` |
| `rebill_factor` | Decimal | | |
| `rebilled_on_invoice` | URI | | Read-only |
| `property` | URI | | Landlord companies only |
| `recurring` | String | | `Weekly`, `Two Weekly`, `Four Weekly`, `Two Monthly`, `Quarterly`, `Biannually`, `Annually`, `2-Yearly` |
| `next_recurs_on` | Date | | Next recurrence, `YYYY-MM-DD` |
| `recurring_end_date` | Date | | Recurrence stop date, `YYYY-MM-DD` |
| `capital_asset` | URI/Object | | Read-only URI in responses (link to purchased asset). On create/update, pass a nested `depreciation_profile` object (see section 6) |
| `depreciation_schedule` | String | | **Deprecated** — use `capital_asset.depreciation_profile` |
| `created_at` / `updated_at` | Timestamp | — | UTC, read-only |

### Mileage-claim attributes (when `category` = `"Mileage"`)

| Attribute | Type | Req | Notes |
|---|---|---|---|
| `mileage` | Decimal | ✔ | Number of miles travelled |
| `vehicle_type` | String | ✔ | `Car`, `Motorcycle`, `Bicycle` |
| `engine_type` | String | | Car/Motorcycle only: `Petrol` (default), `Diesel`, `LPG`, `Electric`, `Electric (Home charger)`, `Electric (Public charger)`. Valid options per date come from `mileage_settings` |
| `engine_size` | String | | Car/Motorcycle only; values from `engine_type_and_size_options` in `mileage_settings`; defaults to first option |
| `reclaim_mileage` | Integer | | `0` (default — rebill only) or `1` (reclaim at AMAP rate) |
| `initial_rate_mileage` | Decimal | | Rate applied if under the HMRC threshold |
| `reclaim_mileage_rate` | Decimal | | Mileage reclaim rate |
| `rebill_mileage_rate` | Decimal | | Mileage rebill rate |
| `have_vat_receipt` | Boolean | | `true` if a VAT receipt is held when reclaiming |

### Get a single expense — response (200 OK)

```json
{
  "expense": {
    "user": "https://api.freeagent.com/v2/users/1",
    "category": "https://api.freeagent.com/v2/categories/285",
    "dated_on": "2011-08-24",
    "currency": "USD",
    "gross_value": "-20.0",
    "native_gross_value": "-12.0",
    "sales_tax_rate": "1.0",
    "sales_tax_value": "-0.2",
    "native_sales_tax_value": "-0.12",
    "sales_tax_status": "TAXABLE",
    "description": "Some description",
    "rebilled_on_invoice": "https://api.freeagent.com/v2/invoices/1",
    "manual_sales_tax_amount": "0.12",
    "updated_at": "2011-08-24T08:10:40Z",
    "created_at": "2011-08-24T08:10:40Z",
    "attachment": {
      "url": "https://api.freeagent.com/v2/attachments/3",
      "content_src": "https://s3.amazonaws.com/freeagent-dev/attachments/1/original.png?...",
      "content_type": "image/png",
      "file_name": "barcode.png",
      "file_size": 7673
    }
  }
}
```

Create response (201 Created) has the same shape.

### Mileage settings — `GET /v2/expenses/mileage_settings` (200 OK)

```json
{
  "mileage_settings": {
    "engine_type_and_size_options": [
      {
        "from": "1970-01-01",
        "to": "2011-05-31",
        "value": {
          "Petrol": ["Up to 1400cc", "1401-2000cc", "Over 2000cc"],
          "Diesel": ["Up to 1400cc", "1401-2000cc", "Over 2000cc"],
          "LPG": ["Up to 1400cc", "1401-2000cc", "Over 2000cc"]
        }
      },
      {
        "from": "2011-06-01",
        "to": "2019-02-28",
        "value": {
          "Petrol": ["Up to 1400cc", "1401-2000cc", "Over 2000cc"],
          "Diesel": ["Up to 1600cc", "1601-2000cc", "Over 2000cc"],
          "LPG": ["Up to 1400cc", "1401-2000cc", "Over 2000cc"]
        }
      },
      {
        "from": "2019-03-01",
        "to": "2025-08-31",
        "value": {
          "Petrol": ["Up to 1400cc", "1401-2000cc", "Over 2000cc"],
          "Diesel": ["Up to 1600cc", "1601-2000cc", "Over 2000cc"],
          "LPG": ["Up to 1400cc", "1401-2000cc", "Over 2000cc"],
          "Electric": ["All"]
        }
      },
      {
        "from": "2025-09-01",
        "to": "2099-12-31",
        "value": {
          "Petrol": ["Up to 1400cc", "1401-2000cc", "Over 2000cc"],
          "Diesel": ["Up to 1600cc", "1601-2000cc", "Over 2000cc"],
          "LPG": ["Up to 1400cc", "1401-2000cc", "Over 2000cc"],
          "Electric (Home charger)": ["All"],
          "Electric (Public charger)": ["All"]
        }
      }
    ],
    "mileage_rates": [
      {
        "from": "1970-01-01",
        "to": "2011-04-05",
        "value": {
          "Car": { "basic_rate": "0.4", "additional_rate": "0.25" },
          "Motorcycle": { "basic_rate": "0.24", "additional_rate": "0.24" },
          "Bicycle": { "basic_rate": "0.2", "additional_rate": "0.2" },
          "basic_rate_limit": 10000
        }
      },
      {
        "from": "2011-04-06",
        "to": "2099-12-31",
        "value": {
          "Car": { "basic_rate": "0.45", "additional_rate": "0.25" },
          "Motorcycle": { "basic_rate": "0.24", "additional_rate": "0.24" },
          "Bicycle": { "basic_rate": "0.2", "additional_rate": "0.2" },
          "basic_rate_limit": 10000
        }
      }
    ]
  }
}
```

---

## 3. Capital Assets

Source: https://dev.freeagent.com/docs/capital_assets
Minimum access level: **Banking**. Read-only resource — capital assets are created by explaining a purchase on a **bill item**, **expense**, or **bank transaction explanation** with a capital-asset category and a `capital_asset.depreciation_profile` (see section 6).

### Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/v2/capital_assets` | List all capital assets |
| GET | `/v2/capital_assets/:id` | Get a single capital asset |

### Query parameters

- `view` — `all`, `disposed`, `disposable`
- `include_history=true` — include `capital_asset_history` lifecycle events

### Capital asset attributes

| Attribute | Type | Notes |
|---|---|---|
| `url` | URI | Unique identifier |
| `description` | String | Free-text description |
| `asset_life_years` | Integer | **Deprecated** — use `depreciation_profile` |
| `depreciation_profile` | Object | `method`, `asset_life_years` / `annual_depreciation_percentage`, `frequency` (see section 6) |
| `asset_type` | String | System or user-created type name (see Capital Asset Types) |
| `purchased_on` | Date | `YYYY-MM-DD` |
| `disposed_on` | Date | `YYYY-MM-DD`; present when disposed |
| `capital_asset_history` | Array | Only when `include_history=true` |
| `created_at` / `updated_at` | Timestamp | UTC |

### Capital asset history event attributes (`include_history=true`)

| Attribute | Type | Notes |
|---|---|---|
| `type` | String | `purchase`, `depreciation`, `annual_investment_allowance`, `disposal` |
| `description` | String | Event description |
| `date` | Date | Event date |
| `value` | Decimal | Transaction value |
| `tax_value` | Decimal | Tax component |
| `link` | URI | The source Bill, Bank Transaction Explanation, or Expense — this is how an asset links back to its purchase document |

### List — response (200 OK)

```json
{
  "capital_assets": [
    {
      "url": "https://api.freeagent.com/v2/capital_assets/1",
      "description": "Computer",
      "asset_life_years": 2,
      "asset_type": "Computer Equipment Purchase",
      "purchased_on": "2015-10-07",
      "created_at": "2015-12-07T10:19:27.000Z",
      "updated_at": "2015-12-07T10:39:45.000Z"
    }
  ]
}
```

### Get single — response (200 OK)

```json
{
  "capital_asset": {
    "url": "https://api.freeagent.com/v2/capital_assets/3",
    "description": "Workstation",
    "asset_life_years": 2,
    "asset_type": "Computer Equipment Purchase",
    "purchased_on": "2014-10-07",
    "disposed_on": "2015-12-07",
    "created_at": "2014-10-07T10:41:21.000Z",
    "updated_at": "2014-10-07T10:41:43.000Z"
  }
}
```

---

## 4. Capital Asset Types

Source: https://dev.freeagent.com/docs/capital_asset_types
Minimum access level: **Full Access**.
Root element: `capital_asset_type` / `capital_asset_types`.

### Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/v2/capital_asset_types` | List all capital asset types (200 OK) |
| GET | `/v2/capital_asset_types/:id` | Get a single type (200 OK) |
| POST | `/v2/capital_asset_types` | Create a type (201 Created) — body: `{"capital_asset_type": {"name": "..."}}` |
| PUT | `/v2/capital_asset_types/:id` | Update a type (200 OK) — only user-created types with no items can be updated |
| DELETE | `/v2/capital_asset_types/:id` | Delete a type (200 OK) — only user-created types with no items can be deleted |

### Attributes

| Attribute | Type | Notes |
|---|---|---|
| `url` | URI | Unique identifier |
| `name` | String | Type name (only writable attribute) |
| `system_default` | Boolean | `true` for built-in types |
| `created_at` / `updated_at` | Timestamp | UTC |

System defaults: `Computer Equipment`, `Fixtures and Fittings`, `Motor Vehicles`, `Other Capital Asset`.

---

## 5. Hire Purchases

Source: https://dev.freeagent.com/docs/hire_purchases
UK companies only. Minimum access level: **Bills**.
**Read-only** resource — hire purchases are created/managed via the Bills API (bills with `is_paid_by_hire_purchase: true`; list them with `GET /v2/bills?view=hire_purchase`).

### Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/v2/hire_purchases` | List all hire purchases (200 OK) |
| GET | `/v2/hire_purchases/:id` | Get a single hire purchase (200 OK) |

### Attributes (all read-only)

| Attribute | Type | Notes |
|---|---|---|
| `url` | URI | Unique identifier |
| `description` | String | Free-text description of the bill |
| `bill` | URI | The associated bill |
| `liabilities_over_one_year_category` | URI | Long-term liability accounting category |
| `liabilities_under_one_year_category` | URI | Short-term liability accounting category |

### Get single — response (200 OK)

```json
{
  "hire_purchase": {
    "url": "https://api.freeagent.com/v2/hire_purchases/1",
    "description": "My hire purchase bill",
    "bill": "https://api.freeagent.com/v2/bills/1",
    "liabilities_over_one_year_category": "https://api.freeagent.com/v2/categories/793-1",
    "liabilities_under_one_year_category": "https://api.freeagent.com/v2/categories/792-1"
  }
}
```

List response is identical objects wrapped in `"hire_purchases": [...]`.

---

## 6. Depreciation Profiles

Source: https://dev.freeagent.com/docs/depreciation_profiles
Not a standalone endpoint — a nested structure used when creating/updating **expenses**, **bill items**, and **bank transaction explanations** that purchase a capital asset. Replaces the deprecated `depreciation_schedule` field.

### Structure

Nested under a `capital_asset` key on the parent object:

```json
{
  "capital_asset": {
    "depreciation_profile": {
      "method": "straight_line",
      "asset_life_years": 12,
      "frequency": "annually"
    }
  }
}
```

### Attributes

| Attribute | Type | Notes |
|---|---|---|
| `method` | String | `straight_line`, `reducing_balance`, `no_depreciation` |
| `asset_life_years` | Integer | Required for `straight_line`; 2–25 years |
| `annual_depreciation_percentage` | Integer/Decimal | Required for `reducing_balance`; 1–99 |
| `frequency` | String | `monthly` (default) or `annually` |

`no_depreciation` takes no additional parameters.

### Example — create an expense that purchases a capital asset

```json
{
  "expense": {
    "user": "https://api.freeagent.com/v2/users/1",
    "category": "https://api.freeagent.com/v2/categories/602-1",
    "dated_on": "2024-02-01",
    "currency": "GBP",
    "gross_value": "-20000.0",
    "description": "An example capital asset expense",
    "capital_asset": {
      "depreciation_profile": {
        "method": "straight_line",
        "asset_life_years": 10,
        "frequency": "annually"
      }
    }
  }
}
```

Bill items and bank transaction explanations use the same `capital_asset.depreciation_profile` structure.

---

## Cross-resource linkage summary

- **Bill → capital asset**: a bill item with a capital-asset category plus `capital_asset.depreciation_profile` creates a capital asset; responses expose `bill_items[].capital_asset` (URI).
- **Expense → capital asset**: same pattern via the expense-level `capital_asset` field.
- **Capital asset → source document**: `capital_asset_history[].link` (with `include_history=true`) points back to the Bill, Expense, or Bank Transaction Explanation.
- **Hire purchase → bill**: `hire_purchase.bill` URI; the bill carries `is_paid_by_hire_purchase: true` and appears under `GET /v2/bills?view=hire_purchase`.
- **Capital asset → type**: `capital_asset.asset_type` is the name of a Capital Asset Type (`/v2/capital_asset_types`).
