# Backend authentication APIs

The server starts with `npm run dev` or `npm start`. On startup it creates the initial admin account if `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` are all configured. Admin credentials are not changed on later restarts.

## Authentication routes

All routes are prefixed with `/api/auth`.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/register` | Public | Register a dealer; account starts pending and triggers an admin email |
| `POST` | `/login` | Public | Log in an admin or approved dealer |
| `POST` | `/forgot-password` | Public | Request a one-time password reset code by email |
| `POST` | `/reset-password` | Public | Reset using `email`, `otp`, and `newPassword` |
| `PATCH` | `/change-password` | Bearer token | Change password using `currentPassword` and `newPassword` |
| `GET` | `/admin/dealers/pending` | Admin bearer token | List dealer applications awaiting review |
| `PATCH` | `/admin/dealers/:dealerId/review` | Admin bearer token | Approve or reject a dealer with `decision` (`approved` or `rejected`) and optional `rejectionReason` |

Dealer registration requires `fullName`, `businessName`, `email`, and `password`; `phone` is optional. Passwords must be 8–72 UTF-8 bytes. Pending and rejected dealers cannot log in.

Send authenticated requests with `Authorization: Bearer <token>`. Password resets expire after 10 minutes, allow up to five code attempts, and are rate-limited per account.

## Environment variables

The server requires `JWT_SECRET` and `MONGODB_URL`; Mongoose connects to the `harivitthalindustries` database regardless of the database name in the URI. Admin bootstrap uses `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`. Set `CLIENT_URL` to the exact allowed frontend origin(s), comma-separated, for example `https://example.com,https://admin.example.com`; origins are matched exactly and wildcards are not used. Email delivery additionally requires `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASS`; `MAIL_FROM` is optional and defaults to `SMTP_USER`. `OTP_HASH_SECRET` is optional and defaults to `JWT_SECRET`.

The current `.env` does not include the SMTP variables; add them there before expecting email delivery.

## Catalog, product images, and inquiries

### Public catalog

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/categories` | Public | List active categories |
| `GET` | `/api/products` | Public, optional bearer token | List active products with pagination, category, and search filters |
| `GET` | `/api/products/:slug` | Public, optional bearer token | Get an active product |
| `POST` | `/api/products/:productId/inquiries` | Public or approved dealer | Save a buyer or dealer product inquiry and email its details to the admin |

Without a token, product responses contain only the retail `price`. An approved dealer's bearer token returns only the dealer `price`. Admin product APIs return both `prices.retail` and `prices.dealer`. Buyers submit `customerName`, `customerEmail`, `customerPhone`, and an optional `message`; dealers only need to submit an optional `message` and may include `variantSku`. Each inquiry is saved for the admin panel and emailed to `ADMIN_EMAIL`. If email delivery fails, the inquiry remains saved and its notification state is visible to admins.

### Admin catalog and inquiries

All `/api/admin` routes require an admin bearer token.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/admin/products` | List products, including inactive products |
| `GET` | `/api/admin/products/:productId` | Get a product and both prices |
| `POST` | `/api/admin/products` | Create a product |
| `PUT` | `/api/admin/products/:productId` | Update product fields and/or images |
| `DELETE` | `/api/admin/products/:productId` | Remove a product from the active catalog |
| `GET` | `/api/admin/categories` | List categories, including inactive ones |
| `POST` | `/api/admin/categories` | Create a category |
| `GET` | `/api/admin/inquiries` | List buyer/dealer inquiries, filterable by `status`, `requesterType`, and `emailStatus` |
| `PATCH` | `/api/admin/inquiries/:inquiryId/status` | Set inquiry status to `new`, `contacted`, or `closed` |
| `POST` | `/api/admin/inquiries/:inquiryId/email/retry` | Retry a failed or pending inquiry email |

