# CartNest on Cloudflare

One Cloudflare Worker runs everything:

| Piece | Where it lives | Cloudflare product |
|-------|----------------|--------------------|
| Website (React build in `client/dist`) | served by the Worker | Workers Static Assets |
| API (`/api/...`) | `worker/src/` (Hono) | Workers |
| Data: users, carts, wishlists, addresses, orders, stock, reviews | `cartnest-db` | D1 (SQLite) |
| Expiring unpaid online orders every 5 minutes | `scheduled()` in `worker/src/index.js` | Cron Triggers |

The site and the API share one address, so there is no CORS setup. The Free plan is enough to start.

## 1. Run it locally (same code as online)

```bash
cd worker
npm install
cp .dev.vars.example .dev.vars
```

Put a random `JWT_SECRET` in `worker/.dev.vars` (generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`).

```bash
npm run db:local
```

```bash
npm run preview
```

Open http://localhost:8787. Demo login: `demo@cartnest.test` / `Demo@1234` (local database only).

For hot reload while editing the website, run `npm run dev` in `worker/` and `npm run dev` in `client/` (http://localhost:3000; Vite forwards `/api` to the Worker on 8787).

## 2. First deploy

Log in to Cloudflare in your own terminal (opens the browser; never share API tokens in chat):

```bash
cd worker
npx wrangler login
```

Create the database and copy the `database_id` it prints into `worker/wrangler.jsonc`:

```bash
npx wrangler d1 create cartnest-db
```

Create the tables and load the catalog online:

```bash
npm run db:remote
```

Set the login secret (paste a new random string when asked):

```bash
npx wrangler secret put JWT_SECRET
```

Build the website and deploy:

```bash
npm run deploy
```

Wrangler prints the address, e.g. `https://cartnest.<your-subdomain>.workers.dev`.

## 3. Later deploys: automatic from GitHub

The Worker is connected to `erjafariqbal/CartNext` (Workers Builds). Every push to `main` builds and deploys:

1. Make a branch for the feature: `git checkout -b feature/<name>`
2. Code and test locally (`cd worker && npm run preview`), then commit and push the branch.
3. Merge it into `main` (a pull request on GitHub, or `git checkout main && git merge feature/<name> && git push`).
4. Cloudflare deploys `main` within a few minutes. Watch it under Workers & Pages > cartnest > Deployments.

The build runs `npm run ci:deploy` in `worker/`: installs the website's packages, builds it, applies any new database migrations, then deploys.
Branches other than `main` get a preview build with its own link, which uses the same live database.

Manual deploy from your machine still works: `cd worker && npm run deploy`.

## 4. Turn on Cashfree (sandbox) later

1. Add the keys as secrets (typed into your terminal, not into chat):

   ```bash
   npx wrangler secret put CASHFREE_APP_ID
   ```

   ```bash
   npx wrangler secret put CASHFREE_SECRET_KEY
   ```

2. In `worker/wrangler.jsonc` set `"CASHFREE_ENABLED": "true"`, then `npm run deploy`.
3. In the Cashfree dashboard, set the webhook URL to `https://<your-site>/api/payments/webhook` and whitelist your site's domain.

`CASHFREE_ENV` must stay `sandbox`; the API refuses anything else. To switch it off again, set `CASHFREE_ENABLED` back to `"false"` and deploy.

## 5. Adding features

| To add | Do this |
|--------|---------|
| An API route | Add it to a file in `worker/src/routes/` (or a new file mounted in `worker/src/index.js`) |
| A database table or column | New file `worker/migrations/0003_<name>.sql` (never edit applied ones), then `npm run db:local` and `npm run db:remote` |
| A product or coupon | Edit `worker/seed/catalog.js`, then put the new rows in a new migration (the catalog migration only runs once per database) |
| A setting or feature switch | Add it to `vars` in `worker/wrangler.jsonc` (or as a secret) and read it in `worker/src/config.js` |
| A payment method | New file in `worker/src/payments/`, register it in `payments/index.js`, add the option in `client/src/pages/Checkout.jsx` |

## 6. Differences from the old Express API (`server/`)

- Passwords use PBKDF2-SHA256 (built into Workers) instead of bcrypt. Accounts from the old local database don't carry over.
- Rate limits are stored in D1 so they work across Cloudflare's servers. The per-IP 300 requests/minute limit was dropped; Cloudflare's own protection covers that.
- Several-step changes (placing, paying, cancelling orders) run as one atomic D1 batch; stock can't go below zero, so it can't be oversold.

## 7. Before sharing the address widely

- Login tokens are kept in the browser's localStorage. Fine for a test store; a real shop should move to httpOnly cookies.
- The demo account isn't created online. Register a new account on the live site.
- Check the Worker's CPU time in the Cloudflare dashboard after a few logins. Password hashing is the heaviest step; if requests fail with "exceeded CPU", the Workers Paid plan (USD 5/month) raises the limit.
