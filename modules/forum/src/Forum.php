<?php

namespace Forum;

use Forum\Models\Comment;
use Forum\Models\Thread;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Collection as SupportCollection;

/**
 * @phpstan-type CommentData array{id: int, body: string, author: string, mine: bool, createdAt: string, replies: list<array<string, mixed>>}
 * @phpstan-type ThreadData array{id: int, title: string, body: string, author: string, mine: bool, createdAt: string, lastActivityAt: string, commentCount: int, comments: list<CommentData>}
 */
class Forum
{
    /**
     * Replies can nest this many levels below a top-level comment.
     */
    public const MAX_REPLY_DEPTH = 3;

    /**
     * The number of most recently active threads a forum page shows.
     */
    public const THREAD_LIMIT = 50;

    /**
     * The most recently active threads, each with its comments arranged as a reply tree.
     *
     * @return list<ThreadData>
     */
    public function threads(string $sessionId): array
    {
        return Thread::query()
            ->with(['comments' => fn ($query) => $query->orderBy('id')])
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->limit(self::THREAD_LIMIT)
            ->get()
            ->map(fn (Thread $thread): array => [
                'id' => $thread->id,
                'title' => $thread->title,
                'body' => $thread->body,
                'author' => $thread->author,
                'mine' => $thread->session_id === $sessionId,
                'createdAt' => $thread->created_at->toISOString(),
                'lastActivityAt' => $thread->updated_at->toISOString(),
                'commentCount' => $thread->comments->count(),
                'comments' => $this->replyTree($thread->comments->groupBy(fn (Comment $comment): int => $comment->parent_id ?? 0), $sessionId),
            ])
            ->all();
    }

    /**
     * @param  array{author: string, title: string, body: string}  $post
     */
    public function startThread(string $sessionId, array $post): Thread
    {
        return Thread::query()->create([
            'session_id' => $sessionId,
            'author' => $post['author'],
            'title' => $post['title'],
            'body' => $post['body'],
        ]);
    }

    /**
     * Add a comment to the thread, nested under parent_id when it is a reply.
     * Callers validate that the parent belongs to this thread and is below MAX_REPLY_DEPTH.
     *
     * @param  array{author: string, body: string, parent_id?: int|string|null}  $post
     */
    public function comment(Thread $thread, string $sessionId, array $post): Comment
    {
        $parent = isset($post['parent_id'])
            ? $thread->comments()->findOrFail($post['parent_id'])
            : null;

        return $thread->comments()->create([
            'parent_id' => $parent?->id,
            'depth' => $parent === null ? 0 : $parent->depth + 1,
            'session_id' => $sessionId,
            'author' => $post['author'],
            'body' => $post['body'],
        ]);
    }

    /**
     * @param  SupportCollection<int, Collection<int, Comment>>  $commentsByParent
     * @return list<CommentData>
     */
    private function replyTree(SupportCollection $commentsByParent, string $sessionId, int $parentId = 0): array
    {
        return $commentsByParent->get($parentId, new Collection)
            ->map(fn (Comment $comment): array => [
                'id' => $comment->id,
                'body' => $comment->body,
                'author' => $comment->author,
                'mine' => $comment->session_id === $sessionId,
                'createdAt' => $comment->created_at->toISOString(),
                'replies' => $this->replyTree($commentsByParent, $sessionId, $comment->id),
            ])
            ->values()
            ->all();
    }
}
