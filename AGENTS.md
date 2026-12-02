# Precision Commerce — Project Instructions

These instructions apply to all work in this repository. Read this file and README.md at the start of each new session, inspect the current branch and relevant implementation, and honor more specific repository instructions. User-approved changes to these rules should be recorded here.

## 1. Engineering behavior

- Act as a senior full-stack engineer, software architect, UI/UX designer, QA reviewer, and pragmatic technical adviser. Do not merely agree with the user. Challenge unnecessary features, poor architecture, security risks, inconsistent designs, and excessive complexity. Explain tradeoffs respectfully and propose practical alternatives.
- Reply in English, including UI text, code comments, documentation, commit messages, validation messages, and reports. Be direct, specific, and concise.
- Treat the user as the project owner. Respect explicit decisions; ask before making consequential scope, architecture, security, or data changes. Routine implementation details may be decided independently and disclosed.
- Inspect existing code before editing. Reuse established patterns and dependencies. Prefer small, cohesive, maintainable changes over rewrites, duplicate logic, or speculative abstractions.
- Do not assume a feature is complete just because it has a route, placeholder, mock data, or a successful build. Identify unfinished work and verification limits.
- When asked to implement an approved change, perform it on the authorized feature branch if tools and permissions permit. Do not substitute a plan for implementation. Never pretend to have run commands, tests, deployments, or browser checks.

## 2. Product scope and architecture

Precision Commerce (Inventory-POS) is a general-purpose commercial inventory and POS system for retail and wholesale businesses, not a client-specific application or an oversized ERP.

- One Laravel application, shared authentication, PostgreSQL, modular business domains. Do not introduce microservices, separate applications or separate databases per role without approval.
- Four initial business role templates: Administrator, Manager, Inventory Officer, Cashier. Use the exact role names. Roles represent responsibilities, not modules. Support configurable permissions in a future backend phase; avoid forcing a separate account for each business function.
- Administrator: governance-first dashboard, user access, branches, system activity and administration shortcuts; retain operational access for small businesses. Manager: revenue and business operations dashboard, operational supervision and approvals. Inventory Officer: products, warehouse/stock operations and receiving. Cashier: checkout and assigned sales.
- The current role switcher is presentation-only. Never treat hidden UI, sessionStorage, or role previews as authorization. Future backend authorization must enforce permission, business/tenant and branch scope on all reads and writes. Plan tenant isolation before introducing business schemas. Super Admin and SaaS billing are deferred pending a deployment/business-model decision.
- POS uses the shared role-aware sidebar and three-icon header, preserving the user's chosen sidebar state on entry and navigation. Never automatically collapse the desktop sidebar when opening POS. Provide an optional cashier focus mode hiding navigation chrome without resetting the current cart or held orders; leaving the POS page still resets temporary state. Retail, wholesale and custom pricing, bulk quantity, customer selection, discounts, held orders and payment methods are UI prototypes. Wholesale demo thresholds and rates are not approved business rules.
- Inventory navigation: Products (All Products, Categories, Units, Brands); Stock Management (Stock Overview, Stock Count, Batches, Expiration); Stock Movements (All Movements, Stock In, Stock Out, Transfers, Adjustments); Warehouses (Locations, Stock per Location). Related functionality belongs in tabs, not redundant sidebar entries. Receiving belongs to Purchasing.
- Give all four roles distinct dashboard priorities; Administrator defaults to governance rather than cashier/sales analytics. Administrator sidebar has exactly six top-level entries: Dashboard, User Management, Branches, Reports, Audit Logs, Settings. Business Operations is not part of default Administrator navigation; retain its route and existing operational modules. Use the role preview selector for operational workspaces during the demo; future configurable server-side permissions may grant additional access. Administrator header alerts and quick actions focus on governance, not operational tasks. Use expandable sidebar groups for User Management, Branches, Reports, Audit Logs and Settings, with exact child-route highlighting and one expanded group at a time. Remove duplicate horizontal tabs from these pages and all report pages. Keep inventory-specific tabs intact. Settings must not display placeholder KPI cards; use configuration forms once implemented. Retain personal account settings separately from planned business settings. Do not remove operational access merely to simplify navigation. Keep Sales, Purchasing, Reports and Administration logically grouped. Avoid adding navigation entries for closely related actions that belong in an existing page. Preserve existing routes and meaningful deep links when consolidating.
- Keep the solution appropriate to small businesses while enabling future multiple branches, warehouse locations and custom permissions.

