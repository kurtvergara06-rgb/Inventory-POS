<?php

use Illuminate\Support\Facades\Route;

Route::get('/', fn () => redirect()->route(auth()->check() ? 'dashboard' : 'login'))->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');
    Route::inertia('products', 'products')->name('products');
    Route::inertia('inventory', 'inventory')->name('inventory');
    Route::inertia('pos', 'pos')->name('pos');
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
    Route::inertia('sales-reports', 'module-preview', ['title' => 'Sales Reports', 'path' => '/sales-reports'])->name('preview.sales-reports');
    Route::inertia('inventory-reports', 'module-preview', ['title' => 'Inventory Reports', 'path' => '/inventory-reports'])->name('preview.inventory-reports');
    Route::inertia('profit-reports', 'module-preview', ['title' => 'Profit Reports', 'path' => '/profit-reports'])->name('preview.profit-reports');
    Route::inertia('branches', 'module-preview', ['title' => 'Branches', 'path' => '/branches'])->name('preview.branches');
    Route::inertia('team', 'module-preview', ['title' => 'Users & Permissions', 'path' => '/team'])->name('preview.team');
    Route::inertia('audit-logs', 'module-preview', ['title' => 'Audit Logs', 'path' => '/audit-logs'])->name('preview.audit-logs');
});

require __DIR__.'/settings.php';
