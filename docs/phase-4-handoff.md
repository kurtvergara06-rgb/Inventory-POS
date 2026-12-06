# Phase 4 handoff

Branch: `feature/project-foundation`. Existing layouts and routes are retained.

## Setup

Pull the feature branch, then run locally:

```powershell
git pull --ff-only origin feature/project-foundation
php artisan migrate
php artisan optimize:clear
npm run build
```

The additive migration adds replay keys, customer classification, held-order payloads and historical identity snapshots. Existing records are preserved; older browser-session sales/stock are not imported. The migration intentionally has no destructive rollback. Never use `migrate:fresh`.

## Connected workflows

- Cashiers open one assigned-branch register shift, record permitted drawer movements and close with mandatory counts. Cash differences require remarks. Managers review closed shifts at assigned branches without operating another cashier's drawer. Account identity changes are blocked during an open shift.
- Managers maintain customer profiles. Cashiers can select active customer names/classifications without receiving private contact details. Walk-in remains available; customer classification does not select pricing mode.
- Checkout validates effective server permission, shift ownership, active branch/register/warehouse, current configured price and wholesale thresholds. Integer centavos govern calculations. Sale, payment, FIFO deduction, original cost allocation and audit writes commit together. Insufficient/expired stock or changed prices reject the whole sale.
- Cash payments require sufficient tender. Card/GCash/Maya require a unique manually recorded reference and cashier confirmation. These are not payment-provider confirmations or automatic charges.
- Held orders persist per cashier shift and do not reserve stock. Resume moves the order into the temporary active cart; revalidate stock and prices at checkout. Resolve held orders before closing. Leaving the page can discard an active unheld cart.
- Cashiers with an eligible shift can request returns for any original sale at the same branch, including another cashier's sale. Managers approve/reject; cashiers complete an approved refund in the original method. Returned quantities cannot exceed the original sale. Cash refunds require sufficient drawer cash. Sellable stock returns to original unexpired eligible batches; non-sellable returns do not increase stock. Actor and original sale attribution remain separate.
- Repeat checkout/refund requests use replay protection. After a network error or uncertain response, inspect persisted sales/refunds before starting a different transaction or reloading; do not assume failure means nothing committed.
- Dashboards/reports consume scoped server sales and completed refunds. The inventory ledger includes posted receipts, sales and sellable refunds.

## Boundaries

Business settings are still local preferences; backend tax, discounts, custom prices, receipts/printer configuration and payment integrations are not implemented. Sales currently use configured retail or eligible wholesale prices without tax/discount adjustments. Historical sales with tax/discount totals are excluded from return eligibility until their allocations are reconciled. Unknown batch acquisition cost remains null. Sale cost snapshots are stored, but historical COGS/profit reports remain unavailable until a separate reporting implementation. There is no live push/poll synchronization: refresh to see another counter's latest state; checkout always revalidates shared PostgreSQL balances.

## Owner verification (not executed here)

Use only the isolated `inventory_pos_testing` PostgreSQL database for tests. Confirm `.env.testing` does not target the application database, then run:

```powershell
php artisan test --filter=CommerceWorkspaceTest
php artisan test
```

Regression source covers atomic checkout/replay, tampered totals/overselling rollback, shift closure/identity protection, held orders, role denial, original-batch refunds/over-return, noncash reference reuse and conflicting replay keys, closed-shift reconciliation, private customer contact protection and cross-cashier same-branch return attribution. Runtime results remain pending.

Check two independent cashier sessions selling the same stock; verify failed checkout retains the cart, no negative stock, refreshed quantities and durable receipts. Check shift cash counts, discrepancy review, Manager-only customer changes, cross-cashier same-branch returns and denial outside assigned branches. Confirm a repeated refund cannot duplicate cash/stock. Verify desktop/mobile layout, focus mode, receipt display, report totals and route caching after the production build.

No migrations, test suites, production build, browser verification or deployment were executed for Phase 4. Keep real store use on hold until owner verification and staging/hosting checks are complete.