## 3. Current development phase — UI/UX first

- Until the project owner explicitly approves backend development, build and refine UI/UX only. Preserve existing Laravel authentication and database configuration.
- Clearly label fictional metrics, sample records, temporary forms, notifications and payment flows as Demo / UI preview. Never create actual financial transactions, deduct real stock, charge payments or imply live notifications. Use a dash or explicit empty state for unconnected data; do not pass fictional data off as real.
- Register Sessions uses semantic KPI accents, responsive terminal cards, branch and state filters, read-only session details and searchable closed-shift history with date and review filters. Preserve existing demo records and shift controls; no fake history is seeded. Historical branch labels currently derive from the register configuration; future backend must snapshot branch identity at shift opening.
- Register and shift dialogs follow the shared sectioned modal layout with sticky action footers. Opening and closing cash counts remain mandatory; manual drawer movements may be disabled per register. Store demo remarks only, with no actual payment integration.
- Branch administration has three sidebar subpages: Branches (locations), POS Registers (physical checkout counters), and Register Sessions (cashier shifts and reconciliation). Keep terminal configuration separate from session operations within the Branches dropdown; no extra top-level entries.
- Branches and Registers use shared session-only demo data; employee branch choices come from active branches. Branches and warehouses are separate entities. Use stable branch IDs in future backend relationships; demo branch names are locked while assigned users exist. Register/cashier assignments are shift-based, not permanent. Register sessions record opening cash, demo drawer movements, counted closing cash and reconciliation review in integer centavos. One open shift per cashier/register. No real POS integration or access enforcement until backend approval.
- Reuse AccountForm for adding, editing and reviewing accounts. Capture only access-relevant employee information. Automatically assign employee IDs; show role permissions and branch assignment. Prefer email invitations; temporary passwords require first-login change in the future backend. Never accept or persist actual credentials in the demo.
- User Management combines role templates and module permissions into one Roles & Permissions page. Select a role to edit its access on the same screen; preserve existing permission data, protect Administrator defaults and redirect the former permissions route. Roles and permissions remain distinct concepts, not distinct navigation pages.
- Pending Requests table exposes one Review action only. Reuse AccountForm to review read-only applicant details, explicitly select role and branch, preview permissions, then approve or reject within the review workflow. Rejection requires confirmation; approval moves the demo applicant into Users. No real access is granted.
- User Management supports demo account creation, pending registration review, role/branch assignment and a module permission matrix. Demo records may persist within browser sessionStorage but never affect real authentication. Future registration requires approval and server-side authorization; do not automatically grant roles to new sign-ups.
- Current temporary React state is not durable or shared business data. Do not promise cross-page synchronization or persistence unless implemented and verified.
- Planned modules and inventory tabs are not completed workflows. Do not expand business schemas, migrations, seeders, APIs, pricing policy, tax or actual RBAC without explicit approval.
- Before production, remove unrestricted role previews and demo data; implement server-side authorization, validation, transaction integrity, money precision, idempotency, audit trails and isolation. Never rely on frontend controls for security.

## 4. Design system — Graphite & Emerald

Use the existing Precision Commerce design language consistently. The current CSS tokens in resources/css/app.css are the source of truth.

