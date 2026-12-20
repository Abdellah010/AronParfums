# ARON ecommerce

An Arabic Darija storefront with a French landing-page option, a layout based on the Aursupps reference, ARON black and gold branding, and the original bottle colors. A React frontend connects to an Express API and a persistent SQLite database. Node.js 24 or newer is required.

## Run locally

```powershell
npm install
npm run dev
```

Store: http://localhost:5173/

Admin: append the private address saved in `data/admin-path.txt` to `http://localhost:5173`.

The API runs on port 3001. The initial administrator email and generated password are stored privately in `data/initial-admin.txt`. First sign-in requires a new password of at least 12 characters. Changing it deletes the setup credentials and revokes other sessions. Passwords are stored as salted hashes.

## Store and admin

- Add, edit, publish and delete products; upload images; set prices, stock, highlights and categories.
- Create categories and collections and assign products. Published items appear in the storefront, search and filters.
- Configure the store name, tagline, announcement, contact details, shipping fee, free-shipping threshold and order availability.
- Receive cash-on-delivery orders, confirm shipping charges, manage order status, save internal notes and export CSV.
- See actual order counts and delivered revenue in the dashboard.

The ARON pack starts at 149 DH and contains four 200 ml bottles: Citron, Mangue, Vanille and Polish Éclat 4 en 1 (800 ml total). The individual polish SKU remains unpublished until its separate price and availability are configured. Shipping starts unspecified and must be confirmed before an order can be confirmed for dispatch. Set a shipping fee of 0 for free delivery.

The homepage opens with seven distinct slideshow images. The first shows a clean car with all four products; the others cover Citron, Mangue, Vanille, Polish Éclat and two full-pack scenes. Navigation, pause/play, keyboard controls and reduced-motion preferences are supported. The seven optimized WebP assets are in `public/images/hero/`; price and descriptive copy are live HTML rather than baked into the images.

`server/catalog-updates.mjs` applies the requested four-bottle offer to existing databases once. It preserves stock, publication status, custom uploaded product images, administrator accounts and historical order snapshots. Later price edits in Admin remain authoritative across restarts.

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

- `src/ShopLanding.tsx`, `src/shop-design.css`: the new storefront layout, responsive hero, product stories, collections and footer.
- `src/Storefront.tsx`, `src/CatalogSection.tsx`, `src/ShopElements.tsx`: live product cards, category and collection filters, sorting, search, load-more, cart and checkout.
- `src/Admin.tsx`: authenticated administration.
- `server/`: API, database, sessions and catalog seed.
- `public/images/`: existing product artwork, displayed without recoloring.

The catalog displays four product columns on desktop and two on phones. Published products appear automatically; sorting, search, categories, collections and loading more work with a growing catalog. A single-product launch layout expands naturally as products are added. Collection cards use real member products and show the minimum price explicitly for collections with multiple products. Fragrance close-ups remain identified as contents of the pack, rather than separately priced products.

The customer storefront, product details, cart and checkout support French and Moroccan Arabic. First visits open in French; the visitor's selected language is remembered. Checkout asks only for full name, phone number and delivery address, followed by one buy button. The language preference and product quantities are saved locally; customer contact details are not. Administrators can edit French names, descriptions, badges, highlights and store announcements alongside the main Arabic content. Empty French fields fall back to the main content.

The seven-image homepage presents the four-bottle pack at 149 DH. Offer and translation migrations run once, preserving historical order prices, administrator accounts and subsequent catalog edits. Image references and generation prompts are documented in `docs/hero-artwork.md`.

The earlier Kolchizwine landing component is preserved in `src/ReferenceLanding.tsx`; the earlier French storefront is preserved in `previous-storefront.html` and `src/landing.*`.

## Deployment and continuous integration

GitHub Actions runs the production build, all API/browser tests, a production container build, and container runtime/persistence checks on pushes to `main` and on pull requests. CI installs Playwright Chromium; local browser tests use Chrome unless `PLAYWRIGHT_CHANNEL` is set.

`Dockerfile` builds a Node.js 24 production image and runs as the unprivileged `node` user. Mount a persistent volume at `/app/data` so catalog changes, orders, uploads and administrator accounts survive container replacement. Use one application replica with this SQLite database. The image excludes local data, initial credentials, source PDFs and environment files.

```powershell
docker build -t aron-ecommerce .
docker volume create aron-data
docker run -d --name aron --restart unless-stopped -p 127.0.0.1:3001:3001 --mount source=aron-data,target=/app/data aron-ecommerce
```

Put the application behind your hosting provider's HTTPS reverse proxy. Set `ALLOWED_ORIGINS` to the actual live origin. Set `TRUST_PROXY=1` only when requests pass through exactly one trusted proxy. The image enables secure session cookies; local HTTP testing needs `COOKIE_SECURE=0`.

The container generates a new administrator account and a private admin URL in its persistent volume on first boot. Existing development credentials and customer records are not copied into the image. Retrieve `initial-admin.txt` and `admin-path.txt` through the hosting console and change the initial password after signing in. The old `/admin` pages return 404 without redirecting, and the storefront has no admin link. The address is generated at runtime, persists across deployments, and is excluded from public HTML and compiled assets. Admin pages disable caching and indexing; session authentication, CSRF checks and login limits remain required. To set a different address, configure `ARON_ADMIN_PATH` on the server and restart; do not commit the actual private address to Git.

The production deployment targets the isolated `aron` Virtualmin account, with application files in `/home/aron/apps/aron`. On a successful `main` build, GitHub Actions deploys that exact tested commit over a command-restricted SSH key. The account password is not used by the workflow. Host identity is pinned in `PROD_KNOWN_HOSTS`; the four `PROD_*` values are stored as Actions secrets.

`deploy/deploy.sh` creates a separate release per commit, builds with a private Node.js 24 runtime, preserves the SQLite database and uploads in `shared/data`, backs up existing data before updates, checks application health, and restores the previous release if startup fails. A per-account cron entry checks the service every minute and starts it after a reboot. The application listens on loopback port 30289; Apache forwards the ARON virtual host to it. Other hosted stores are not modified.

Apache explicitly uses `DirectoryIndex index.html`; inheriting the Virtualmin PHP index order can return a homepage 404 while API health still passes. Deployment also fetches the actual Apache homepage and compares it with the new release's HTML. A mismatch restores the previous application and Apache rules. This edge check first uses normal CA validation, then the hosting account's known server certificate for the initial self-signed setup; public certificate trust is a separate launch requirement.

`deploy/install-runtime.sh` installs Node.js v24.24.0 into the account's application directory and verifies the official archive checksum. It does not change the server's global Node.js installation.

The public hostname is `aron.ma`. DNS points to `89.117.61.146`, and `www` points to `aron.ma`. HTTP redirects to HTTPS. Normal public certificate validation now succeeds for both hostnames with a Let's Encrypt certificate expiring on 19 March 2027; `www` redirects to the canonical hostname. The earlier self-signed certificate has been replaced. The `aron` hosting login does not have SSL-management permission, so certificate management and renewal remain the responsibility of an authorized Virtualmin administrator.

If the certificate needs to be reissued, an authorized server administrator can issue it and enable automatic renewal with:

```sh
virtualmin generate-letsencrypt-cert --domain aron.ma --host aron.ma --host www.aron.ma --renew --web --check-first
```

After issuance, verify `https://aron.ma/api/health` and `https://www.aron.ma` using normal certificate validation. Keep `COOKIE_SECURE=1`; do not work around a certificate error by disabling HTTPS or certificate checks.
