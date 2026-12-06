# Precision Commerce — Database blueprint

Status: proposed implementation baseline; no migrations executed. PostgreSQL 17, one Laravel application. Initial deployment assumes one business per database; SaaS/shared-database tenancy is deferred and must be explicitly designed before enabling multiple businesses. Existing Laravel users, authentication, sessions and password reset tables remain intact. Do not import browser demo records as real transactions.

## Conventions

BIGINT identity primary keys; foreign keys with RESTRICT for posted records; timestamptz for business events; numeric(19,2) money and numeric(19,4) acquisition unit cost; bigint whole-unit quantities. Unique codes and SKU/barcodes; indexes on foreign keys and operational status/date queries. All quantities and money validated server-side; nonnegative balances enforced in database. Store UTC, display Asia/Manila by default. Status transitions enforced in domain services. Posted records immutable; corrections via reversal documents. No destructive migration commands.

## Logical data dictionary

PK id unless noted; FK suffix denotes referenced entity. Timestamps on mutable master records; actor and event timestamps on posted records. The following is a logical schema, not executable DDL.

| Domain       | Table                      | Core fields and constraints                                                                                                                                                   |
| ------------ | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Access       | users                      | Existing Laravel identity; retain authentication fields                                                                                                                       |
| Access       | roles                      | name unique; four initial role templates                                                                                                                                      |
| Access       | permissions                | key unique                                                                                                                                                                    |
| Access       | role_permissions           | role_id, permission_id composite PK                                                                                                                                           |
| Access       | user_roles                 | user_id, role_id composite PK                                                                                                                                                 |
| Access       | user_branches              | user_id, branch_id composite PK                                                                                                                                               |
| Access       | account_applications       | user_id, requested_branch_id, status, reviewed_by, reviewed_at, remarks                                                                                                       |
| Organization | branches                   | code unique, name, address, manager_id, status, opening_time, closing_time, is_main                                                                                           |
| Organization | warehouses                 | branch_id, code unique, name, type, status, address                                                                                                                           |
| Organization | pos_registers              | branch_id, selling_warehouse_id, code unique, name, status, allow_cash_movements                                                                                              |
| Catalog      | product_categories         | name unique, active                                                                                                                                                           |
| Catalog      | brands                     | name unique, active                                                                                                                                                           |
| Catalog      | units_of_measure           | code unique, name                                                                                                                                                             |
| Catalog      | products                   | sku unique, name, category_id, brand_id nullable, unit_id, image_path, active, tracks_expiration                                                                              |
| Catalog      | product_barcodes           | product_id, barcode unique                                                                                                                                                    |
| Catalog      | product_prices             | product_id unique, retail_price, wholesale_price nullable, wholesale_min_qty nullable                                                                                         |
| Catalog      | product_price_histories    | product_id, old/new price snapshots, changed_by, reason, changed_at                                                                                                           |
| Inventory    | inventory_balances         | warehouse_id, product_id unique pair, quantity_on_hand, reorder_level                                                                                                         |
| Inventory    | inventory_batches          | warehouse_id, product_id, goods_receipt_item_id nullable, lot_number, received_qty, remaining_qty, unit_cost, received_at, expiration_date nullable                           |
| Inventory    | stock_movements            | warehouse_id, type, status, reference unique, created_by, approved_by, posted_at                                                                                              |
| Inventory    | stock_movement_items       | stock_movement_id, product_id, signed_quantity                                                                                                                                |
| Inventory    | stock_movement_allocations | stock_movement_item_id, inventory_batch_id, signed_quantity                                                                                                                   |
| Inventory    | stock_transfers            | source_warehouse_id, destination_warehouse_id, status, dispatched_at, received_at, actors                                                                                     |
| Inventory    | stock_transfer_items       | stock_transfer_id, product_id, quantity                                                                                                                                       |
| Inventory    | stock_counts               | warehouse_id, status, counted_by, reviewed_by, submitted_at, reviewed_at                                                                                                      |
| Inventory    | stock_count_items          | stock_count_id, product_id, expected_qty, actual_qty, reason                                                                                                                  |
| Purchasing   | suppliers                  | code unique, name, contact, active                                                                                                                                            |
| Purchasing   | supplier_products          | supplier_id, product_id unique pair                                                                                                                                           |
| Purchasing   | purchase_orders            | supplier_id, destination_warehouse_id, reference unique, status, created_by, approved_by                                                                                      |
| Purchasing   | purchase_order_items       | purchase_order_id, product_id, ordered_qty, unit_cost                                                                                                                         |
| Purchasing   | goods_receipts             | purchase_order_id, reference unique, received_by, received_at                                                                                                                 |
| Purchasing   | goods_receipt_items        | goods_receipt_id, purchase_order_item_id, received_qty, unit_cost                                                                                                             |
| Purchasing   | purchase_returns           | goods_receipt_id, status, reference unique, approved_by, posted_at                                                                                                            |
| Purchasing   | purchase_return_items      | purchase_return_id, goods_receipt_item_id, quantity                                                                                                                           |
| POS          | customers                  | code unique, name, contact, active                                                                                                                                            |
| POS          | register_shifts            | register_id, cashier_id, branch_id, warehouse_id, opening_cash, opened_at, closed_at nullable                                                                                 |
| POS          | cash_movements             | register_shift_id, type, amount, reason, actor_id, occurred_at                                                                                                                |
| POS          | sales                      | reference unique, shift_id, branch_id, warehouse_id, cashier_id, customer_id nullable, subtotal, discount_total, tax_total, grand_total, idempotency_key unique, completed_at |
| POS          | sale_items                 | sale_id, product_id, sku/name snapshots, quantity, unit_price, line_total                                                                                                     |
| POS          | sale_item_allocations      | sale_item_id, inventory_batch_id, quantity, unit_cost snapshot                                                                                                                |
| POS          | sale_payments              | sale_id, method, amount, normalized_external_reference nullable                                                                                                               |
| POS          | held_orders                | register_shift_id, customer_id nullable, pricing_mode, status                                                                                                                 |
| POS          | held_order_items           | held_order_id, product_id, quantity                                                                                                                                           |
| Returns      | sales_returns              | sale_id, requested_by, reviewed_by, status, reason, timestamps                                                                                                                |
| Returns      | sales_return_items         | sales_return_id, sale_item_id, quantity, sellable                                                                                                                             |
| Returns      | refunds                    | sales_return_id unique, register_shift_id, actor_id, method, amount, external_reference nullable, completed_at                                                                |
| Returns      | refund_allocations         | refund_id, sale_item_allocation_id, quantity, amount                                                                                                                          |
| POS          | shift_reconciliations      | register_shift_id unique, expected_cash, counted_cash, remarks, reviewed_by, reviewed_at                                                                                      |
| System       | business_settings          | singleton configuration                                                                                                                                                       |
| System       | branch_settings            | branch_id unique, configuration                                                                                                                                               |
| System       | audit_logs                 | actor_id, branch_id nullable, action, entity_type, entity_id, redacted change payload, occurred_at                                                                            |
| System       | notifications              | reuse Laravel notification schema if present                                                                                                                                  |
| System       | user_preferences           | user_id unique, appearance and preferences                                                                                                                                    |