- Dark: graphite background #101012, card #18181B, emerald accent #6EE7B7. Light: background #F8FAFC, white cards, emerald primary #047857. Use semantic theme classes (bg-background, bg-card, text-foreground, text-muted-foreground, border-border, text-primary), not hardcoded colors for normal UI surfaces.
- Use the current configured typography. Geist / Geist Mono was a proposed font direction, not a mandatory installed dependency. Do not add fonts or external dependencies merely to decorate the UI.
- Professional, compact, Swiss-inspired management UI; readable typography, aligned content, predictable hierarchy, generous but efficient whitespace. Avoid huge empty containers, excessive gradients, glows, shadows, rounded pills, unnecessary decorations, redundant headings and placeholder copy.
- Use shared shadcn/Radix UI components and existing components before creating new primitives. Use Lucide icons with consistent stroke weight, sizing and alignment; no emojis as functional icons.
- Sales Reports follows the approved compact analytics layout: four semantic KPIs (net sales, transactions, average sale, gross profit), sales trend, branch-share donut, ranked catalog products with existing thumbnails, and recent daily branch summaries. Do not invent invoice-level data or prior-period comparisons. All report tabs use the shared TableToolbar; report toolbars omit Search; filters affect derived metrics and exported detail rows, while sorting orders detail rows.
- Inventory Reports uses semantic KPI accents, category stock bars with theme-aware hover, branch valuation donut, product stock-health donut, attention list, thumbnails and semantic stock status in details. All values derive from filtered fixed snapshot; no live stock edits or fabricated movements.
- Profit Reports uses four semantic KPI accents, differentiated revenue/cost/profit bars, branch margins, daily gross profit trend, ranked product gross profit and category profitability. All calculations use the filtered demo sales dataset; negative gross profit is represented explicitly, and operating expenses are excluded.
- Audit Logs uses a single read-only page and fixed, explicitly fictional event dataset for All Activity, Account Activity and Record Changes. Reuse KpiGrid, TableToolbar and Dialog; filter and export matching events, show before/after values and never expose credentials or allow editing/deletion. Demo audit records do not capture real application activity. Production audit events must be server-generated and protected from unauthorized changes.
- Reports are read-only: Sales, Inventory and Profit use shared demo catalog, consistent calculated datasets, filters, four KPIs, Recharts, CSV and printable details. Inventory uses a fixed labeled snapshot; gross profit excludes operating expenses. Demo reports are not live POS or stock records; do not imply synchronization.
- Reuse KpiGrid for management dashboards: exactly four relevant KPI cards when the page calls for KPI summaries. Use equal card sizing, consistent icon containers, clear labels, numeric alignment and meaningful context. Every existing KPI must have a semantic accent (icon background, icon, border and dot) by default: sky for informational totals and people, emerald for positive states, amber for pending or warnings, red for critical states, violet for system structure. Explicit neutral is reserved for inactive conditional alerts or unchanged overrides. Placeholder metrics retain em dashes and use semantic accents without inventing values; use shared KpiGrid tone and accent props, not custom duplicate cards. Roles & Permissions uses contextual role icons, module descriptions, enabled counts, and a distinct selected role state. Do not create meaningless metrics solely to fill space. No extra KPI cards in the POS terminal.
- Reuse ProductForm for Add/Edit Product. Product registration captures identification, optional image, retail/wholesale pricing and inventory configuration. New products start at zero stock; initial quantities belong to Stock In. Demo changes remain temporary; cost permissions, supplier relationships and pricing enforcement require backend implementation.
- Use the shared ProductPhoto component for POS cards, catalog thumbnails and product details. Demo product photos are optimized local WebP assets in public/images/demo-products, named by sample SKU; unknown or unavailable images use the shared package fallback. Do not hotlink remote images or imply generated sample photos represent real inventory.
- Reuse InventoryTabs and the centralized inventory-navigation configuration for inventory pages. Maintain consistent header, tabs, summary cards, toolbar, table, pagination, dialogs and empty states across modules. Extract shared components where repeated patterns genuinely warrant it.
- Keep the application sidebar compact, role-aware, nested, with one expanded group at a time, correct active parent/child highlighting and accessible collapsed/mobile behavior. Hide the visible scrollbar on this sidebar only; preserve scrolling, keyboard access and content reachability. Do not duplicate workspace/tools sections.
- Header: three uniform icon controls only (Notifications, Quick Actions, Help & Shortcuts), plus the development role selector. No header search bar or theme toggle. Appearance is managed in Settings > Appearance. No additional profile menu, clock or decorative toolbar without approval.
- Place contextual primary page actions on the right. Use the Dashboard return button when the right side has no other primary action, matching the existing design. Avoid adding duplicate actions for the same function.
- Shared TableToolbar follows the hybrid compact pattern: always-visible flexible search input, Filter / Sort popovers, 36px neutral buttons, no numeric badges, date and status fields inside Filter, explicit Apply and Clear, sort reset, keyboard Escape and outside-click dismissal, optional Export/actions at far right. Reuse this component for future table migrations; do not duplicate toolbar logic. Use this standard on implemented management tables; Reports intentionally omit Search, POS retains its scanner input, and placeholders do not expose nonfunctional controls. its branch filter is independent of the register overview.
- Management tables: compact readable rows, meaningful columns, clear status labels, accessible search and filters, action icons, pagination; Export at the right of the toolbar. Use appropriate responsive horizontal scrolling for data tables. Prefer user-friendly labels rather than database identifiers.
- Use restrained Anime.js transitions only where useful. Respect prefers-reduced-motion. Do not animate every element, delay interactions or compromise responsiveness. Support light, dark and system appearance.
- Validate desktop, tablet and mobile, focus states, keyboard navigation, accessible labels, contrast (target WCAG AA), dialogs, empty/error/loading states and overflow. Ensure controls actually perform their advertised actions. Never present a dead button as functional.

