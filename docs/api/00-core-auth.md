# FreeAgent API — Core Concepts & Authentication

Sources (dev.freeagent.com, fetched 2026-07-20):
`/docs/quick_start`, `/docs/oauth`, `/docs/introduction`, `/docs/using_curl`, `/docs/versioning`, `/docs/account_locks`

---

## 1. Base URLs

| Environment | Base API URL |
|---|---|
| Production | `https://api.freeagent.com/v2/` |
| Sandbox | `https://api.sandbox.freeagent.com/v2/` |

- All API access is over **HTTPS only**.
- The sandbox is a full parallel environment: "To use the sandbox API change the server in the examples below to `https://api.sandbox.freeagent.com`" — this applies to **all** endpoints including the OAuth endpoints. Sandbox apps must be registered on the sandbox Developer Dashboard (`dev-sandbox.freeagent.com`) and used against sandbox user accounts (`signup.sandbox.freeagent.com`).
- Resources are addressed as `https://api.freeagent.com/v2/<resource>`, e.g. `/v2/company`, `/v2/invoices`, `/v2/account_locks`. Related resources are referenced by **full URL, not numeric ID** — e.g. an account lock's `locked_by_url` is `"https://api.freeagent.com/v2/users/1"`. Treat these URLs as the canonical resource identifiers.

## 2. OAuth 2.0

FreeAgent implements **OAuth 2.0 Draft 22** (also tested against Google OAuth 2.0 Playground, Draft 10). An app gets **one access token and one refresh token per authorised FreeAgent user account**.

### Endpoints

| Purpose | Production | Sandbox |
|---|---|---|
| Authorization | `https://api.freeagent.com/v2/approve_app` | `https://api.sandbox.freeagent.com/v2/approve_app` |
| Token | `https://api.freeagent.com/v2/token_endpoint` | `https://api.sandbox.freeagent.com/v2/token_endpoint` |

Client ID and Client Secret are obtained by registering an app on the FreeAgent Developer Dashboard (unique per app).

### 2.1 Authorization request

Send the user to `GET https://api.freeagent.com/v2/approve_app` with URL parameters:

| Param | Required | Notes |
|---|---|---|
| `client_id` | required | from the Developer Dashboard |
| `response_type` | required | must be `code` |
| `redirect_uri` | required | must be URL-escaped and match a redirect URI registered in the Developer Dashboard |
| `state` | optional | arbitrary app-supplied value, echoed back |

Example (verbatim from docs):

```
https://api.freeagent.com/v2/approve_app?redirect_uri=https%3A%2F%2Fcode.google.com%2Foauthplayground%2F&response_type=code&client_id=vb2z_Ds8I_QWEdfgWE&state=xyz
```

On approval FreeAgent redirects back with the authorization code and `state`:

```
HTTP/1.1 302 Found
Location: https://client.example.com/cb?code=SplxlOBeZQQYbYS6WxSbIA&state=xyz
```

**The authorization code expires after 15 minutes.**

### 2.2 Token exchange (authorization_code)

`POST https://api.freeagent.com/v2/token_endpoint` using **HTTP Basic Auth** — Client ID as username, Client Secret as password.

POST body parameters:

| Param | Required | Value |
|---|---|---|
| `grant_type` | required | `authorization_code` |
| `code` | required | the authorization code received earlier |
| `redirect_uri` | required only if a redirect URI was specified in the authorization request | |

Example request from the docs (note the quirk — the docs show `Content-Type: application/json` but the body is actually form-encoded; in practice send the body as `application/x-www-form-urlencoded`):

```
Content-Type: application/json

grant_type=authorization_code&code=SplxlOBeZQQYbYS6WxSbIA
&redirect_uri=https%3A%2F%2Fclient%2Eexample%2Ecom%2Fcb
```

Success response (JSON):

```json
{
  "access_token": "2YotnFZFEjr1zCsicMWpAA",
  "token_type": "bearer",
  "expires_in": 3600,
  "refresh_token": "tGzv3JOkF0XG5Qx2TlKWIA",
  "refresh_token_expires_in": 631151957
}
```

(`expires_in` is in seconds — 3600 = 1 hour. `refresh_token_expires_in` 631151957 s ≈ 20 years.)

### 2.3 Using the access token

Every API request must carry:

```
Authorization: Bearer TOKEN
```

- One access token is issued per authorised FreeAgent user; identify the user behind a token via the **Get Personal Profile** endpoint (`GET /v2/users/me`).
- "An access token is currently valid for one hour but this may change in future."
- "It is not necessary to refresh the access token before the old access token expires" — refreshing lazily on next use after expiry is fine, and is what the docs suggest.

### 2.4 Refresh token flow

Same endpoint, same HTTP Basic Auth (Client ID / Client Secret):

`POST https://api.freeagent.com/v2/token_endpoint` with body:

