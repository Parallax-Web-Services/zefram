<?php

use Forum\Http\Controllers\ForumController;
use Illuminate\Support\Facades\Route;

Route::middleware('web')->group(function (): void {
    Route::get('/forum', [ForumController::class, 'index'])->name('forum.index');
    Route::post('/forum/threads', [ForumController::class, 'storeThread'])->name('forum.threads.store');
    Route::post('/forum/threads/{thread}/comments', [ForumController::class, 'storeComment'])->name('forum.comments.store');
});
