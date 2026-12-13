# CartNest: Local Setup (test store with Cashfree sandbox)

A demo marketplace for testing: React (Vite) website and an Express API with a SQLite database.
This file describes the original Express API in `server/`. The Cloudflare version (`worker/`) has the same features and is now the default API for the website: see `DEPLOY.md` to run and deploy it.
This file describes what runs today. `README.md` and `QUICKSTART.md` are older; where they differ, follow this file.

## 1. Requirements

- Node.js **22.5 or newer** (the API uses Node's built-in `node:sqlite`; Node 26 is tested)
- Free ports 3000 (website) and 5001 (API)

## 2. Install (first time, and after pulling changes)

```bash
cd server && npm install
cd ../client && npm install
```

## 3. Configure `server/.env`

```bash
cp server/.env.example server/.env
```

Then open `server/.env` in an editor and fill in:

| Key | What to put |
|-----|-------------|
| `JWT_SECRET` | A random string, 32+ characters. Generate: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. If empty, a temporary one is used and everyone is logged out when the API restarts. |
| `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY` | Your Cashfree **sandbox (Test)** keys from the Cashfree merchant dashboard > Developers > API Keys. Leave empty to use Cash on Delivery only. |
| `CASHFREE_ENV` | Must stay `sandbox`. The API refuses to start with anything else. |
| `CASHFREE_NOTIFY_URL` | Optional. A public `https` URL that forwards to `http://localhost:5001/api/payments/webhook` (e.g. an ngrok tunnel) if you want to test webhooks. |

Type the keys into the file yourself. Do not paste them into chats, tickets or commits. `server/.env` is git-ignored.

## 4. Run

Terminal 1, API:

```bash
cd server
npm run dev
```

Terminal 2, website:

```bash
cd client
npm run dev
```

Open http://localhost:3000. API health check: http://localhost:5001/api/health (shows whether Cashfree keys are loaded).

After changing `server/.env` or `client/tailwind.config.js`, stop and restart that terminal.

## 5. Test data

| What | Details |
|------|---------|
| Demo login | `demo@cartnest.test` / `Demo@1234` (created automatically in development) |
| Catalog | 48 products, 6 in each of 8 categories |
| Out of stock (one or more per category) | e.g. Orbit S21 Ultra, Vertex Pro 15, BoomBox Go, Lumen Maxi Dress, Hoopz Basketball, Classic Stories Box Set |
| Limited stock (“Hurry, only N left”) | e.g. Pixelon 8 (3), Zento Lite (2), Sonique Studio (1), Testing in Practice (1) |
| Coupons | `WELCOME10` (first order), `FLAT200`, `TECH15` (mobiles/electronics/audio), `STYLE25` (fashion/beauty), `BIGSAVE1000`, `OLDDEAL50` (expired, to test the error) |
| Delivery check | Any 6-digit pincode; pincodes starting with 9 are “not deliverable” |
| Cashfree sandbox payments | Use the test cards / UPI IDs from Cashfree's sandbox documentation. No real money moves. |

To reset everything (users, carts, orders, stock): stop the API, delete the `server/data/` folder, start the API again.

## 6. Test checklist

| Step | Expected result |
|------|-----------------|
| Sign up (password: 8+ chars, a letter and a number) | Logged in, back where you started |
| Logged out, click Add to Cart / Buy Now / heart | Login page opens, then returns you |
| Add to Cart on a product card or product page | Cart opens with the item; header badge updates |
| Buy Now | Item is added to the cart and checkout opens |
| Out-of-stock product | Greyed out, buttons disabled |
| Limited product, quantity above stock | Capped, with a message |
| Filters: category, price, brand, rating, discount, availability; sort tabs | List updates; filters are kept in the URL |
| Apply coupon at checkout | Discount shown in Price details; invalid / expired / ineligible codes show a reason |
| Place order with Cash on Delivery | Confirmation page; stock goes down; order in My Orders |
| Place order with Cashfree (keys set) | Cashfree sandbox popup; after paying, the server checks with Cashfree and confirms |
| Close the Cashfree popup without paying | “Payment not completed”; cancel returns stock; items stay in the cart |
| Cancel a confirmed order | Status Cancelled; stock goes back |
| 6 wrong passwords in a row | Account locked for 15 minutes |

## 7. Security in place

- Passwords hashed with bcrypt (cost 12); login errors don't reveal whether an email exists
- JWT (HS256, 1 day) with “log out of all devices” and password-change revocation
- Rate limits: 20 login/sign-up attempts per 15 minutes per IP, 10 orders per minute, 300 API calls per minute; per-account lockout after 5 failed logins
- Every request body, query and URL parameter is validated (zod); 20 KB body limit; unknown fields dropped
- Prices, discounts, coupons, delivery fee and stock are calculated only on the server; stock is reserved atomically so it can't be oversold
- Cashfree: keys only on the server; sandbox enforced; payment confirmed by calling Cashfree's Get Order API (status **and** amount checked), never by the browser; webhooks verified with HMAC-SHA256 and a timestamp window, and processed once
- Helmet security headers, CORS limited to the website address, no stack traces in API errors, API bound to 127.0.0.1

## 8. Limits (local testing only)

- Tokens are kept in the browser's localStorage. Fine for local testing; a public site should use httpOnly cookies with CSRF protection.
- Refunds for cancelled online payments are not sent to Cashfree (the order shows “Refund pending”).
- Orders stay at “Confirmed”; there is no admin panel yet to move them to Shipped/Delivered.
- No emails or SMS are sent.
- Do not put this on a public address as-is.

## 9. Project layout

| Path | Contents |
|------|----------|
| `server/src/index.js` | API entry: security middleware and routes |
| `server/src/config.js` | Reads `server/.env` |
| `server/src/database.js` | SQLite schema, seeding, demo user |
| `server/src/seed/catalog.js` | Categories, products, stock levels, coupons, sample reviews |
| `server/src/api/` | Routes: `auth`, `products`, `shop` (cart, wishlist, addresses, coupons), `orders` (orders, payments, webhook) |
| `server/src/services/` | Pricing/coupons, orders and stock, Cashfree client |
| `client/src/pages/` | One file per screen |
| `client/src/components/` | Header, footer, product card, price details, address form |
| `client/src/useShop.js` | Add to Cart, Buy Now, wishlist logic |

## 10. Add a product

Add a row to `rows` in `server/src/seed/catalog.js`, then delete `server/data/` and restart the API (or the new row won't be inserted into an existing database).

## 11. Troubleshooting

| Problem | Fix |
|---------|-----|
| Page shows a Tailwind error about `bg-brand-600` | Restart the website terminal (`Ctrl+C`, then `npm run dev`) |
| “Online payment is not set up yet” | Add sandbox keys to `server/.env` and restart the API |
| Cashfree popup error | Check the API terminal for the `[cashfree]` log line |
| Blank page | Open the browser console (F12) and read the first red error |
| “Please log in again” | Log in again (also happens when the API restarts without a `JWT_SECRET`) |
| Port already in use | `lsof -nP -iTCP:3000 -iTCP:5001 -sTCP:LISTEN`, then stop only the process IDs listed |
