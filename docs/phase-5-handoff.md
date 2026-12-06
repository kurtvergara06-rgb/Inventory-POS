# Phase 5 handoff

Branch: `feature/project-foundation`. Scope follows reporting, audit and settings in the database blueprint. Existing visual layouts, modals, navigation and export actions are retained.

## Local setup

```powershell
git pull --ff-only origin feature/project-foundation
php artisan migrate
php artisan optimize:clear
npm run build
```

The additive migration adds a revision counter to the existing business-settings singleton. No browser preferences are imported. Existing unknown configuration keys are retained in storage while only allowlisted fields are exposed. No destructive rollback, reset or data import is included.

## Shared settings

Administrator settings use one JSON field schema shared by Laravel validation and the existing React forms. Saves retain drafts on failure, require confirmation, reject stale revisions and commit audit records atomically. Logo payloads must be valid PNG/JPEG/WebP images up to 512 KB and 4000 pixels per side; audit records contain hashes instead of the image content. Export contains saved configuration, not a database backup.

The Cash/Card/GCash/Maya switches are shared and enforced on the server at checkout, even for a stale client. At least one supported method must stay enabled. Disabling a method does not prevent refunds in the original method. Noncash verification remains manual; no payment gateway is connected.

Currency is restricted to PHP. QR labels are shared at POS. Regional formatting, prefixes, checkout/inventory policy flags, tax/discount preferences, receipt/printer settings, notifications and backup fields are persisted configuration only. They do not alter existing stock safeguards, FIFO, whole-unit quantities, mandatory shifts or tax/discount calculations. The page disclosure and field help state these limits. No new statutory invoicing policy is introduced.

## Reporting

Report queries and data are scoped to active assigned branches (Administrator reports cover active branches), and cost data follows effective report permissions. Original sale acquisition snapshots determine COGS; later catalog prices do not rewrite history. Costs for completed sellable refunds reverse those original allocations on the refund completion date, including a refund for a sale outside the selected period. Non-sellable returns do not restore stock and do not reverse COGS. Expenses are excluded from gross profit.

PostgreSQL sums exact four-decimal acquisition values. Cost amounts travel as integer strings and are aggregated with BigInt before report-total rounding to centavos. Detail exports retain four cost decimals; their rounded display values can differ from totals calculated from full precision. Margin is unavailable for zero/negative net revenue. Missing/incomplete allocations or unsafe monetary totals remain unavailable rather than becoming zero cost. Existing legacy tax/discount history requires reconciliation before operational returns; tax-bearing legacy records leave profit unavailable until reconciled, and statutory tax accounting remains outside this phase.

Inventory value sums remaining batch quantities multiplied by their acquisition costs, not current selling prices or a fabricated product cost. Unknown batch costs are excluded from known value and counted explicitly; a balance/batch quantity mismatch makes that row valuation unavailable. Historical costing is not retroactively fabricated.

## Owner verification (not run here)

Use only the isolated `inventory_pos_testing` PostgreSQL database for PHP tests. Confirm the test configuration never targets the application database, then run:

```powershell
php artisan test --filter=PhaseFiveWorkspaceTest
php artisan test
npm run test:frontend
```

Added regression source covers settings persistence/audit, unauthorized writes, stale revision conflict, unexpected keys and unsafe logo rejection, at least one tender, stale-client disabled tender enforcement, historical cost snapshots, remaining batch value, missing cost, sellable/non-sellable refund costing, branch/permission scope, fractional refund rounding and period/branch filters.

Check two Administrator sessions editing the same configuration, then confirm a stale save retains its draft and fails without overwriting. Verify all five settings pages retain their layout, save across devices, export current saved values and show clear validation errors. Change a payment switch, refresh another cashier session and try a stale checkout request. Compare Profit Reports and CSV/print totals for known-cost, unknown-cost and partially refunded sales, including refunds in a later reporting month. Confirm Inventory Officer cannot read sales cost events and a Manager cannot read unassigned branch costs.

No test suites, migrations, production builds, browser checks or deployment were executed for this phase. Static formatting/type analysis is separate from runtime verification. Keep real store use on hold until the owner verifies the connected workflows and staging configuration.
