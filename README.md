# ARON ecommerce

An Arabic Darija storefront with a French landing-page option, the approved Kolchizwine layout, black and gold branding, and the original bottle colors. A React frontend connects to an Express API and a persistent SQLite database. Node.js 24 or newer is required.

## Run locally

```powershell
npm install
npm run dev
```

Store: http://localhost:5173/

Admin: http://localhost:5173/admin

The API runs on port 3001. The initial administrator email and generated password are stored privately in `data/initial-admin.txt`. First sign-in requires a new password of at least 12 characters. Changing it deletes the setup credentials and revokes other sessions. Passwords are stored as salted hashes.

## Store and admin

- Add, edit, publish and delete products; upload images; set prices, stock, highlights and categories.
- Create categories and collections and assign products. Published items appear in the storefront, search and filters.
- Configure the store name, tagline, announcement, contact details, shipping fee, free-shipping threshold and order availability.
- Receive cash-on-delivery orders, confirm shipping charges, manage order status, save internal notes and export CSV.
- See actual order counts and delivered revenue in the dashboard.

The perfume pack starts at 199 DH and contains Citron, Mangue and Vanille, each 200 ml. Polish remains an unpublished product until its price and availability are configured. Shipping starts unspecified and must be confirmed before an order can be confirmed for dispatch. Set a shipping fee of 0 for free delivery.

Checkout uses current server prices and inventory. Retries are idempotent. Cancellation or return restores reserved stock once. Historical orders retain their original prices. Browser storage contains cart items only; customer details are stored with orders on the server.

## Production

```powershell
npm run build
npm start
```

The built store and admin are served with the API at http://localhost:3001/. The previous `/kolchi.html` preview redirects to the main shop. `npm run preview` serves only the frontend and does not start checkout's API.

Configure contact details and delivery settings in Admin before accepting public orders. Public hosting and online card payments are not included. For hosting behind HTTPS, configure `HOST`, `PORT`, `ALLOWED_ORIGINS`, `COOKIE_SECURE=1`, and `TRUST_PROXY=1` for the actual environment. `ARON_ADMIN_EMAIL` and `ARON_ADMIN_PASSWORD` can provision the first administrator when creating a new database; they do not replace an existing account. `ARON_DATA_DIR` can set the persistent data directory.

Catalog, account and order data live in `data/aron.sqlite`; uploaded images live in `data/uploads/`. Preserve this directory across deployments. Stop the server before copying the entire data directory for a consistent backup. Data, credentials and environment files are excluded from Git.

## Verify

```powershell
npm run build
npm test
```

API and browser tests use isolated temporary databases and never alter development orders or accounts. Browser tests use installed Google Chrome and exercise the production build, mobile layouts, cart, checkout, admin publishing, settings and order management. API tests also verify session protection, first-login password rotation, stock, idempotency and status transitions.

## Main files

- `src/ReferenceLanding.tsx`: the approved landing-page structure and product storytelling.
- `src/Storefront.tsx`, `src/CatalogSection.tsx`: live catalog, cart and checkout.
- `src/Admin.tsx`: authenticated administration.
- `server/`: API, database, sessions and catalog seed.
- `public/images/`: existing product artwork, displayed without recoloring.

The earlier French storefront is preserved in `previous-storefront.html` and `src/landing.*`.

## Deployment and continuous integration

GitHub Actions runs the production build, all API/browser tests, a production container build, and container runtime/persistence checks on pushes to `main` and on pull requests. CI installs Playwright Chromium; local browser tests use Chrome unless `PLAYWRIGHT_CHANNEL` is set.

`Dockerfile` builds a Node.js 24 production image and runs as the unprivileged `node` user. Mount a persistent volume at `/app/data` so catalog changes, orders, uploads and administrator accounts survive container replacement. Use one application replica with this SQLite database. The image excludes local data, initial credentials, source PDFs and environment files.

```powershell
docker build -t aron-ecommerce .
docker volume create aron-data
docker run -d --name aron --restart unless-stopped -p 127.0.0.1:3001:3001 --mount source=aron-data,target=/app/data aron-ecommerce
```

Put the application behind your hosting provider's HTTPS reverse proxy. Set `ALLOWED_ORIGINS` to the actual live origin. Set `TRUST_PROXY=1` only when requests pass through exactly one trusted proxy. The image enables secure session cookies; local HTTP testing needs `COOKIE_SECURE=0`.

The container generates a new administrator account in its persistent volume on first boot. Existing development credentials and customer records are not copied into the image. Retrieve the initial credential file through the hosting console and change its password at `/admin`.

The production deployment targets the isolated `aron` Virtualmin account, with application files in `/home/aron/apps/aron`. On a successful `main` build, GitHub Actions deploys that exact tested commit over a command-restricted SSH key. The account password is not used by the workflow. Host identity is pinned in `PROD_KNOWN_HOSTS`; the four `PROD_*` values are stored as Actions secrets.

`deploy/deploy.sh` creates a separate release per commit, builds with a private Node.js 24 runtime, preserves the SQLite database and uploads in `shared/data`, backs up existing data before updates, checks application health, and restores the previous release if startup fails. A per-account cron entry checks the service every minute and starts it after a reboot. The application listens on loopback port 30289; Apache forwards the ARON virtual host to it. Other hosted stores are not modified.

`deploy/install-runtime.sh` installs Node.js v24.24.0 into the account's application directory and verifies the official archive checksum. It does not change the server's global Node.js installation.

The public hostname is `aron.ma`. Its DNS A record must point to `89.117.61.146`, and `www` should point to `aron.ma`. A publicly trusted certificate must be issued through Virtualmin after DNS reaches this server. Server deployment alone does not update DNS hosted at the domain's existing DNS provider.
