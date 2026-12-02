<?php

use Illuminate\Support\Facades\Route;

Route::get('/', fn () => redirect()->route(auth()->check() ? 'dashboard' : 'login'))->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');
    Route::inertia('business-operations', 'business-operations')->name('business.operations');
    Route::inertia('team/pending', 'team', ['title' => 'Pending Requests', 'path' => '/team/pending'])->name('preview.team.pending');
    Route::inertia('team/roles', 'team', ['title' => 'Roles & Permissions', 'path' => '/team/roles'])->name('preview.team.roles');
    Route::redirect('team/permissions', '/team/roles')->name('preview.team.permissions');
    Route::inertia('branches/sessions', 'branches', ['title' => 'Register Sessions', 'path' => '/branches/sessions'])->name('preview.branches.sessions');
    Route::inertia('branches/registers', 'branches', ['title' => 'POS Registers', 'path' => '/branches/registers'])->name('preview.branches.registers');
    Route::inertia('audit-logs/accounts', 'audit-logs', ['title' => 'Account Activity', 'path' => '/audit-logs/accounts'])->name('preview.audit-logs.accounts');
    Route::inertia('audit-logs/records', 'audit-logs', ['title' => 'Record Changes', 'path' => '/audit-logs/records'])->name('preview.audit-logs.records');
    Route::inertia('business-settings', 'business-settings', ['title' => 'General', 'path' => '/business-settings'])->name('preview.business-settings');
    Route::inertia('business-settings/business', 'business-settings', ['title' => 'Business', 'path' => '/business-settings/business'])->name('preview.business-settings.business');
    Route::inertia('business-settings/tax', 'business-settings', ['title' => 'Tax', 'path' => '/business-settings/tax'])->name('preview.business-settings.tax');
    Route::inertia('business-settings/payments', 'business-settings', ['title' => 'Payments', 'path' => '/business-settings/payments'])->name('preview.business-settings.payments');
    Route::inertia('business-settings/receipt', 'business-settings', ['title' => 'Receipt', 'path' => '/business-settings/receipt'])->name('preview.business-settings.receipt');
    Route::inertia('business-settings/pos', 'business-settings', ['title' => 'POS Configuration', 'path' => '/business-settings/pos'])->name('preview.business-settings.pos');
    Route::inertia('business-settings/inventory', 'business-settings', ['title' => 'Inventory Configuration', 'path' => '/business-settings/inventory'])->name('preview.business-settings.inventory');
    Route::inertia('business-settings/notifications', 'business-settings', ['title' => 'Notifications', 'path' => '/business-settings/notifications'])->name('preview.business-settings.notifications');
    Route::inertia('business-settings/system', 'business-settings', ['title' => 'System & Backup', 'path' => '/business-settings/system'])->name('preview.business-settings.system');
    Route::inertia('approvals', 'module-preview', ['title' => 'Approval Requests', 'path' => '/approvals'])->name('preview.approvals');
    Route::inertia('products', 'products')->name('products');
    Route::inertia('inventory', 'inventory')->name('inventory');
    Route::inertia('pos', 'pos')->name('pos');
    Route::inertia('products/units', 'module-preview', ['title' => 'Units', 'path' => '/products/units'])->name('preview.products.units');
    Route::inertia('products/brands', 'module-preview', ['title' => 'Brands', 'path' => '/products/brands'])->name('preview.products.brands');
    Route::inertia('inventory/expiration', 'module-preview', ['title' => 'Expiration', 'path' => '/inventory/expiration'])->name('preview.inventory.expiration');
    Route::inertia('stock-movements/in', 'module-preview', ['title' => 'Stock In', 'path' => '/stock-movements/in'])->name('preview.stock-movements.in');
    Route::inertia('stock-movements/out', 'module-preview', ['title' => 'Stock Out', 'path' => '/stock-movements/out'])->name('preview.stock-movements.out');
    Route::inertia('stock-movements/transfers', 'module-preview', ['title' => 'Transfers', 'path' => '/stock-movements/transfers'])->name('preview.stock-movements.transfers');
    Route::inertia('stock-movements/adjustments', 'module-preview', ['title' => 'Adjustments', 'path' => '/stock-movements/adjustments'])->name('preview.stock-movements.adjustments');
    Route::inertia('warehouses/stock', 'module-preview', ['title' => 'Stock per Location', 'path' => '/warehouses/stock'])->name('preview.warehouses.stock');
    Route::inertia('sales', 'module-preview', ['title' => 'Sales Transactions', 'path' => '/sales'])->name('preview.sales');
    Route::inertia('returns', 'module-preview', ['title' => 'Returns & Refunds', 'path' => '/returns'])->name('preview.returns');
    Route::inertia('customers', 'module-preview', ['title' => 'Customers', 'path' => '/customers'])->name('preview.customers');
    Route::inertia('categories', 'module-preview', ['title' => 'Categories & Units', 'path' => '/categories'])->name('preview.categories');
    Route::inertia('stock-movements', 'module-preview', ['title' => 'Stock Movements', 'path' => '/stock-movements'])->name('preview.stock-movements');
    Route::inertia('warehouses', 'module-preview', ['title' => 'Warehouses', 'path' => '/warehouses'])->name('preview.warehouses');
    Route::inertia('stock-count', 'module-preview', ['title' => 'Stock Count', 'path' => '/stock-count'])->name('preview.stock-count');
    Route::inertia('batches', 'module-preview', ['title' => 'Batch Management', 'path' => '/batches'])->name('preview.batches');
    Route::inertia('purchase-orders', 'module-preview', ['title' => 'Purchase Orders', 'path' => '/purchase-orders'])->name('preview.purchase-orders');
    Route::inertia('receiving', 'module-preview', ['title' => 'Receiving', 'path' => '/receiving'])->name('preview.receiving');
    Route::inertia('suppliers', 'module-preview', ['title' => 'Suppliers', 'path' => '/suppliers'])->name('preview.suppliers');
    Route::inertia('sales-reports', 'reports', ['title' => 'Sales Reports', 'path' => '/sales-reports'])->name('preview.sales-reports');
    Route::inertia('inventory-reports', 'reports', ['title' => 'Inventory Reports', 'path' => '/inventory-reports'])->name('preview.inventory-reports');
    Route::inertia('profit-reports', 'reports', ['title' => 'Profit Reports', 'path' => '/profit-reports'])->name('preview.profit-reports');
    Route::inertia('branches', 'branches', ['title' => 'Branches', 'path' => '/branches'])->name('preview.branches');
    Route::inertia('team', 'team', ['title' => 'Users', 'path' => '/team'])->name('preview.team');
    Route::inertia('audit-logs', 'audit-logs', ['title' => 'Audit Logs', 'path' => '/audit-logs'])->name('preview.audit-logs');
});

require __DIR__.'/settings.php';
