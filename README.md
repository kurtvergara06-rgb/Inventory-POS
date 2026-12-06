# Precision Commerce — Inventory & POS

A modular commercial inventory and point-of-sale application for retail and wholesale businesses, designed to grow from a small single-location shop to a multi-branch business.

## Start here

**Read [AGENTS.md](AGENTS.md) before contributing or starting a new AI coding session.** It contains the agreed engineering rules, product architecture, UI/UX standards, role definitions, development restrictions, and verification requirements.

For a new ChatGPT or coding-agent session, use:

> Read README.md and AGENTS.md in kurtvergara06-rgb/Inventory-POS on feature/project-foundation. Follow all project instructions, inspect the current code and branch history, act as a senior developer, and continue the approved UI/UX work. Challenge my suggestions when there is a better technical or design solution. Do not change main or introduce backend business data without my approval.

## Project status

The original role dashboards and specialized business workflows are active. Authentication, account governance, configurable role permissions, branch and register configuration, the Users directory, Administrator dashboard summaries, and audit logs use PostgreSQL. Products, warehouses, inventory movements, transfers, stock counts, and batch monitoring now have PostgreSQL connections (Phase 2 runtime verification pending). Purchasing and receiving now have PostgreSQL connections (Phase 3 runtime verification pending). POS shifts, sales, returns, customers and held orders now have PostgreSQL connections (Phase 4 runtime verification pending). Business settings now persist to PostgreSQL, with supported payment-method switches enforced at checkout (Phase 5 runtime verification pending). Existing PostgreSQL rows and the older browser demo storage are preserved. Operational screens use server records; active POS carts remain temporary.

## Stack

Laravel 13, PHP, PostgreSQL 17, Inertia 3, React 19, TypeScript, Tailwind CSS 4, shadcn/Radix, Lucide React, Recharts, Anime.js, TanStack Table, Vite Plus, Wayfinder, Pest. Inspect dependency manifests for exact installed versions.

## Local development

- Windows with Laravel Herd.
- Project path: `C:\Users\oclo\Herd\inventory-pos`
- Local URL: http://inventory-pos.test
- Native PostgreSQL service on localhost:5432; no local Docker requirement.
- Configure local environment privately. Never commit credentials or replace an existing .env file.

Pull approved feature updates:

```powershell
git pull --ff-only origin feature/project-foundation
npm run build
```

Additional checks:

```powershell
npm run types:check
npm run check
```

Run PHP tests only against a verified isolated test database. Use php artisan optimize:clear if route or configuration caching needs refreshing. Never use migrate:fresh or destructive resets.

## Development branch

`feature/project-foundation` — ongoing UI/UX development.

`main` — do not modify, merge or deploy without explicit approval.

See [AGENTS.md](AGENTS.md) for detailed rules and design standards.

Shared authenticated layouts display page-shaped shimmer placeholders during genuine cross-page GET navigation (instant visits skip the skeleton). Sidebar/header and pending page state are retained; active POS is not replaced. Product images show placeholders until loading finishes. No artificial loading delay.

Skeleton shimmer uses a high-contrast moving highlight in both themes with a reduced-motion fallback.

Role dashboards include governance distribution and branch monitoring, manager operational queues and known-cost stock estimate, inventory alerts and deliveries, and cashier shift/payment summaries. Audit activity derives from persisted server events.

Inventory Officer overview includes warehouse-scoped KPIs, inventory health, seven-day posted movement chart and compact receiving and stock alerts.

## Phase 1 — access and governance

The existing UI is retained. Governance writes are validated on the server and audited in the same transaction. Managers can read recorded register sessions only at their active assigned branches; Phase 4 adds cashier shift operations and Manager reconciliation review. Audit views show the latest 250 events; session views show the latest 200 scoped sessions.

Before running tests, configure a private `.env.testing` with `APP_ENV=testing`, `DB_CONNECTION=pgsql`, `DB_DATABASE=inventory_pos_testing`, an empty `DB_URL`, and credentials for a separate PostgreSQL test database. The test bootstrap rejects other database names and connections. Never point tests at the application database.

```powershell
npm run build
npm run types:check
npm run check
npm run test:frontend
composer lint:check
composer types:check
php artisan test
```

Phase 1 does not make operational transactions durable across counters. Keep the application out of real store operations until those workflows are implemented. Hosting, mail delivery, and private staging configuration must be verified separately.

## Phase 2 — products and inventory

Catalog attributes, products/barcodes/images, Manager pricing/history, scoped warehouse management, movement approvals, dispatch/receipt, physical counts and batch monitoring now use PostgreSQL. Inventory dashboard quantities and inventory reports use these same balances. See [Phase 2 handoff](docs/phase-2-handoff.md) for setup, workflow rules and verification steps.

No browser records are imported. Runtime tests, migrations, production build and browser verification for Phase 2 are left to the owner.

## Phase 3 — purchasing and receiving

