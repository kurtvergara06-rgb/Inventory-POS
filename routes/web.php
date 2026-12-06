<?php

use App\Http\Controllers\BusinessSettingsController;
use App\Http\Controllers\CommerceWorkspaceController;
use App\Http\Controllers\InventoryWorkspaceController;
use App\Http\Controllers\PurchasingWorkspaceController;
use App\Http\Controllers\WorkspaceAssignmentsController;
use App\Http\Controllers\WorkspaceAuditLogsController;
use App\Http\Controllers\WorkspaceBranchesController;
use App\Http\Controllers\WorkspaceDashboardController;
use App\Http\Controllers\WorkspacePermissionsController;
use App\Http\Controllers\WorkspaceReportsController;
use App\Http\Controllers\WorkspaceUsersController;
use App\Http\Middleware\AuthorizeWorkspace;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => redirect()->route(auth()->check() ? 'dashboard' : 'login'))->name('home');

Route::middleware(['auth', 'verified', AuthorizeWorkspace::class])->group(function () {
    Route::get('dashboard', WorkspaceDashboardController::class)->name('dashboard');
    Route::get('team/pending', WorkspaceUsersController::class)->name('preview.team.pending');
    Route::get('team/roles', [WorkspacePermissionsController::class, 'index'])->name('preview.team.roles');
    Route::redirect('team/permissions', '/team/roles')->name('preview.team.permissions');
    Route::get('branches/sessions', [WorkspaceBranchesController::class, 'index'])->name('preview.branches.sessions');
    Route::get('branches/registers', [WorkspaceBranchesController::class, 'index'])->name('preview.branches.registers');
    Route::get('audit-logs/accounts', [WorkspaceAuditLogsController::class, 'index'])->name('preview.audit-logs.accounts');
    Route::get('audit-logs/records', [WorkspaceAuditLogsController::class, 'index'])->name('preview.audit-logs.records');
    Route::get('business-settings', [BusinessSettingsController::class, 'index'])->name('preview.business-settings');
    Route::get('business-settings/business', [BusinessSettingsController::class, 'index'])->name('preview.business-settings.business');
    Route::redirect('business-settings/tax', '/business-settings/business')->name('preview.business-settings.tax');
    Route::redirect('business-settings/payments', '/business-settings/pos')->name('preview.business-settings.payments');
    Route::redirect('business-settings/receipt', '/business-settings/pos')->name('preview.business-settings.receipt');
    Route::get('business-settings/pos', [BusinessSettingsController::class, 'index'])->name('preview.business-settings.pos');
    Route::get('business-settings/inventory', [BusinessSettingsController::class, 'index'])->name('preview.business-settings.inventory');
    Route::redirect('business-settings/notifications', '/business-settings/system')->name('preview.business-settings.notifications');
    Route::get('business-settings/system', [BusinessSettingsController::class, 'index'])->name('preview.business-settings.system');
    Route::get('products', [InventoryWorkspaceController::class, 'index'])->name('products');
    Route::get('inventory', [InventoryWorkspaceController::class, 'index'])->name('inventory');
    Route::get('pos', [CommerceWorkspaceController::class, 'index'])->name('pos');
    Route::redirect('products/units', '/products?catalog=unit')->name('preview.products.units');
    Route::redirect('products/brands', '/products?catalog=brand')->name('preview.products.brands');
    Route::redirect('inventory/expiration', '/batches')->name('preview.inventory.expiration');
    Route::get('stock-movements/in', [InventoryWorkspaceController::class, 'index'])->name('preview.stock-movements.in');
    Route::get('stock-movements/out', [InventoryWorkspaceController::class, 'index'])->name('preview.stock-movements.out');
    Route::get('stock-movements/transfers', [InventoryWorkspaceController::class, 'index'])->name('preview.stock-movements.transfers');
    Route::get('stock-movements/adjustments', [InventoryWorkspaceController::class, 'index'])->name('preview.stock-movements.adjustments');
    Route::redirect('warehouses/stock', '/inventory')->name('preview.warehouses.stock');
    Route::get('sales', [CommerceWorkspaceController::class, 'index'])->name('preview.sales');
    Route::get('returns', [CommerceWorkspaceController::class, 'index'])->name('preview.returns');
    Route::get('customers', [CommerceWorkspaceController::class, 'index'])->name('preview.customers');
    Route::redirect('categories', '/products?catalog=category')->name('preview.categories');
    Route::get('stock-movements', [InventoryWorkspaceController::class, 'index'])->name('preview.stock-movements');
    Route::get('warehouses', [InventoryWorkspaceController::class, 'index'])->name('preview.warehouses');
    Route::get('stock-count', [InventoryWorkspaceController::class, 'index'])->name('preview.stock-count');
    Route::get('batches', [InventoryWorkspaceController::class, 'index'])->name('preview.batches');
    Route::get('purchase-requests', [PurchasingWorkspaceController::class, 'index'])->name('preview.purchase-requests');
    Route::get('purchase-orders', [PurchasingWorkspaceController::class, 'index'])->name('preview.purchase-orders');
    Route::get('receiving', [PurchasingWorkspaceController::class, 'index'])->name('preview.receiving');
    Route::get('suppliers', [PurchasingWorkspaceController::class, 'index'])->name('preview.suppliers');
    Route::get('sales-reports', WorkspaceReportsController::class)->name('preview.sales-reports');
    Route::get('inventory-reports', WorkspaceReportsController::class)->name('preview.inventory-reports');
    Route::get('profit-reports', WorkspaceReportsController::class)->name('preview.profit-reports');
    Route::get('branches', [WorkspaceBranchesController::class, 'index'])->name('preview.branches');
    Route::get('team', WorkspaceUsersController::class)->name('preview.team');
    Route::get('audit-logs', [WorkspaceAuditLogsController::class, 'index'])->name('preview.audit-logs');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::patch('team/roles', [WorkspacePermissionsController::class, 'update'])->name('team.roles.update');
    Route::patch('team/{user}/status', [WorkspaceAssignmentsController::class, 'status'])->name('team.account.status');
    Route::patch('team/{user}/reject', [WorkspaceAssignmentsController::class, 'reject'])->name('team.assignment.reject');
    Route::patch('team/{user}/assignment', [WorkspaceAssignmentsController::class, 'update'])->name('team.assignment.update');
    Route::post('branches', [WorkspaceBranchesController::class, 'store'])->name('branches.store');
    Route::patch('branches/{branch}', [WorkspaceBranchesController::class, 'update'])->name('branches.update');
    Route::post('branches/registers', [WorkspaceBranchesController::class, 'storeRegister'])->name('branches.registers.store');
    Route::patch('branches/registers/{register}', [WorkspaceBranchesController::class, 'updateRegister'])->name('branches.registers.update');
    Route::redirect('business-operations', '/dashboard')->name('business.operations');
    Route::redirect('approvals', '/dashboard')->name('preview.approvals');
});

