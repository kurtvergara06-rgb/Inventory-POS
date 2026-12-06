# Phase 6 handoff

Branch: `feature/project-foundation`. This phase fixes source-level integration and integrity gaps without changing the visual layout or enabling new business policies.

## Setup

```powershell
git pull --ff-only origin feature/project-foundation
php artisan migrate
php artisan optimize:clear
npm run build
```

The additive migration creates `workspace_commands`: actor/request-key identity, operation, canonical payload hash, minimal result identifiers and creation time. It stores neither raw request bodies nor historical workspace snapshots. Receipts are retained, with no destructive rollback or automatic cleanup. Existing business rows are preserved.

## Fixes

- Customer/supplier edits and movement revisions can replace their old per-record replay fields. The separate command ledger now preserves completed requests, so an older retry cannot recreate the original record or overwrite a later edit. Key reuse for another operation or different committed contents returns HTTP 409. Object-key order is canonical; line-array order remains meaningful.
- Ledger receipts, business writes and audit events commit atomically under the existing PostgreSQL posting lock. Failures roll everything back. Current role/permissions are checked again before replay; replay returns current scoped snapshots and the original owned sale identifier where needed, rather than an old data snapshot.
- All commerce/purchasing commands and keyed inventory writes participate. Legacy inventory callers without request keys retain their existing validation/state guards; only keyed requests receive ledger replay protection. Existing per-record guards remain for pre-migration requests. No historical command receipts are invented.
- Frontend attempts keep the same key and contents across uncertain network/server/session failures. Controlled validation failures permit a corrected request with a new key. Different actions or payloads are blocked while an earlier result remains uncertain; conflicts do not silently reset the key. Retry state is only in the mounted workspace: before reloading/navigating after uncertainty, inspect saved sales, refunds or documents and reconcile the result. This is not an offline queue or a durable active cart.
- Account assignment/suspension/rejection, role permissions and branch/register configuration share the posting lock, with fresh Administrator authorization. This orders access changes against in-flight writes. Removing Cashier POS permission is blocked while any shift is open, so a cashier can still close the drawer.
- Stock posting and sellable refunds require total batch remaining quantities to match the recorded balance. Checkout blocks missing required lot/expiration identity. Existing inconsistent stock is rejected for manual reconciliation; no quantities or costs are automatically repaired. Physical-count approval also checks product eligibility.
- Regular cashier workspaces expose returns tied to that cashier's original sales, return requests or refund actions, including after closure. The Returns workspace retains same-branch eligibility under the current open shift. Unrelated branch return history is excluded from regular cashier snapshots.
- Report business records and valuations are read within one repeatable-read, read-only PostgreSQL transaction. If invoked inside an existing transaction, that outer transaction controls isolation. Concurrent posting cannot mix two committed snapshots in the normal report request.
- Browser timestamps use ISO 8601. Expiration, purchase-order dates, receiving validation and manual-movement date limits follow the existing Asia/Manila report calendar, including the period when Manila and UTC have different dates. Saved regional preferences do not change this policy.

## Owner verification — not executed here

Use only the verified isolated `inventory_pos_testing` PostgreSQL database for tests. Never point test configuration at the application database.

```powershell
php artisan test --filter=CommerceWorkspaceTest
php artisan test --filter=InventoryWorkspaceTest
php artisan test --filter=PurchasingWorkspaceTest
php artisan test
npm run test:frontend
```

Added regression source covers replay after later customer/supplier/movement edits, canonical payload order, cross-action key conflict, close retry after a later shift opens, repeated keyed approval, current-permission replay denial, full rollback on excess batch stock, tracking identity, Manila date boundaries, cashier historical visibility and open-shift permission protection. Frontend source tests cover uncertain retries, corrected validation failures and key release only after confirmed outcomes. These are added tests, not passing runtime results.

Check two independent cashier sessions attempting to sell the last units: only sufficient-stock transactions should commit, with no duplicate payment, negative stock or unbalanced batch quantity. Replay a committed request while a later edit exists. Interrupt a response, retry unchanged and verify one audit/business effect. Retry a changed payload with that key and verify 409. Confirm shift closure, approved refunds, transfer receipt, counts and partial receiving across independent sessions.

Check permission revocation/assignment/configuration changes while a write is in flight, report totals during concurrent posting, dates near Manila midnight, and cashier history after closure. Verify existing desktop/mobile screens, focus mode, dialogs, toast errors, CSV/print and production asset loading.

No tests, migrations, production builds, browser or concurrency checks were run for this phase. Static source analysis does not replace them. Main and deployment remain outside this change. Keep real store operations on hold until runtime verification and private staging checks are complete. Tax/discount enforcement, statutory invoicing, gateways, printers and automated notifications/backups still require their separately agreed implementation.

## PostgreSQL timezone correction

The PostgreSQL connection explicitly sets its session timezone to UTC, matching the application's UTC clock. Laravel binds DateTime values without an offset, so inheriting a local database-server timezone can shift the stored instant before Manila date formatting occurs. The boundary regression also verifies the stored purchase-order timestamp's UTC instant, preventing a display-only workaround. No historical timestamps are rewritten.

After pulling this correction, run `php artisan optimize:clear` before rerunning `php artisan test --filter=PurchasingWorkspaceTest` on the isolated test database. Restart any long-lived PHP workers so they reconnect with the corrected configuration. No migration or asset rebuild is required for this correction. Historical records created under a different database timezone need separate review; their intended instants cannot safely be inferred automatically. Tests have not been rerun here.