Supplier maintenance, purchase requests/reviews, authorized purchase orders and inspected partial deliveries use PostgreSQL. Accepted receipt quantities post through the shared inventory service with lot/expiry, PO acquisition cost and receipt-line provenance. Rejected quantities do not increase stock and remain outstanding. Existing layouts are retained; no browser purchasing data is imported.

Apply the additive migration with `php artisan migrate`, clear cached routes with `php artisan optimize:clear`, then rebuild assets with `npm run build`. Run `php artisan test --filter=PurchasingWorkspaceTest` only against the configured isolated PostgreSQL test database. Test execution, migrations, production build and browser verification for this phase are left to the owner.

## Phase 4 — POS, sales and returns

Register shifts, drawer movements, closing/reconciliation, customers, held orders, checkout and approved refunds use PostgreSQL while retaining the existing screens. Sales deduct shared selling-warehouse stock atomically and preserve batch acquisition-cost allocations. Returns require Manager approval and the original payment method; sellable quantities restore only original eligible batches. Noncash references are manually verified records, with no gateway integration. Phase 5 adds settings persistence and historical cost reporting. Tax/discount policy enforcement and payment-provider integration remain deferred.

See [Phase 4 handoff](docs/phase-4-handoff.md) for setup and owner verification. No browser transactions are imported. Migrations, tests, production build and browser verification have not been run for this phase. Keep the application out of real store operations pending verification.

## Phase 5 — reporting and shared configuration

The existing settings screens save validated PostgreSQL configuration with Administrator-only writes, revision-conflict protection and atomic audit records. Checkout reads and enforces the shared Cash/Card/GCash/Maya availability; QR labels are shared. Other policy and display fields are saved preferences and do not change operational rules. PHP remains the transaction currency.

Profit reporting uses original sale batch-cost snapshots and approved completed refund allocations. Sellable returns reverse original COGS; non-sellable returns reduce revenue while retaining cost. Unknown or incomplete cost allocations leave profit unavailable. Inventory value uses remaining batch acquisition costs and explicitly identifies missing cost. Existing filters, CSV and print layouts are retained.

See [Phase 5 handoff](docs/phase-5-handoff.md). Runtime tests, migration, production build and browser verification are left to the owner; keep real store operations on hold pending verification.

## Phase 6 — integration and integrity hardening

Operational request receipts now persist separately from editable records, preventing an old retry from recreating an earlier customer, supplier or movement revision. Keys are bound to actor, endpoint and canonical payload; retries recheck current access and return current scoped data. Client retry handling retains ambiguous attempts and releases keys after confirmed validation failures.

Stock posting and sellable refunds reject inconsistent batch/balance quantities; checkout also rejects missing tracked batch identity. Governance writes share the posting lock, and POS permission cannot be removed while shifts are open. Cashier sale/refund history works after shift closure without exposing unrelated branch returns outside the Returns workspace. Reports read one consistent PostgreSQL snapshot, with ISO timestamps and Manila business-date checks.

See [Phase 6 handoff](docs/phase-6-handoff.md). The migration and all runtime, build, browser and concurrency checks remain for the owner. Phase 6 implementation does not establish production readiness.

Record action groups use one shared presentation rule across workspaces: one action displays icon and text; multiple actions display icons with descriptive tooltips and accessible names. This includes the live Users directory and POS row actions. Permissions, callbacks and confirmations are unchanged.

Roles & Permissions now groups access by workspace with role icons, search, enabled counts and confirmation before discarding a role draft. Existing access boundaries remain unchanged. Sign-out from the account menu or verification page requires confirmation. Gross margin displays its calculated percentage when supported by positive net sales and complete recorded costs; empty or undefined cases show a dash with a specific explanation.

## Render staging

The Docker image and `render.yaml` Blueprint configure `main` for free staging on Render with temporary PostgreSQL and ephemeral uploads. See [the setup and release guide](docs/deployment/render.md) for private mail configuration, first Administrator bootstrap, storage and owner verification. Both compute plans are free; no paid disk is configured. Free PostgreSQL expires after 30 days and uploaded files are lost on restart or redeploy. Real store operations remain pending verification.

GitHub Actions runs CI for main, feature/project-foundation and pull requests. Render staging deploys main automatically after CI checks pass; Blueprint infrastructure sync remains manual.

### Everyday deployment

Push or merge reviewed changes into `main`. GitHub Actions checks that commit, then Render automatically builds and deploys it after the checks pass. Watch GitHub's Actions tab for validation and Render's Deploys page for rollout status. A failed check stops automatic rollout; fix the error and push again. A manual deploy is unnecessary for normal code updates.

Use `feature/project-foundation` for development. Pushing only to that branch runs CI but does not deploy the main-linked staging service. Keep database and infrastructure changes reviewed separately through the Blueprint, and keep normal application authentication enabled.

The extra browser Basic-auth prompt is disabled by owner request. The public staging URL opens the normal application login; account authentication, verification, roles and branch permissions stay enforced.
