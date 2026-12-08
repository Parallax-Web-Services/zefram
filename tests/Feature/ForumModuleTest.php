<?php

namespace Tests\Feature;

use Forum\Forum;
use Forum\Models\Comment;
use Forum\Models\Thread;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class ForumModuleTest extends TestCase
{
    use LazilyRefreshDatabase;

    private string $sessionId;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();
        $this->withCredentials();
        $this->travelTo('2026-12-08 12:00:00');
        $this->sessionId = str_repeat('a', 40);
        $this->withCookie(config('session.cookie'), $this->sessionId);
    }

    public function test_the_forum_starts_in_the_browser_edition_without_loading_php_threads(): void
    {
        Thread::factory()->forSession($this->sessionId)->create();

        $response = $this->get(route('forum.index'));

        $response->assertOk()->assertInertia(fn (Assert $page): Assert => $page
            ->component('forum/Forum', false)
            ->where('edition', 'js')
            ->where('threads', [])
        );
    }

    public function test_the_php_forum_shows_threads_with_nested_replies_and_marks_the_visitors_posts(): void
    {
        $thread = Thread::factory()->forSession($this->sessionId)->create([
            'author' => 'Ada', 'title' => 'Ship a module this week?', 'body' => 'Who is in?',
        ]);
        $comment = Comment::factory()->for($thread)->create(['author' => 'Grace', 'body' => 'I am in.']);
        $reply = Comment::factory()->replyTo($comment)->forSession($this->sessionId)->create(['author' => 'Ada', 'body' => 'Great.']);

        $response = $this->get(route('forum.index', ['edition' => 'php']));

        $response->assertOk()->assertInertia(fn (Assert $page): Assert => $page
            ->component('forum/Forum', false)
            ->where('edition', 'php')
            ->where('threads', [[
                'id' => $thread->id,
                'title' => 'Ship a module this week?',
                'body' => 'Who is in?',
                'author' => 'Ada',
                'mine' => true,
                'createdAt' => '2026-12-08T12:00:00.000000Z',
                'lastActivityAt' => '2026-12-08T12:00:00.000000Z',
                'commentCount' => 2,
                'comments' => [[
                    'id' => $comment->id,
                    'body' => 'I am in.',
                    'author' => 'Grace',
                    'mine' => false,
                    'createdAt' => '2026-12-08T12:00:00.000000Z',
                    'replies' => [[
                        'id' => $reply->id,
                        'body' => 'Great.',
                        'author' => 'Ada',
                        'mine' => true,
                        'createdAt' => '2026-12-08T12:00:00.000000Z',
                        'replies' => [],
                    ]],
                ]],
            ]])
        );
    }

    public function test_starting_a_thread_trims_input_and_ignores_client_supplied_ownership(): void
    {
        $response = $this->postJson(route('forum.threads.store'), [
            'author' => '  Ada  ',
            'title' => '  Ship a module this week?  ',
            'body' => '  Who is in?  ',
            'session_id' => str_repeat('b', 40),
        ]);

        $thread = Thread::query()->sole();
        $response->assertCreated()
            ->assertJsonPath('threads.0.id', $thread->id)
            ->assertJsonPath('threads.0.title', 'Ship a module this week?')
            ->assertJsonPath('threads.0.body', 'Who is in?')
            ->assertJsonPath('threads.0.author', 'Ada')
            ->assertJsonPath('threads.0.mine', true)
            ->assertJsonMissingPath('threads.0.session_id');
        $this->assertSame($this->sessionId, $thread->session_id);
    }

    public function test_a_new_comment_moves_its_thread_to_the_top_of_the_forum(): void
    {
        $older = Thread::factory()->create(['title' => 'Older thread']);
        $this->travel(1)->hours();
        Thread::factory()->create(['title' => 'Newer thread']);
        $this->travel(1)->hours();

        $response = $this->postJson(route('forum.comments.store', $older), ['author' => 'Grace', 'body' => 'Bumping this.']);

        $response->assertCreated()
            ->assertJsonPath('threads.0.title', 'Older thread')
            ->assertJsonPath('threads.0.lastActivityAt', '2026-12-08T14:00:00.000000Z')
            ->assertJsonPath('threads.0.commentCount', 1)
            ->assertJsonPath('threads.1.title', 'Newer thread');
    }

    public function test_a_reply_nests_under_its_parent_comment(): void
    {
        $comment = Comment::factory()->create();

        $response = $this->postJson(route('forum.comments.store', $comment->thread_id), [
            'author' => 'Ada',
            'body' => 'Replying to you.',
            'parent_id' => $comment->id,
        ]);

        $response->assertCreated()
            ->assertJsonCount(1, 'threads.0.comments')
            ->assertJsonPath('threads.0.comments.0.replies.0.body', 'Replying to you.');
        $this->assertDatabaseHas('forum_comments', ['parent_id' => $comment->id, 'depth' => 1, 'session_id' => $this->sessionId]);
    }

    public function test_replies_stop_at_the_maximum_depth(): void
    {
        $comment = Comment::factory()->create();

        for ($depth = 1; $depth <= Forum::MAX_REPLY_DEPTH; $depth++) {
            $comment = Comment::factory()->replyTo($comment)->create();
        }

        $response = $this->postJson(route('forum.comments.store', $comment->thread_id), [
            'author' => 'Ada',
            'body' => 'One level too deep.',
            'parent_id' => $comment->id,
        ]);

        $response->assertUnprocessable()->assertJsonValidationErrors([
            'parent_id' => 'This conversation is nested as deeply as it goes. Reply further up the thread.',
        ]);
        $this->assertDatabaseMissing('forum_comments', ['body' => 'One level too deep.']);
    }

    public function test_a_reply_cannot_attach_to_a_comment_from_another_thread(): void
    {
        $thread = Thread::factory()->create();
        $elsewhere = Comment::factory()->create();

        $response = $this->postJson(route('forum.comments.store', $thread), [
            'author' => 'Ada',
            'body' => 'Wrong thread.',
            'parent_id' => $elsewhere->id,
        ]);

        $response->assertUnprocessable()->assertJsonValidationErrors(['parent_id' => 'Reply to a comment in this thread.']);
        $this->assertDatabaseCount('forum_comments', 1);
    }

    public function test_commenting_on_a_missing_thread_returns_404(): void
    {
        $this->postJson(route('forum.comments.store', 999), ['author' => 'Ada', 'body' => 'Hello?'])->assertNotFound();
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    #[DataProvider('invalidThreads')]
    public function test_invalid_threads_return_422_with_a_helpful_error_without_saving(array $payload, string $field, string $message): void
    {
        $response = $this->postJson(route('forum.threads.store'), [
            'author' => 'Ada', 'title' => 'A title', 'body' => 'A body', ...$payload,
        ]);

        $response->assertUnprocessable()->assertJsonValidationErrors([$field => $message]);
        $this->assertDatabaseEmpty('forum_threads');
    }

    /**
     * @return array<string, array{array<string, mixed>, string, string}>
     */
    public static function invalidThreads(): array
    {
        return [
            'blank title' => [['title' => '   '], 'title', 'Give your thread a title.'],
            'non-text title' => [['title' => ['wrong shape']], 'title', 'Your thread title must be text.'],
            'long title' => [['title' => str_repeat('a', 121)], 'title', 'Keep your thread title to 120 characters or fewer.'],
            'blank body' => [['body' => ''], 'body', 'Write something to start the conversation.'],
            'long body' => [['body' => str_repeat('a', 5001)], 'body', 'Keep your post to 5,000 characters or fewer.'],
            'missing author' => [['author' => null], 'author', 'Add the name you want to post as.'],
            'long author' => [['author' => str_repeat('a', 41)], 'author', 'Keep your name to 40 characters or fewer.'],
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    #[DataProvider('invalidComments')]
    public function test_invalid_comments_return_422_with_a_helpful_error_without_saving(array $payload, string $field, string $message): void
    {
        $thread = Thread::factory()->create();

        $response = $this->postJson(route('forum.comments.store', $thread), ['author' => 'Ada', 'body' => 'A comment', ...$payload]);

        $response->assertUnprocessable()->assertJsonValidationErrors([$field => $message]);
        $this->assertDatabaseEmpty('forum_comments');
    }

    /**
     * @return array<string, array{array<string, mixed>, string, string}>
     */
    public static function invalidComments(): array
    {
        return [
            'blank body' => [['body' => '  '], 'body', 'Write a comment before posting.'],
            'long body' => [['body' => str_repeat('a', 2001)], 'body', 'Keep your comment to 2,000 characters or fewer.'],
            'non-text author' => [['author' => ['wrong shape']], 'author', 'Your name must be text.'],
            'unknown parent' => [['parent_id' => 999], 'parent_id', 'Reply to a comment in this thread.'],
            'non-integer parent' => [['parent_id' => 'first'], 'parent_id', 'Reply to a comment in this thread.'],
        ];
    }

    /**
     * @param  array<string, string>  $headers
     */
    #[DataProvider('browserHeaders')]
    public function test_browser_and_inertia_posts_redirect_to_the_php_forum(array $headers): void
    {
        $this->post(route('forum.threads.store'), ['author' => 'Ada', 'title' => 'From a form', 'body' => 'Posted.'], $headers)
            ->assertRedirectToRoute('forum.index', ['edition' => 'php'])
            ->assertSessionHasNoErrors();

        $this->post(route('forum.comments.store', Thread::query()->sole()), ['author' => 'Ada', 'body' => 'Commented.'], $headers)
            ->assertRedirectToRoute('forum.index', ['edition' => 'php'])
            ->assertSessionHasNoErrors();
        $this->assertDatabaseHas('forum_comments', ['body' => 'Commented.', 'session_id' => $this->sessionId]);
    }

    /**
     * @return array<string, array{array<string, string>}>
     */
    public static function browserHeaders(): array
    {
        return [
            'browser form' => [[]],
            'Inertia request' => [['X-Inertia' => 'true', 'Accept' => 'application/json']],
        ];
    }

    public function test_the_forum_shows_only_the_most_recently_active_threads(): void
    {
        Thread::factory()->create(['title' => 'Oldest thread']);
        $this->travel(1)->minutes();
        Thread::factory()->count(Forum::THREAD_LIMIT)->create();

        $threads = app(Forum::class)->threads($this->sessionId);

        $this->assertCount(Forum::THREAD_LIMIT, $threads);
        $this->assertNotContains('Oldest thread', array_column($threads, 'title'));
    }
}
