# Phase 2 handoff

Branch: `feature/project-foundation`. Existing layouts, tables, forms, filters and dialogs are retained. Lot and expiration inputs are added to Stock In lines for tracked products. Inventory workspaces no longer write browser storage.

## Apply locally

```powershell
git pull --ff-only origin feature/project-foundation
php artisan migrate
php artisan storage:link
php artisan optimize:clear
npm run build
```

The migration adds inventory tracking/configuration fields and workflow metadata to existing tables. It does not import browser data, seed products, replay transactions, or change existing stock quantities. Uploaded product images use the public filesystem; the storage link is needed to display them. Configure persistent public storage separately for hosting.

## Implemented rules

- Inventory Officers maintain categories, units, brands, product identity and warehouses. Managers maintain selling prices and their required reason/history. Existing SKUs are locked. Additional barcode aliases are retained when editing the primary barcode. Referenced catalog attributes cannot be removed.
- New products have zero stock and no configured selling price. They do not create opening stock. Acquisition costs are not invented from selling prices.
- Warehouse access is checked against active assigned branches. Warehouse names with movements and branch identity are protected. Positive stock, enabled registers, in-transit transfers and pending counts prevent deactivation.
- Stock In, stock adjustments and exception withdrawals require Manager review. Internal-use withdrawals post immediately. Returned movements may be revised while retaining review history.
- Posting uses a shared transaction lock, locked actor/configuration records, exact whole-unit quantities, nonnegative balances, FIFO batch allocations and an audit entry in the same transaction. A failed line rolls back the entire operation. Movement/count creation uses request keys and payload hashes; execution transitions prevent repeated approval or receipt.
- Transfers deduct the source at dispatch and credit the destination once all quantities are acknowledged with a receipt reference. Both locations must be within the acting user's assigned scope. Destination batches retain the original lot, expiry, cost, receipt age and source-batch identity. Partial receipts are not supported.
- Counts preserve expected quantities and per-product posting versions. Approval fails after an intervening stock movement, including changes that restore the same final quantity. Zero is explicit; blank lines are ignored. Only one pending count per warehouse is allowed.
- Tracked inbound quantities need lot/expiry details. Positive count/adjustment corrections for tracked products must instead use Stock In with batch details. Existing unidentified batches must be reconciled before enabling tracking. Tracking cannot be changed while transfers are in transit.
- No movement edit/delete or reversal of posted quantities is exposed. Corrections require a new documented movement. Existing SQL balances without matching batch quantities fail closed rather than fabricating batch history.
- Inventory reports show quantities; valuation/COGS stay unavailable without a defined acquisition-cost history. Sales, purchasing/receiving, POS checkout, customer writes and refunds still use their existing separate browser workflows.

## Owner verification

No test suite or migration was run for this change. Configure the existing isolated PostgreSQL test database before executing regression tests. Never use the application database for tests.

```powershell
npm run types:check
npm run check
composer lint:check
composer types:check
php artisan test --filter=InventoryWorkspaceTest
php artisan test
```

Regression source covers approval posting, retries, transfer rollback/receipt, count staleness, branch/permission enforcement, zero-stock registration, protected attributes, tracked batches, pricing and warehouse deactivation. These tests are supplied for execution by the owner; their results are pending.

Use two browser sessions for the following checks:

1. Create catalog attributes and a product as Inventory Officer. Confirm no stock or selling price is created. Verify inline attribute creation preserves the product draft.
2. Assign the Manager and Inventory Officer to the intended branches. Create warehouses, and confirm another branch's warehouses are inaccessible.
3. Submit a tracked Stock In with lot/expiry. Confirm pending quantities do not affect stock; approve as Manager and refresh the second browser to see the committed balance.
4. Withdraw stock, try an excessive withdrawal, and retry saving. Confirm no negative stock or duplicate posting.
5. Dispatch a transfer, confirm source deduction, then receive it with acknowledgment/reference. Confirm destination quantity and original batch details. Repeat receipt to confirm rejection.
6. Submit a physical count, post a movement from the second session, then attempt approval. Confirm it requires a recount.
7. Change Manager pricing with a reason; verify the history, rejected invalid precision, and denied Inventory Officer pricing requests.
8. Check light/dark themes, mobile overflow, retained drafts after validation failures, confirmations, image upload/display, filters and exports.

Build and browser checks remain pending. No deployment was performed.
