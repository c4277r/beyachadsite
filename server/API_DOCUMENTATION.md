# Server API

Base URL in local development: `http://localhost:4000/api`.

All successful API responses use `{ "success": true, "data": ... }`. Errors use `{ "success": false, "message": ..., "details": [...] }`.

## Authentication

### `POST /auth/login`

Public, rate-limited login. Body:

```json
{ "email": "admin@example.com", "password": "your-password" }
```

Returns a short-lived JWT and user details. Send the token to protected endpoints with `Authorization: Bearer <token>`.

There is no public registration endpoint. Create the first admin using the documented `npm run admin:create` command from the server folder.

## Contact messages

### `POST /contact`

Public and rate-limited. Body:

```json
{
  "firstName": "דוד",
  "lastName": "כהן",
  "email": "david@example.com",
  "phone": "0501234567",
  "message": "אני רוצה לשמוע פרטים נוספים על העמותה."
}
```

Valid submissions are saved as `UNREAD` and return HTTP 201.
The team receives an email notification at `SITE_TEAM_EMAIL` (default: `beitbeyachad@gmail.com`) when the message is saved. Configure `RESEND_API_KEY` and a Resend-verified `EMAIL_FROM` sender; delivery failures are logged without failing the submission.

### Protected staff endpoints

All require a valid JWT and ADMIN or EDITOR role:

- `GET /contact` - list messages in pages of 20; optional `?page=2` and `?status=UNREAD|READ|HANDLED|ARCHIVED`. Responses include `pagination` metadata.
- `GET /contact/:id` - retrieve one message.
- `PATCH /contact/:id` - set `status` and optionally internal `notes`.
- `DELETE /contact/:id` - permanently delete a message.

## Donations

Donation buttons on the client redirect directly to Kesher's hosted payment page. The donor enters the amount and donor/payment details on Kesher; the site does not collect or transmit them. No public `POST /donations` endpoint is available.

### Kesher CRM webhook

Configure Kesher's CRM webhook to send transaction create/update events using `POST` to `https://<server-origin>/api/webhooks/kesher`. The endpoint accepts `NumTransaction`, `Sum` (whole shekels), `Currency` (`1` for ILS), and `TransactionType` (`debit`). It does not trust the webhook as payment proof: it fetches the transaction from Kesher's `GetTranData` API using the server-only `KESHER_API_USERNAME` and `KESHER_API_PASSWORD`, checks transaction ID, amount, currency, debit type, and an explicit success status, then stores a unique `COMPLETED` donation. Duplicate notifications are idempotent.

Kesher's supplied documentation does not specify a webhook signature, so this endpoint cannot authenticate the sender with a Kesher signature. Instead, it confirms every transaction server-to-server with Kesher before recording it. Deploy behind HTTPS, configure the credentials as deployment secrets, and test the actual `GetTranData` response/status fields with Kesher before enabling the webhook. Unknown or incomplete responses fail closed. Donations recorded from the hosted page are labeled `KESHER_HOSTED`; donor details are not collected by this site.

### Protected staff endpoints

- `GET /donations` - ADMIN or EDITOR; returns pages of 20 and accepts `?page=2`, `?status=`, and `?paymentType=`. Responses include `pagination` metadata; totals are computed in MongoDB.
- `GET /donations/stats/overview` - ADMIN or EDITOR.
- `GET /donations/:id` - ADMIN or EDITOR.
- `PATCH /donations/:id` - ADMIN only; can set `PENDING` or `FAILED`, but cannot set `COMPLETED`.

Admins cannot set status to `COMPLETED`; only a transaction verified against Kesher's API can be recorded as completed. A signed webhook is not supported by the supplied Kesher specification.

## Health

`GET /health` is available outside the `/api` prefix and returns `{ "ok": true, "message": "Server is running" }`.

## Validation and errors

Invalid request bodies return HTTP 400 and field-level details. Unauthenticated requests return 401, insufficient roles return 403, missing records return 404, and unexpected server errors return 500. Public contact submissions and admin login are rate-limited.

The API currently has no content-management endpoints. Testimonials and FAQ content are hardcoded in the client.