require __DIR__.'/settings.php';

Route::middleware(['auth', 'verified'])->prefix('inventory-api')->group(function () {
    Route::post('attributes', [InventoryWorkspaceController::class, 'attribute']);
    Route::delete('attributes', [InventoryWorkspaceController::class, 'deleteAttribute']);
    Route::post('products', [InventoryWorkspaceController::class, 'product']);
    Route::patch('products/{id}', [InventoryWorkspaceController::class, 'product'])->whereNumber('id');
    Route::patch('products/{id}/pricing', [InventoryWorkspaceController::class, 'price'])->whereNumber('id');
    Route::post('warehouses', [InventoryWorkspaceController::class, 'warehouse']);
    Route::patch('warehouses/{id}', [InventoryWorkspaceController::class, 'warehouse'])->whereNumber('id');
    Route::post('movements', [InventoryWorkspaceController::class, 'movement']);
    Route::patch('movements/{document}', [InventoryWorkspaceController::class, 'movement']);
    Route::post('movements/{document}/review', [InventoryWorkspaceController::class, 'reviewMovement']);
    Route::post('transfers/{document}/receive', [InventoryWorkspaceController::class, 'receiveTransfer']);
    Route::post('counts', [InventoryWorkspaceController::class, 'count']);
    Route::post('counts/{id}/review', [InventoryWorkspaceController::class, 'reviewCount'])->whereNumber('id');
});

Route::post('purchasing-api/{action}', [PurchasingWorkspaceController::class, 'command'])->middleware(['auth', 'verified']);

Route::post('commerce-api/{action}', [CommerceWorkspaceController::class, 'command'])->middleware(['auth', 'verified']);

Route::patch('business-settings-api/{page}', [BusinessSettingsController::class, 'update'])->middleware(['auth', 'verified']);
