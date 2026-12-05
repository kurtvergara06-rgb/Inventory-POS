# Precision Commerce — Inventory & POS

A modular commercial inventory and point-of-sale application for retail and wholesale businesses, designed to grow from a small single-location shop to a multi-branch business.

## Start here

**Read [AGENTS.md](AGENTS.md) before contributing or starting a new AI coding session.** It contains the agreed engineering rules, product architecture, UI/UX standards, role definitions, development restrictions, and verification requirements.

For a new ChatGPT or coding-agent session, use:

> Read README.md and AGENTS.md in kurtvergara06-rgb/Inventory-POS on feature/project-foundation. Follow all project instructions, inspect the current code and branch history, act as a senior developer, and continue the approved UI/UX work. Challenge my suggestions when there is a better technical or design solution. Do not change main or introduce backend business data without my approval.

## Project status

Current phase: **UI/UX foundation and interactive demo workflows**. The application uses existing authentication. Business records, real RBAC, stock transactions, payments, reports and business data persistence are not complete. Sample values are fictional. Refer to the current source and commit history for the exact implementation.

- Dashboard: separate administration/governance dashboard, manager business analytics, inventory and cashier dashboard previews.
- Products / Inventory: tabbed management layouts, interactive sample catalog and stock preview.
- POS: cashier prototype with shared sidebar preserving the user's chosen state, standard header and optional distraction-free cashier mode, barcode-first transaction table, retail/wholesale pricing, optional customer selection, held transactions, payment confirmation and demo receipts.
- Navigation: six governance-focused Administrator top-level entries with expandable submenus instead of horizontal tabs; operational pages remain available through the relevant role previews; nested role-specific navigation for operational roles, hidden sidebar scrollbar.
- Header: Notifications, Quick Actions and Help & Shortcuts; appearance in account settings.
- Sales and purchasing: shared demo checkout, sales ledger, purchase requests/orders, receiving and stock events. Cashier opens/resumes a register shift and records cash movements and closing count; Manager reviews reconciliation under Sales > Cash Reconciliation. Returns & Refunds supports cashier requests, Manager approval/rejection, and simulated refund execution with stock and cash effects. Manager maintains optional customer profiles; POS selection is independent of retail/wholesale pricing. Same-branch cashiers may process approved returns regardless of original cashier. Customer history uses linked sales. New stock movements, transfer dispatch/receipt and approved physical counts post to the shared inventory ledger; warehouse summaries use connected balances. Historical illustrative movements are not replayed. Reports and operational dashboards now derive from connected demo records; profit and historical COGS remain unavailable until reliable historical costing exists.

Create/edit confirmation and top-right save notifications are being standardized during the final UI audit. Shared Sonner notifications use neutral light/dark cards, internal dismiss controls and a status-colored four-second progress accent.

## Stack

Laravel 13, PHP, PostgreSQL 17, Inertia 3, React 19, TypeScript, Tailwind CSS 4, shadcn/Radix, Lucide React, Recharts, Anime.js, TanStack Table, Vite Plus, Wayfinder, Pest. Inspect dependency manifests for exact installed versions.

## Demo product photos

The shared ProductPhoto component reads ten generated demo photos from public/images/demo-products/SKU-001.webp through SKU-010.webp. Install the supplied product-photo asset ZIP into the project root if the files are not present. Missing photos safely fall back to an icon. Photos are illustrative, not actual stock records.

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

Receiving uses pending-delivery and history tabs with row-level receiving, confirmation and committed-save notifications.

Shared authenticated layouts display page-shaped shimmer placeholders during genuine cross-page GET navigation (instant visits skip the skeleton). Sidebar/header and pending page state are retained; active POS is not replaced. Product images show placeholders until loading finishes. No artificial loading delay.

Skeleton shimmer uses a high-contrast moving highlight in both themes with a reduced-motion fallback.

Role dashboards include governance distribution and branch monitoring, manager operational queues and known-cost stock estimate, inventory alerts and deliveries, and cashier shift/payment summaries. Audit activity remains explicitly illustrative.

Inventory Officer overview includes warehouse-scoped KPIs, inventory health, seven-day posted movement chart and compact receiving and stock alerts.
