<?php

namespace Forum\Database\Factories;

use Forum\Models\Thread;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Thread>
 */
class ThreadFactory extends Factory
{
    public function forSession(string $sessionId): static
    {
        return $this->state(fn (): array => ['session_id' => $sessionId]);
    }

    /**
     * @return array{session_id: string, author: string, title: string, body: string}
     */
    public function definition(): array
    {
        return [
            'session_id' => Str::random(40),
            'author' => fake()->firstName(),
            'title' => fake()->sentence(),
            'body' => fake()->paragraph(),
        ];
    }
}
