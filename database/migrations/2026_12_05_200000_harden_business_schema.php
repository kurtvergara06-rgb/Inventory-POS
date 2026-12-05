<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::statement('ALTER TABLE inventory_batches ADD CONSTRAINT batch_product_identity UNIQUE (id, product_id)');
        DB::statement('ALTER TABLE inventory_batches ADD CONSTRAINT source_batch_product_fk FOREIGN KEY (source_batch_id, product_id) REFERENCES inventory_batches (id, product_id) ON DELETE RESTRICT');
        DB::statement('ALTER TABLE inventory_batches ADD CONSTRAINT batch_not_own_source CHECK (source_batch_id IS NULL OR source_batch_id <> id)');
        DB::statement('ALTER TABLE stock_counts ADD CONSTRAINT count_warehouse_identity UNIQUE (id, warehouse_id)');
        DB::statement('ALTER TABLE stock_movements ADD CONSTRAINT movement_count_warehouse_fk FOREIGN KEY (stock_count_id, warehouse_id) REFERENCES stock_counts (id, warehouse_id) ON DELETE RESTRICT');
        DB::statement('CREATE UNIQUE INDEX one_main_branch ON branches (is_main) WHERE is_main');
        // Trigger functions can survive a test database table reset.
        DB::unprepared(<<<'SQL'
CREATE OR REPLACE FUNCTION commerce_validate_shift_configuration() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    configured pos_registers%ROWTYPE;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF (NEW.register_id, NEW.cashier_id, NEW.branch_id, NEW.warehouse_id)
            IS DISTINCT FROM (OLD.register_id, OLD.cashier_id, OLD.branch_id, OLD.warehouse_id) THEN
            RAISE EXCEPTION 'Shift identity cannot be changed' USING ERRCODE = '23514';
        END IF;
        IF OLD.closed_at IS NOT NULL AND NEW.closed_at IS DISTINCT FROM OLD.closed_at THEN
            RAISE EXCEPTION 'Closed shift cannot be reopened' USING ERRCODE = '23514';
        END IF;
        RETURN NEW;
    END IF;
    SELECT * INTO configured FROM pos_registers WHERE id = NEW.register_id FOR UPDATE;
    IF NOT FOUND OR NOT configured.is_active OR configured.branch_id <> NEW.branch_id
        OR configured.selling_warehouse_id <> NEW.warehouse_id THEN
        RAISE EXCEPTION 'Shift does not match active register configuration' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER validate_shift_configuration BEFORE INSERT OR UPDATE ON register_shifts
FOR EACH ROW EXECUTE FUNCTION commerce_validate_shift_configuration();

CREATE OR REPLACE FUNCTION commerce_lock_open_register() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF (NEW.branch_id, NEW.selling_warehouse_id, NEW.is_active)
        IS DISTINCT FROM (OLD.branch_id, OLD.selling_warehouse_id, OLD.is_active)
        AND EXISTS (SELECT 1 FROM register_shifts WHERE register_id = OLD.id AND closed_at IS NULL) THEN
        RAISE EXCEPTION 'Register configuration locked during open shift' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER lock_open_register BEFORE UPDATE ON pos_registers
FOR EACH ROW EXECUTE FUNCTION commerce_lock_open_register();
SQL);
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::statement('DROP TRIGGER lock_open_register ON pos_registers');
        DB::statement('DROP FUNCTION commerce_lock_open_register()');
        DB::statement('DROP TRIGGER validate_shift_configuration ON register_shifts');
        DB::statement('DROP FUNCTION commerce_validate_shift_configuration()');
        DB::statement('DROP INDEX one_main_branch');
        DB::statement('ALTER TABLE stock_movements DROP CONSTRAINT movement_count_warehouse_fk');
        DB::statement('ALTER TABLE stock_counts DROP CONSTRAINT count_warehouse_identity');
        DB::statement('ALTER TABLE inventory_batches DROP CONSTRAINT batch_not_own_source');
        DB::statement('ALTER TABLE inventory_batches DROP CONSTRAINT source_batch_product_fk');
        DB::statement('ALTER TABLE inventory_batches DROP CONSTRAINT batch_product_identity');
    }
};