| Param | Required | Value |
|---|---|---|
| `grant_type` | required | `refresh_token` |
| `refresh_token` | required | the refresh token received earlier |

```
grant_type=refresh_token&refresh_token=tGzv3JOkF0XG5Qx2TlKWIA
```

Success response:

```json
{
  "access_token": "2YotnFZFEjr1zCsicMWpAA",
  "token_type": "bearer",
  "expires_in": 3600,
  "refresh_token": "txtvz3JOkF0XG5Qx2TlKWIA",
  "refresh_token_expires_in": 631151957
}
```

**Refresh token rotation:** the documented refresh response includes a *new* `refresh_token` value (the example value changes from `tGzv3...` to `txtvz3...`). Clients should persist the returned `refresh_token` after every refresh. The docs do not explicitly state when/whether the old refresh token is invalidated.

Alternative shown in the rate-limit docs: token refresh can also be done with credentials as query params (no Basic Auth):

```
curl -X POST https://api.freeagent.com/v2/token_endpoint?client_id=CLIENT_ID&client_secret=CLIENT_SECRET&grant_type=refresh_token&refresh_token=TOKEN
```

## 3. Required headers

| Header | Value / format | Notes |
|---|---|---|
| `Authorization` | `Bearer TOKEN` | required on every API request |
| `Accept` | `application/json` (or `application/xml`) | selects **response** format |
| `Content-Type` | `application/json` (or `application/xml`) | declares **request** body format |
| `User-Agent` | your app name | **required** — "A user-agent must be specified to allow the FreeAgent API to identify your app" |
| `X-Api-Version` | date, e.g. `2024-10-01` | optional, see Versioning below |

Both JSON and XML are supported; this MCP server should use JSON throughout.

Canonical curl example (from `/docs/using_curl`, converted to JSON):

```
curl https://api.freeagent.com/v2/company \
  -H "Authorization: Bearer TOKEN" \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -X GET
```

### HTTP verbs

- `GET` — retrieve an existing resource
- `POST` — create a new resource
- `PUT` — update an existing resource
- `DELETE` — delete a resource

### Access levels

Resource access is limited by the authorising user's permission level; each resource documents its minimum level:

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

## 4. Pagination

List endpoints are paginated, **default 25 items per page**.

Query params:

| Param | Meaning |
|---|---|
| `page` | which page to retrieve (default 1) |
| `per_page` | records per page, **maximum 100** |

Example: `GET https://api.freeagent.com/v2/invoices?page=5&per_page=50`

Pagination info comes back in the `Link` response header (line breaks for display only):

```
Link: <https://api.freeagent.com/v2/invoices?page=4&per_page=50>; rel="prev",
<https://api.freeagent.com/v2/invoices?page=6&per_page=50>; rel="next",
<https://api.freeagent.com/v2/invoices?page=1&per_page=50>; rel="first",
<https://api.freeagent.com/v2/invoices?page=10&per_page=50>; rel="last"
```

Possible `rel` values: `prev`, `next`, `first`, `last`.

Total count header:

```
X-Total-Count: 26
```

(total number of entries it is possible to paginate over).

## 5. Rate limits

Enforced limits, **per individual user** of the integration, reset at the start of every minute/hour:

- **120 user requests per minute**
- **3600 user requests per hour**
- **15 token refreshes per minute**

For the Accountancy Practice API, limits apply per individual client (by sub-domain in the headers), not per practice.

Exceeding a limit returns **429 Too Many Requests** until the restriction expires, with a `Retry-After` header (seconds):

```
HTTP/1.1 429 Too Many Requests
Date: Wed, 27 Mar 2019 20:47:40 GMT
Retry-After: 60

You must not exceed 15 requests per 60 seconds
```

Clients **must** implement back-off using `Retry-After`; FreeAgent reviews and may restrict apps that keep hammering the API while rate-limited.

**Sandbox testing:** send header `X-RateLimit-Test: true` (any truthy value) against the sandbox to artificially lower the limit to 5 req/minute:

```
curl -H "X-RateLimit-Test: true" -H "Authorization: Bearer {token}" https://api.sandbox.freeagent.com/v2/company
```

## 6. Error responses

The core docs pages (introduction/quick start/curl/versioning/oauth/account locks) do **not** define a general error-body schema. What they document:

- **429 Too Many Requests** — plain-text body (e.g. `You must not exceed 15 requests per 60 seconds`) plus `Retry-After` header (see above).

Expect additionally (standard FreeAgent behaviour, to be confirmed against individual resource pages when indexing them):

- **401 Unauthorized** — missing/expired/invalid access token.
- **422 Unprocessable Entity** — validation failures on create/update; resource pages document per-endpoint validation.

Successful writes: `PUT`/`DELETE` on some resources (e.g. account locks) return **204 No Content** with an empty body; `GET` returns **200 OK**.

