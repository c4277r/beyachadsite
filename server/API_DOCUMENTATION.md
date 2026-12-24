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

### Protected staff endpoints

- `GET /donations` - ADMIN or EDITOR; returns pages of 20 and accepts `?page=2`, `?status=`, and `?paymentType=`. Responses include `pagination` metadata; totals are computed in MongoDB.
- `GET /donations/stats/overview` - ADMIN or EDITOR.
- `GET /donations/:id` - ADMIN or EDITOR.
- `PATCH /donations/:id` - ADMIN only; validates status, optional transaction ID and receipt URL.

The `PATCH` endpoint is an admin operation, not a Kesher payment callback. Existing donation records can still be managed by staff. When a record first changes from `PENDING` to `COMPLETED`, the API emails its donor a confirmation (not a tax receipt). The message includes a receipt link only if `receiptUrl` was provided. Email requires `RESEND_API_KEY` and a verified `EMAIL_FROM` sender.

## Health

`GET /health` is available outside the `/api` prefix and returns `{ "ok": true, "message": "Server is running" }`.

## Validation and errors

Invalid request bodies return HTTP 400 and field-level details. Unauthenticated requests return 401, insufficient roles return 403, missing records return 404, and unexpected server errors return 500. Public contact submissions and admin login are rate-limited.

The API currently has no content-management endpoints. Testimonials and FAQ content are hardcoded in the client.
