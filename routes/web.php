<?php

use Illuminate\Support\Facades\Route;

Route::get('/', fn () => redirect()->route(auth()->check() ? 'dashboard' : 'login'))->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');
    Route::inertia('products', 'products')->name('products');
    Route::inertia('inventory', 'inventory')->name('inventory');
    Route::inertia('pos', 'pos')->name('pos');
});

require __DIR__.'/settings.php';
