<?php

namespace Forum\Models;

use Forum\Database\Factories\CommentFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Attributes\Table;
use Illuminate\Database\Eloquent\Attributes\Touches;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A comment on a thread, or a reply to another comment when parent_id is set.
 * Saving a comment touches its thread so the thread rises to the top of the forum.
 */
#[Table('forum_comments')]
#[Fillable(['parent_id', 'depth', 'session_id', 'author', 'body'])]
#[Hidden(['session_id'])]
#[Touches(['thread'])]
#[UseFactory(CommentFactory::class)]
class Comment extends Model
{
    /** @use HasFactory<CommentFactory> */
    use HasFactory;

    /**
     * @return array{thread_id: string, parent_id: string, depth: string}
     */
    protected function casts(): array
    {
        return [
            'thread_id' => 'integer',
            'parent_id' => 'integer',
            'depth' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<Thread, $this>
     */
    public function thread(): BelongsTo
    {
        return $this->belongsTo(Thread::class);
    }

    /**
     * @return BelongsTo<Comment, $this>
     */
    public function parent(): BelongsTo
    {
        return $this->belongsTo(Comment::class, 'parent_id');
    }
}