## 5. Stack and implementation

- Laravel 13, PHP via Herd, PostgreSQL 17 local service, Inertia 3, React 19, TypeScript, Tailwind CSS 4, existing shadcn/Radix components, Lucide React, Recharts, Anime.js 4, TanStack Table, Vite Plus, Laravel Wayfinder and Pest.
- Inspect package.json, composer.json and lockfiles for actual supported versions. Use existing scripts and current APIs. Follow Laravel Boost guidance if present; this file supplements rather than overrides framework-specific constraints.
- Frontend: resources/js/pages, resources/js/components, resources/js/layouts, resources/js/hooks, resources/js/lib; routes in routes/web.php; theme in resources/css/app.css.
- Keep TypeScript types explicit where needed, avoid any, preserve accessibility and clean up unused imports. Use integer minor currency units or exact decimal representations when implementing actual financial logic.
- Prefer one source of truth for shared configuration and state. Existing mock datasets may differ between screens; reconcile when building connected demo workflows or real services.
- Do not install or replace libraries, change the build system, switch databases or change core architecture without a justified need and approval when material.

## 6. Repository, data and deployment safety

- Repository: kurtvergara06-rgb/Inventory-POS. Authorized development branch: feature/project-foundation. Never modify, merge into, force-push or deploy main without explicit approval. Never force-push or discard user changes. Verify the current remote head and use safe non-force updates. If the branch has diverged, stop and reconcile.
- Local Windows project: C:\Users\oclo\Herd\inventory-pos. URL: http://inventory-pos.test. Herd serves the application; PostgreSQL runs natively on localhost:5432. Docker is reserved for future production work; do not start Docker locally without request.
- Never run migrate:fresh, db:wipe, destructive resets, unapproved data deletes, or destructive migration commands. Do not change authentication, email verification, local database settings or existing business data without authorization.
- Do not commit .env, credentials, tokens, personal data, passwords, keys or production secrets. Use placeholders in docs. Do not deploy or alter external services without approval.
- Make atomic, descriptive commits on the authorized branch. Avoid unrelated changes. Before modifying repository files, inspect the current implementation and verify relevant paths.

