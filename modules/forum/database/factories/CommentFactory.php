<?php

namespace Forum\Database\Factories;

use Forum\Models\Comment;
use Forum\Models\Thread;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Comment>
 */
class CommentFactory extends Factory
{
    public function forSession(string $sessionId): static
    {
        return $this->state(fn (): array => ['session_id' => $sessionId]);
    }

    public function replyTo(Comment $parent): static
    {
        return $this->state(fn (): array => [
            'thread_id' => $parent->thread_id,
            'parent_id' => $parent->id,
            'depth' => $parent->depth + 1,
        ]);
    }

    /**
     * @return array{thread_id: Factory<Thread>, parent_id: null, depth: int, session_id: string, author: string, body: string}
     */
    public function definition(): array
    {
        return [
            'thread_id' => Thread::factory(),
            'parent_id' => null,
            'depth' => 0,
            'session_id' => Str::random(40),
            'author' => fake()->firstName(),
            'body' => fake()->sentence(),
        ];
    }
}
