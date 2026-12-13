# MyEcommerce: Complete Local Setup

A demo online store for testing: React (Vite) frontend and a small Express mock API.

This file describes what runs today. Where `README.md`, `QUICKSTART.md` differ (SQLite, password checks, port 5000), follow this file.

## 1. Requirements

- Node.js 18 or newer, with npm (`node -v`)
- Free ports 3000 (website) and 5001 (API)

Port 5000 is not used because macOS often occupies it.

## 2. Install (first time only)

From the project folder:

```bash
cd server && npm install
cd ../client && npm install
```

The server still lists `better-sqlite3`, which the mock API does not use. npm may warn that its install script was blocked; this can be ignored.

## 3. Run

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

Open http://localhost:3000. Check the API at http://localhost:5001/api/health.

To stop, press `Ctrl+C` in each terminal.

## 4. Test checklist

| Step | Expected result |
|------|-----------------|
| Sign up with any email and password | You are logged in |
| Click **Add to Cart** on a product card or product page | Cart page opens with the product; header badge updates |
| Click **Buy Now** | Product is added to the cart and checkout opens |
| Refresh the cart page | Items are still there |
| Fill the address and click **Place Order** | Confirmation page; order appears in My Orders |
| Click the heart on a product | Product appears in Wishlist |
| Logged out, click Add to Cart or Buy Now | Login page opens |

## 5. Project layout

| Path | Contents |
|------|----------|
| `server/src/index.js` | The whole mock API and the product list |
| `client/src/pages/` | One file per screen |
| `client/src/components/` | Header, footer, product card |
| `client/src/useShop.js` | Add to Cart and Buy Now logic |
| `client/src/api.js` | API address and calls |
| `client/public/images/` | Product illustrations (original SVG files) |

The other files in `server/src/` (`db.js`, `utils.js`, `routes/`) are from an earlier database version and are not loaded.

## 6. Add a product

1. Put an image in `client/public/images/`.
2. Add an entry to `mockProducts` in `server/src/index.js`, with `image_url: '/images/your-file.svg'`.

## 7. Limits (local testing only)

- **No real login security.** Any password is accepted, and anyone can sign in as any email.
- **Data is held in memory.** Carts, wishlists, orders and profiles are erased when the API restarts.
- **Payments are simulated.** No money moves and no card details are collected.
- **No email is sent**, although the confirmation page says one is.

Do not put this on a public address until login, a database and payments are built properly. Cloudflare Pages can host only the frontend; the Express API needs a Node host or a rewrite for Cloudflare Workers.

## 8. Troubleshooting

| Problem | Fix |
|---------|-----|
| Blank page | Open the browser console (F12) and read the first red error |
| "Please log in again" or sudden logout | Log in again |
| Cart is empty after editing server code | Expected: the API restarted |
| Port already in use | Run `lsof -nP -iTCP:3000 -iTCP:5001 -sTCP:LISTEN`, then stop only the process IDs listed |
| Products do not load | Confirm the API terminal is running |
