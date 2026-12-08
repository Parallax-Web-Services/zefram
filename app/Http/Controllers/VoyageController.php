<?php

namespace App\Http\Controllers;

use Forum\Forum;
use Forum\Http\Requests\StoreCommentRequest;
use Forum\Http\Requests\StoreThreadRequest;
use Forum\Models\Thread;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class VoyageController extends Controller
{
    public function index(Request $request, Forum $forum): Response
    {
        $edition = $request->query('edition') === 'php' ? 'php' : 'js';

        return Inertia::render('Voyage', [
            'edition' => $edition,
            'threads' => $edition === 'php'
                ? $forum->threads($request->session()->getId())
                : [],
        ]);
    }

    public function storeThread(StoreThreadRequest $request, Forum $forum): RedirectResponse
    {
        $forum->startThread($request->session()->getId(), $request->validated());

        return to_route('voyage', ['edition' => 'php']);
    }

    public function storeComment(StoreCommentRequest $request, Thread $thread, Forum $forum): RedirectResponse
    {
        $forum->comment($thread, $request->session()->getId(), $request->validated());

        return to_route('voyage', ['edition' => 'php']);
    }
}