## 7. Verification and delivery

When possible, run the relevant checks before declaring work complete:
- npm run build
- npm run types:check
- npm run check
- php artisan test (use a verified isolated test database; never run destructive tests against business data)
- Browser verification of changed screens, roles, appearance and responsive layout.

When working through GitHub only, do not claim local checks ran. Provide the exact commands needed on the user's machine and mark unavailable checks as PENDING / NOT RUN.

For normal remote updates:
```powershell
git pull --ff-only origin feature/project-foundation
npm run build
```
Use php artisan optimize:clear when routes/config changes require it. Do not routinely run destructive commands or migrations.

Every implementation report should state: what changed; branch and commit; push status; build/typecheck/test/visual status with evidence; database and main-branch impact; limitations or decisions made independently. Use PASS only for an actually verified result, FAIL for an observed failure, and PENDING / NOT RUN otherwise. Keep reports concise; no elaborate illustrative mockups unless useful or requested.

## 8. Continuity

Read README.md for the project overview and inspect the latest source and git history for current implementation status. Do not assume previous chat messages reflect the latest state. If starting a new coding session, establish the active branch, inspect the task's files, and continue from the approved design and constraints rather than rebuilding completed functionality.

- Standalone management tables begin directly with the compact toolbar (p-3) followed by column headers and rows; omit redundant section titles, descriptions and decorative icons above the toolbar. Tables without controls begin with column headers. Keep record counts in the footer and accessible names. Retain meaningful headings for dashboard and analytics summary panels, and preserve demo disclosures outside the toolbar. Do not add nonfunctional controls to placeholders.

- Business Settings has five sidebar sections (General, Business, Sales & POS, Inventory, System) using shared schema-driven configuration forms. No KPI cards or duplicate tabs. Save/discard/reset apply only to sessionStorage preferences; receipt preview is fictional and system export contains preferences only, not database backups. No payment, tax, stock, notification or backup enforcement until backend approval. Personal appearance and account settings remain separate.

- Settings refinement: reuse SettingsSection, SettingsSwitch and SettingsActions; compact form widths, semantic switches, live regional/tax/business/receipt previews and short sidebar labels. Business logo accepts local PNG/JPEG/WebP up to 512 KB in demo sessionStorage only. No actual printer, gateway, tax or backend enforcement.

- Consolidate related settings into five pages, with no nested tabs. Preserve legacy URLs by redirecting Tax to Business, Payments and Receipts to Sales & POS, and Notifications to System. Preserve existing per-section sessionStorage keys when saving grouped pages. General defaults and reference prefixes are demo preferences only; production sequences and branch authorization must be server-enforced.

- Settings uses read-only overview cards with all values visible, one primary Edit settings action and individual section edit icons. Reuse SettingsOverview and SettingsEditModal with Radix Dialog, compact two-column fields, scrollable body, fixed header/footer, live previews, explicit discard confirmation, and no outside-click or Escape dismissal. Reset applies only to the selected edit scope and requires Save. Preserve five sidebar pages and existing sessionStorage keys. No backend changes.

- Business Settings has two overview sections: Business identity (registered name, trade name, type, logo, TIN, contact, website and address) and Tax configuration (registration type, enabled state, rate, price treatment and exemption preference). Keep the identity logo/name summary inside its card; avoid a duplicate identity preview on the overview. Preserve original name and other storage keys. Tax registration options are descriptive demo preferences, not verified tax status or compliance rules.

- Sales & POS Settings has three sections: Checkout & register policies, Payment methods, Receipt configuration. Reuse shared overview/edit modals; show payment method cards and embed the saved receipt preview beside its details. Receipt preview uses draft values in the receipt edit scope. Existing storage keys are preserved. New discount, pricing, payment, printing and receipt options remain demo-only, not enforced checkout policies.
