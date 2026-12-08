<?php

namespace Tests\Feature;

use Forum\Models\Comment;
use Forum\Models\Thread;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class VoyageTest extends TestCase
{
    use LazilyRefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();
    }

    public function test_the_voyage_starts_in_the_browser_edition(): void
    {
        $response = $this->get(route('voyage'));

        $response->assertOk()->assertInertia(fn (Assert $page): Assert => $page
            ->component('Voyage', false)
            ->where('edition', 'js')
            ->where('threads', [])
        );
    }

    public function test_an_unknown_edition_falls_back_to_the_browser_edition(): void
    {
        $response = $this->get(route('voyage', ['edition' => 'go']));

        $response->assertOk()->assertInertia(fn (Assert $page): Assert => $page
            ->where('edition', 'js')
            ->where('threads', [])
        );
    }

    public function test_the_php_edition_loads_threads_with_their_reply_trees(): void
    {
        $this->travelTo('2026-12-08 12:00:00');
        $sessionId = str_repeat('a', 40);
        $this->withCookie(config('session.cookie'), $sessionId);
        $thread = Thread::factory()->forSession($sessionId)->create(['title' => 'First voyage']);
        $comment = Comment::factory()->for($thread)->create(['body' => 'Welcome aboard']);
        Comment::factory()->replyTo($comment)->forSession($sessionId)->create(['body' => 'Thanks']);

        $response = $this->get(route('voyage', ['edition' => 'php']));

        $response->assertOk()->assertInertia(fn (Assert $page): Assert => $page
            ->where('edition', 'php')
            ->has('threads', 1)
            ->where('threads.0.title', 'First voyage')
            ->where('threads.0.mine', true)
            ->where('threads.0.commentCount', 2)
            ->where('threads.0.comments.0.body', 'Welcome aboard')
            ->where('threads.0.comments.0.mine', false)
            ->where('threads.0.comments.0.replies.0.body', 'Thanks')
            ->where('threads.0.comments.0.replies.0.mine', true)
        );
    }

    public function test_the_browser_edition_does_not_load_php_threads(): void
    {
        Thread::factory()->create();

        $response = $this->get(route('voyage', ['edition' => 'js']));

        $response->assertOk()->assertInertia(fn (Assert $page): Assert => $page
            ->where('edition', 'js')
            ->where('threads', [])
        );
    }

    public function test_a_thread_is_trimmed_and_saved_for_the_current_visitor(): void
    {
        $sessionId = str_repeat('a', 40);
        $this->withCookie(config('session.cookie'), $sessionId);

        $response = $this->post(route('voyage.threads.store'), [
            'author' => '  Ada  ',
            'title' => '  My maiden voyage  ',
            'body' => '  Setting sail.  ',
            'session_id' => str_repeat('b', 40),
        ]);

        $response->assertRedirectToRoute('voyage', ['edition' => 'php'])->assertSessionHasNoErrors();
        $this->assertDatabaseHas('forum_threads', [
            'author' => 'Ada', 'title' => 'My maiden voyage', 'body' => 'Setting sail.', 'session_id' => $sessionId,
        ]);
        $this->assertDatabaseCount('forum_threads', 1);
    }

    public function test_comments_and_replies_return_to_the_php_voyage(): void
    {
        $thread = Thread::factory()->create();

        $this->post(route('voyage.comments.store', $thread), ['author' => 'Ada', 'body' => 'First comment'])
            ->assertRedirectToRoute('voyage', ['edition' => 'php'])
            ->assertSessionHasNoErrors();
        $comment = Comment::query()->sole();

        $this->post(route('voyage.comments.store', $thread), ['author' => 'Grace', 'body' => 'A reply', 'parent_id' => $comment->id])
            ->assertRedirectToRoute('voyage', ['edition' => 'php'])
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas('forum_comments', ['body' => 'A reply', 'parent_id' => $comment->id, 'depth' => 1]);
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    #[DataProvider('invalidThreads')]
    public function test_invalid_threads_return_a_helpful_error_without_saving(array $payload, string $field, string $message): void
    {
        $response = $this->from(route('voyage', ['edition' => 'php']))
            ->post(route('voyage.threads.store'), ['author' => 'Ada', 'title' => 'A title', 'body' => 'A body', ...$payload]);

        $response->assertRedirectToRoute('voyage', ['edition' => 'php'])
            ->assertSessionHasErrors([$field => $message]);
        $this->assertDatabaseEmpty('forum_threads');
    }

    /**
     * @return array<string, array{array<string, mixed>, string, string}>
     */
    public static function invalidThreads(): array
    {
        return [
            'missing title' => [['title' => null], 'title', 'Give your thread a title.'],
            'whitespace title' => [['title' => '   '], 'title', 'Give your thread a title.'],
            'non-text title' => [['title' => ['wrong shape']], 'title', 'Your thread title must be text.'],
            'title over 120 characters' => [['title' => str_repeat('a', 121)], 'title', 'Keep your thread title to 120 characters or fewer.'],
            'empty post' => [['body' => ''], 'body', 'Write something to start the conversation.'],
        ];
    }

    public function test_inertia_navigation_receives_the_same_edition_and_threads_contract(): void
    {
        $initialPage = $this->get(route('voyage', ['edition' => 'php']))->assertOk()->viewData('page');

        $response = $this->get(route('voyage', ['edition' => 'php']), [
            'X-Inertia' => 'true',
            'X-Inertia-Version' => $initialPage['version'],
        ]);

        $response->assertOk()
            ->assertHeader('X-Inertia', 'true')
            ->assertJsonPath('component', 'Voyage')
            ->assertJsonPath('props.edition', 'php')
            ->assertJsonPath('props.threads', []);
    }
}
