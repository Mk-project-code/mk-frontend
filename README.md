# mk-frontend

Next.js (Pages Router) storefront for MontKailash — a real Next.js +
FastAPI app converted from the `.dc.html` click-through prototype (see
`../MontKailash.dc.html` and the other `*.dc.html` files at the repo
root, now archived under `../docs/legacy-prototype/` once the conversion
was complete). Visual design (colors, spacing, copy) is ported directly
from those files — see `styles/globals.css` for the extracted design
tokens.

## Architecture

- `mk-backend` (FastAPI) is **not reachable from the browser** — only
  from this Next.js server. Every page fetches data server-side via
  `getServerSideProps`, and every browser-triggered mutation (sign in, add
  to cart, place an order, admin actions…) goes through a same-origin
  `pages/api/*.js` route that proxies to the backend and relays cookies
  (`lib/serverApiProxy.js`). See `../host-app-ngrok.sh` for why: only the
  frontend is tunneled when hosting this publicly.
- **Customer** auth/cart/orders/rewards/wishlist/watches live under
  `/account/*`, backed by `mk_session` (see `lib/auth.js`,
  `lib/accountData.js`, `lib/AuthContext.js`, `lib/CartContext.js`).
- **Staff** auth + the admin dashboard live under `/admin/*`, backed by a
  wholly separate `mk_staff_session` cookie and account table (see
  `lib/staffAuth.js`, `components/AdminShell.js`) — a staff login must
  never double as a customer login, or vice versa.
- `lib/stores.js` holds the selected-store cookie (`mk_selected_store`,
  plain and non-HttpOnly so both client components and
  `getServerSideProps` can read it) and the hardcoded store list — see its
  file comment for why that's not fetched from `/stores` yet.
- `lib/productDisplay.js` holds the shared colored-initial-tile /
  stock-dot / badge logic ported from the prototype's `colorFor()`/
  `stockMeta()`, used by `ProductCard`, `/cart`, `/compare`, and the PDP.
- `lib/CompareContext.js` is a client-only, localStorage-backed selection
  (max 4, matching the source) shared between `/search` and `/compare`.

## Known gaps (see file-level comments for the reasoning)

- **Now implemented, despite what older notes here said**: the PDP's
  competitor price-market table (`pages/products/[id].js`'s market
  section), and the admin "Market & pricing desk" tab + map
  (`pages/admin/market.js`, `components/CompetitorMap.js`) and
  "Analytics & usability" tab (`pages/admin/analytics.js`) — both backed
  by real `mk-backend` routers (`admin_market.py`, `admin_analytics.py`),
  not fabricated data. If you're relying on an older read of this file
  (or an audit that quoted it), those three are done.
- `store_inventory` (real per-store stock) exists but isn't populated by
  anything yet — every product shows "Availability not confirmed" until a
  stock-taking flow is built.
- **Now implemented, despite what older notes here said**: checkout does
  persist a delivery address (`CreateOrderRequest.delivery_address`/
  `delivery_postal`, required when `fulfilment == "delivery"` — see
  `pages/checkout.js`'s `step1Disabled`) — `/admin/delivery` reads it
  alongside contact info. Checkout also now offers a saved-address picker
  (`lib/accountData.js`'s `getAddresses`) that prefills those same fields
  from the customer's address book (`pages/account/delivery.js`) instead of
  requiring a retype every order.
- Rewards points redemption isn't wired to a specific order's discount yet
  (the account/ledger exist; applying a redemption at checkout doesn't).
- Sign-out is a no-op (auth is stateless JWT, not a DB-checked session) —
  a token stays valid until it expires (`jwt_ttl_minutes`) even after the
  user signs out. `/auth/signin` and `/staff/signin` lock out after 5 failed
  attempts from the same source (email + IP) in 15 minutes, or 20 failed
  attempts for the same email across any IP (`app/security.py`) — but
  there's still no way to revoke a single already-issued token early.
- Wishlist/price-watch "notify" and `/auth/request-password-reset` don't
  send anything — no email provider is wired up.

## Setup

```bash
cd mk-frontend
npm install
cp .env.local.example .env.local   # set NEXT_PUBLIC_API_BASE to mk-backend's URL
npm run dev
```

Requires `mk-backend` running (see `../mk-backend/README.md`) and its
Postgres database reachable. `../host-app-ngrok.sh` starts both together
plus an ngrok tunnel for local demo/testing.

## Key routes

- `/`, `/search`, `/products`, `/products/[id]`, `/compare` — browsing
- `/cart`, `/checkout` — the 5-step checkout flow
- `/account/*` — customer dashboard, orders, rewards, wishlist, watches,
  sign in/up (`/account/login`)
- `/admin/*` — staff dashboard (`/admin/login` to sign in) — see
  `../mk-backend/README.md` for the dev-only seed credentials
- `/legal` — Privacy/Terms/Accessibility (`?doc=`)