## 7. Data formats

- Responses/requests are JSON (or XML). Response payloads are wrapped in a root key named after the resource, singular for single resources and plural for lists, e.g. `{"company": {...}}`, `{"account_locks": [...]}`, `{"account_lock": {...}}` for a PUT body.
- **Dates** are strings formatted `YYYY-MM-DD` (attribute kind "Date"), e.g. `"locked_to_date": "2024-03-31"`, `"company_start_date": "2010-07-01"`.
- The `X-Api-Version` header value is also a date in `YYYY-MM-DD` form.
- URI-kind attributes hold full API URLs, e.g. `"locked_by_url": "https://api.freeagent.com/v2/users/1"` — these serve as resource identifiers.
- Booleans may be **omitted when false/not applicable** rather than serialised as `false` (e.g. `user_lock` is "true for the user account lock, omitted otherwise").
- The core pages do not document a datetime format; individual resource pages define per-attribute kinds (Date, Timestamp, etc.).

## 8. Versioning

- Header: **`X-Api-Version`**, value is a **date** (e.g. `2024-10-01`).
- Set the date "to be on or after the version of the API endpoint you wish to access". If no version matches exactly, the API falls back to the **previous** (older) version for that endpoint.
- Requests **without** the header get the current pre-versioning behaviour of each endpoint.
- Versioning exists so non-backwards-compatible changes (deleting attributes, renaming attributes, changing response meaning) can ship safely. Backwards-compatible changes (new endpoints, new attributes, bug fixes) do **not** get a new version and can appear regardless of the header.

Example:

```
curl https://api.freeagent.com/v2/company \
  -H "Authorization: Bearer TOKEN" \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -H "X-Api-Version: 2024-10-01" \
  -X GET
```

Recommendation for the MCP server: pin a fixed `X-Api-Version` date and send it on every request.

## 9. Account locks

**Minimum access level: Full (8).** Account locks prevent modification of a company's accounting records up to a given date. There are system locks (e.g. accounting year end, VAT return filed) and **one user account lock**; only the user lock can be created/updated/deleted via the API.

### Attributes (per lock object)

| Attribute | Kind | Description |
|---|---|---|
| `locked_to_date` | Date | The date of the account lock |
| `user_lock` | Boolean | `true` for the user account lock, **omitted otherwise**. Only the user account lock can be updated or deleted |
| `locked_by_description` | String | Description of the resource associated with the lock (for the user lock: the user/account manager who created it) |
| `locked_by_url` | URI | Unique identifier of the resource associated with the lock, where available |

Optional top-level attributes on the list response:

| Attribute | Kind | Description |
|---|---|---|
| `earliest_lock_date` | Date | Earliest date at which a user account lock may be set |
| `latest_lock_date` | Date | Latest date at which a user account lock may be set |

"If `earliest_lock_date` is not present, it is not possible to set a user account lock."

### Endpoints

**List** — `GET https://api.freeagent.com/v2/account_locks` → `200 OK`:

```json
{
  "account_locks": [
    {
      "locked_to_date": "2024-03-31",
      "user_lock": true,
      "locked_by_description": "Nathan Barley",
      "locked_by_url": "https://api.freeagent.com/v2/users/1"
    },
    {
      "locked_to_date": "2023-12-31",
      "locked_by_description": "Accounting Year End 2023/23"
    }
  ],
  "earliest_lock_date": "2024-01-01",
  "latest_lock_date": "2024-12-31"
}
```

**Create/Update the user account lock** — `PUT https://api.freeagent.com/v2/account_locks` → `204 No Content`:

```json
{
  "account_lock": {
    "locked_to_date": "2024-01-01"
  }
}
```

**Delete the user account lock** — `DELETE https://api.freeagent.com/v2/account_locks` → `204 No Content` (no body).

### Effect on writes

Locks "restrict modifications to accounting records": write operations (create/update/delete of transactions, explanations, invoices, etc.) dated on or before a `locked_to_date` will be rejected. The account-locks page itself does not document the exact error status/body returned for a blocked write — treat lock-violation errors as validation failures and surface the message to the user.

---

## Quick start notes (sandbox workflow)

1. Sign up for a sandbox account at `signup.sandbox.freeagent.com`, then register an app on the sandbox Developer Dashboard to get Client ID and Secret.
2. Sandbox OAuth endpoints: authorize `https://api.sandbox.freeagent.com/v2/approve_app`, token `https://api.sandbox.freeagent.com/v2/token_endpoint`.
3. Smoke test: `GET https://api.sandbox.freeagent.com/v2/company` with the Bearer token returns e.g.

```json
{"company":{"type":"UkLimitedCompany","currency":"GBP","mileage_units":"miles","company_start_date":"2010-07-01","sales_tax_registration_status":"Registered"}}
```