## Core ERD

```mermaid
erDiagram
 BRANCHES ||--o{ WAREHOUSES : contains
 BRANCHES ||--o{ POS_REGISTERS : contains
 WAREHOUSES ||--o{ POS_REGISTERS : supplies
 USERS ||--o{ USER_BRANCHES : assigned
 BRANCHES ||--o{ USER_BRANCHES : authorizes
 PRODUCTS ||--o{ INVENTORY_BALANCES : tracked
 WAREHOUSES ||--o{ INVENTORY_BALANCES : holds
 PRODUCTS ||--o{ INVENTORY_BATCHES : stocked
 WAREHOUSES ||--o{ INVENTORY_BATCHES : holds
 POS_REGISTERS ||--o{ REGISTER_SHIFTS : opens
 USERS ||--o{ REGISTER_SHIFTS : operates
 REGISTER_SHIFTS ||--o{ SALES : records
 SALES ||--|{ SALE_ITEMS : contains
 SALE_ITEMS ||--o{ SALE_ITEM_ALLOCATIONS : consumes
 INVENTORY_BATCHES ||--o{ SALE_ITEM_ALLOCATIONS : allocated
 SALES ||--o{ SALE_PAYMENTS : paid
 SALES ||--o{ SALES_RETURNS : returned
 SALES_RETURNS ||--o| REFUNDS : refunded
```

## Integrity and concurrency

- Composite FK (selling_warehouse_id, branch_id) references warehouses(id, branch_id); unique referenced pair. Active warehouse/branch eligibility validated transactionally. Lock assignment during open shifts; snapshot warehouse on shift and sale.
- Partial unique indexes on register_shifts(register_id) and (cashier_id) WHERE closed_at IS NULL.
- Lock balances and eligible batch rows in deterministic order; revalidate quantities and price before checkout. Post sale, payment, allocations, ledger, balances and cash effects in one transaction. Idempotent retries return original result; mismatched payload rejected.
- Batch remaining quantity bounded by received quantity; balance reconciles to eligible batch quantities. FEFO for expiring stock, FIFO otherwise; acquisition-cost snapshots retained. Confirm accounting policy before production reporting.
- Transfers deduct on dispatch, credit on receipt, preserve lot provenance and cost; prevent duplicate posting. Counts require recount if relevant inventory changes after count.
- Returns require approval, original allocation tracking, cumulative quantity and cent limits; restore sellable quantities to original source; non-sellable stock excluded from available balance. Cash refunds require sufficient drawer funds.
- Unique normalized external payment reference per method for noncash payments; simulated payments are not gateway integration.
- Every query and mutation enforces role permissions and authorized branch scope; administrator governance is not automatic operational authority. No reliance on client role selection.

## Migration and verification order

1. Inspect existing migrations and auth; establish access and organization schema.
2. Catalog and pricing; inventory balances, lots and ledger.
3. Purchasing, receipts, transfers and counts.
4. Registers/shifts, checkout, returns and reconciliation.
5. Reporting, audit and settings.
6. Replace demo adapters incrementally; do not maintain two competing production sources.

Each phase requires migration tests on isolated PostgreSQL, FK/check/unique constraint tests, authorization tests, rollback/atomicity tests, concurrent checkout tests, and frontend build/type checks as applicable. No production migration, seed of real accounts, or deployment without explicit approval. Tax and statutory invoicing policy, tenancy deployment decision, and detailed batch transfer/refund provenance DDL remain implementation gates.
