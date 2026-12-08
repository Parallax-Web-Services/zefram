<?php

namespace Forum\Http\Controllers;

use App\Http\Controllers\Controller;
use Forum\Forum;
use Forum\Http\Requests\StoreCommentRequest;
use Forum\Http\Requests\StoreThreadRequest;
use Forum\Models\Thread;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ForumController extends Controller
{
    public function index(Request $request, Forum $forum): Response
    {
        $edition = $request->query('edition') === 'php' ? 'php' : 'js';

        return Inertia::render('forum/Forum', [
            'edition' => $edition,
            'threads' => $edition === 'php'
                ? $forum->threads($request->session()->getId())
                : [],
        ]);
    }

    public function storeThread(StoreThreadRequest $request, Forum $forum): JsonResponse|RedirectResponse
    {
        $forum->startThread($request->session()->getId(), $request->validated());

        return $this->saved($request, $forum);
    }

    public function storeComment(StoreCommentRequest $request, Thread $thread, Forum $forum): JsonResponse|RedirectResponse
    {
        $forum->comment($thread, $request->session()->getId(), $request->validated());

        return $this->saved($request, $forum);
    }

    /**
     * Browser and Inertia posts return to the PHP forum; JSON clients receive the updated threads.
     */
    private function saved(Request $request, Forum $forum): JsonResponse|RedirectResponse
    {
        if ($request->header('X-Inertia') === 'true' || ! $request->expectsJson()) {
            return to_route('forum.index', ['edition' => 'php']);
        }

        return response()->json([
            'threads' => $forum->threads($request->session()->getId()),
        ], 201);
    }
}