Product creation requires `name`, `category` (category ID), and a nonempty `variants` array. Each variant has `sku`, `name`, and `prices: { retail, dealer }`; `attributes` and `stockQuantity` are optional. Use `multipart/form-data` for product create/update: send image files under the repeated `images` field, and send `variants` as a JSON string. Images are limited to 10 per product and 5 MB each; JPEG, PNG, and WebP are accepted. Uploading images during an update replaces the existing gallery unless `keepImagePublicIds` is supplied as a JSON array of existing image IDs. Product deletion is a soft delete to preserve inquiry history; admins can reactivate a product by setting `isActive` to `true`.

Cloudinary uploads require `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. These variables are not currently present in `.env`; add them before creating products with images.

Inquiry email delivery uses the SMTP configuration above and sends the buyer/dealer contact details and product name, slug, ID, and selected variant details to `ADMIN_EMAIL`. `ADMIN_EMAIL` must be set to the administrator's mailbox. New inquiries track `pending`, `sending`, `sent`, or `failed` email state and attempt count for the admin portal.

## Test every API with Postman

### 1. Configure and start the backend

Set `MONGODB_URL`, `JWT_SECRET`, `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `.env`. For email tests, also set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASS` (`MAIL_FROM` is optional). For image tests, set the three `CLOUDINARY_*` variables listed above. Start MongoDB, then run:

```powershell
cd backend
npm install
npm run dev
```

Create a Postman environment with:

| Variable | Example |
| --- | --- |
| `baseUrl` | `http://localhost:5000` |
| `adminToken` | Leave empty until admin login |
| `dealerToken` | Leave empty until approved dealer login |
| `dealerId` | Leave empty until dealer registration |
| `categoryId` | Leave empty until category creation |
| `productId` | Leave empty until product creation |
| `productSlug` | Leave empty until product creation |
| `inquiryId` | Leave empty until inquiry submission |

Use `{{baseUrl}}` in request URLs. Send JSON requests as `Body > raw > JSON`. For protected routes, use `Authorization > Bearer Token` and the appropriate `{{adminToken}}` or `{{dealerToken}}`. Do not put real credentials in a shared Postman collection.

### 2. Health check

| Method | URL | Body |
| --- | --- | --- |
| `GET` | `{{baseUrl}}/` | None |

Expect a successful response indicating the API is running.

### 3. Dealer and admin authentication

| Method | URL | Body |
| --- | --- | --- |
| `POST` | `{{baseUrl}}/api/auth/register` | `{"fullName":"Test Dealer","businessName":"Example Furniture","email":"dealer@example.com","phone":"5551234567","password":"ChangeMe123!"}` |
| `POST` | `{{baseUrl}}/api/auth/login` | `{"email":"<configured-admin-email>","password":"<configured-admin-password>"}` |
| `POST` | `{{baseUrl}}/api/auth/login` | `{"email":"dealer@example.com","password":"ChangeMe123!"}` |
| `POST` | `{{baseUrl}}/api/auth/forgot-password` | `{"email":"dealer@example.com"}` |
| `POST` | `{{baseUrl}}/api/auth/reset-password` | `{"email":"dealer@example.com","otp":"<six-digit-email-code>","newPassword":"NewPassword123!"}` |
| `PATCH` | `{{baseUrl}}/api/auth/change-password` | `{"currentPassword":"<current-password>","newPassword":"NewPassword123!"}` |
| `GET` | `{{baseUrl}}/api/auth/admin/dealers/pending` | None; admin bearer token |
| `PATCH` | `{{baseUrl}}/api/auth/admin/dealers/{{dealerId}}/review` | `{"decision":"approved"}`; admin bearer token |

After admin login, save the response `token` as `adminToken`. Dealer registration returns the dealer `_id`; save it as `dealerId`. The new dealer should be pending and cannot log in until approved. After approval, log in as the dealer and save its `token` as `dealerToken`. To test rejection instead, send `{"decision":"rejected","rejectionReason":"Please contact our sales team."}`.

Password-reset requests deliberately return a generic response whether or not an account exists. When SMTP is configured, use the code delivered to the account email before it expires. Password change requires a valid bearer token.

### 4. Categories and public product catalog

