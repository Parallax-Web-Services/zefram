<?php

use App\Http\Controllers\DocsController;
use App\Http\Controllers\VoyageController;
use Illuminate\Support\Facades\Route;

Route::get('/', [VoyageController::class, 'index'])->name('voyage');
Route::post('/voyage/threads', [VoyageController::class, 'storeThread'])->name('voyage.threads.store');
Route::post('/voyage/threads/{thread}/comments', [VoyageController::class, 'storeComment'])->name('voyage.comments.store');

Route::get('/docs/{section?}', [DocsController::class, 'show'])
    ->where('section', 'getting-started|modules|slipstream-kits')
    ->name('docs');