| Method | URL | Body |
| --- | --- | --- |
| `GET` | `{{baseUrl}}/api/categories` | None |
| `POST` | `{{baseUrl}}/api/admin/categories` | `{"name":"Dining Tables","description":"Dining furniture"}`; admin bearer token |
| `GET` | `{{baseUrl}}/api/admin/categories` | None; admin bearer token |
| `GET` | `{{baseUrl}}/api/products?page=1&limit=20&search=table` | None; optional dealer bearer token |
| `GET` | `{{baseUrl}}/api/products/{{productSlug}}` | None; optional dealer bearer token |

Save the category `_id` from the create response as `categoryId`. Public product requests do not need a token and return the retail price. Repeat the product requests with `dealerToken`; approved dealers should see only the dealer price.

### 5. Admin product management

| Method | URL | Body |
| --- | --- | --- |
| `GET` | `{{baseUrl}}/api/admin/products` | None; admin bearer token |
| `GET` | `{{baseUrl}}/api/admin/products/{{productId}}` | None; admin bearer token |
| `POST` | `{{baseUrl}}/api/admin/products` | JSON for products without images, or multipart form-data for images; admin bearer token |
| `PUT` | `{{baseUrl}}/api/admin/products/{{productId}}` | Partial product fields; multipart form-data when changing images; admin bearer token |
| `DELETE` | `{{baseUrl}}/api/admin/products/{{productId}}` | None; admin bearer token |

Example product fields:

```json
{
  "name": "Six Seat Dining Table",
  "slug": "six-seat-dining-table",
  "description": "Solid wood dining table",
  "category": "{{categoryId}}",
  "currency": "INR",
  "variants": [
    {
      "sku": "TABLE-6-SEAT",
      "name": "Six Seat",
      "attributes": { "finish": "Oak" },
      "prices": { "retail": 45000, "dealer": 36000 },
      "stockQuantity": 5
    }
  ]
}
```

For multiple images, choose `Body > form-data`, add each file under the field name `images`, and add `variants` as a **Text** field containing the JSON array shown above. Add other product properties as text fields. Let Postman set the multipart `Content-Type` and boundary. On update, uploading images replaces the current gallery unless `keepImagePublicIds` is sent as a JSON array of existing image public IDs. `DELETE` deactivates the product rather than erasing inquiry history; use `PUT` with `isActive` set to `true` to reactivate it.

### 6. Buyer and dealer inquiries

| Method | URL | Body |
| --- | --- | --- |
| `POST` | `{{baseUrl}}/api/products/{{productId}}/inquiries` | Buyer JSON below; no token |
| `POST` | `{{baseUrl}}/api/products/{{productId}}/inquiries` | `{"variantSku":"TABLE-6-SEAT","message":"Please send dealer details."}`; dealer bearer token |

Buyer body:

```json
{
  "customerName": "Test Buyer",
  "customerEmail": "buyer@example.com",
  "customerPhone": "5559876543",
  "variantSku": "TABLE-6-SEAT",
  "message": "Please share delivery options."
}
```

Both requests create a record visible to the admin. When SMTP is configured, the admin also receives an email containing the requester and product/variant details. Save the response inquiry `id` as `inquiryId`. If email delivery fails, the request remains saved and the response reports `notificationSent: false`.

### 7. Admin inquiry portal APIs

| Method | URL | Body |
| --- | --- | --- |
| `GET` | `{{baseUrl}}/api/admin/inquiries?page=1&limit=20` | None; admin bearer token |
| `GET` | `{{baseUrl}}/api/admin/inquiries?requesterType=dealer&emailStatus=failed` | None; admin bearer token |
| `PATCH` | `{{baseUrl}}/api/admin/inquiries/{{inquiryId}}/status` | `{"status":"contacted"}`; admin bearer token |
| `POST` | `{{baseUrl}}/api/admin/inquiries/{{inquiryId}}/email/retry` | None; admin bearer token |

The inquiry list includes contact snapshots, product/variant details, inquiry status, and email-delivery status. The retry endpoint is for pending/failed delivery; a currently sending or already sent notification is not resent.
