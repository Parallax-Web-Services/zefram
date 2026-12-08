<?php

namespace Tests\Feature;

use App\Console\Commands\SlipstreamKit;
use Illuminate\Console\Command;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\Console\Tester\CommandTester;
use Symfony\Component\Process\Process;
use Tests\TestCase;

class SlipstreamKitTest extends TestCase
{
    use LazilyRefreshDatabase;

    private string $workspace;

    private Filesystem $files;

    /** @var list<callable(string): void> */
    private array $autoloaders = [];

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();
        $this->files = new Filesystem;
        $this->workspace = sys_get_temp_dir().'/zefram-slipstream-'.Str::uuid();
        $this->files->ensureDirectoryExists($this->workspace);
        $this->files->copyDirectory(base_path('stubs/slipstream/forum'), $this->workspace.'/stubs/slipstream/forum');
        $this->travelTo('2026-10-11 12:00:00');
    }

    protected function tearDown(): void
    {
        foreach ($this->autoloaders as $autoload) {
            spl_autoload_unregister($autoload);
        }

        $this->files->deleteDirectory($this->workspace);

        parent::tearDown();
    }

    public function test_the_default_kit_creates_an_editable_browser_feature_and_page(): void
    {
        $command = $this->generate(['kit' => 'forum', 'name' => 'Community']);

        $this->assertSame(Command::SUCCESS, $command->getStatusCode());
        $this->assertFileExists($this->workspace.'/modules/community/resources/js/ForumApp.jsx');
        $this->assertFileExists($this->workspace.'/modules/community/resources/js/browser.js');
        $this->assertFileExists($this->workspace.'/modules/community/resources/js/Pages/Community.jsx');
        $this->assertFileDoesNotExist($this->workspace.'/bootstrap/providers.php');
        $this->assertFileDoesNotExist($this->workspace.'/composer.json');
        $this->assertDirectoryDoesNotExist($this->workspace.'/app');
        $this->assertDirectoryDoesNotExist($this->workspace.'/resources');
        $this->assertStringContainsString('"Community\\\\": "modules/community/src/",', $command->getDisplay());
        $this->assertStringContainsString('Run composer dump-autoload.', $command->getDisplay());
        $this->assertDirectoryDoesNotExist($this->workspace.'/modules/community/database');
        $this->assertStringContainsString('Community\\Providers\\CommunityServiceProvider::class', $command->getDisplay());
        $this->assertStringContainsString('Run npm run build.', $command->getDisplay());
        $this->assertStringContainsString('Visit /community. Threads stay in this browser.', $command->getDisplay());
        $this->assertStringNotContainsString('Run php artisan migrate.', $command->getDisplay());
        $this->loadModule('Community');

        $this->get('/community')->assertOk()->assertInertia(fn (Assert $page): Assert => $page->component('community/Community', false));
        $this->post('/community/threads', ['title' => 'A browser thread'])->assertNotFound();
    }

    public function test_generated_jsx_compiles_and_browser_threads_use_the_module_storage_key(): void
    {
        $this->generate(['kit' => 'forum', 'name' => 'BuildLounge']);
        $this->generate(['kit' => 'forum', 'name' => 'ServerLounge', '--edition' => 'php']);
        $this->files->ensureDirectoryExists($this->workspace.'/resources/js/Components');
        $this->files->copy(base_path('resources/js/Components/Slipstream.jsx'), $this->workspace.'/resources/js/Components/Slipstream.jsx');
        $this->files->copyDirectory(base_path('packages/zefram-js'), $this->workspace.'/packages/zefram-js');
        $process = new Process([
            'node', '--input-type=module', '-e', <<<'JS'
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

const directory = process.argv[1];
await build({
    configFile: false,
    root: process.cwd(),
    logLevel: 'silent',
    build: {
        write: false,
        lib: {
            entry: [
                directory + '/modules/build-lounge/resources/js/Pages/BuildLounge.jsx',
                directory + '/modules/server-lounge/resources/js/Pages/ServerLounge.jsx',
            ],
            formats: ['es'],
        },
        rolldownOptions: { external: ['react', 'react/jsx-runtime', '@inertiajs/react'] },
    },
});

const { createBrowserForum } = await import(pathToFileURL(directory + '/modules/build-lounge/resources/js/browser.js'));

const values = new Map();
const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
const forum = createBrowserForum({ storage });
assert.deepEqual(forum.all(), []);
const started = await forum.post({ title: '  Opening night  ', body: 'Who is coming?', author: 'Ada' });
assert.equal(started.error, null);
assert.equal(started.threads[0].title, 'Opening night');
const commented = await forum.reply({ threadId: started.threads[0].id, body: 'Me!', author: 'Grace' });
const replied = await forum.reply({ threadId: started.threads[0].id, parentId: commented.threads[0].comments[0].id, body: 'Great', author: 'Ada' });
assert.equal(replied.threads[0].comments[0].replies[0].body, 'Great');
assert.ok(values.has('zefram.modules.build-lounge.forum'));
assert.equal(createBrowserForum({ storage }).all()[0].commentCount, 2);
assert.deepEqual(await forum.post({ title: '   ', body: 'Body', author: 'Ada' }), { error: 'Title is required.' });
assert.equal(forum.all().length, 1);
assert.deepEqual(createBrowserForum({ storage, key: 'another.module.forum' }).all(), []);
const blockedWrite = createBrowserForum({ storage: { getItem: (key) => storage.getItem(key), setItem() { throw new Error('Storage full'); } } });
await assert.rejects(blockedWrite.post({ title: 'Another', body: 'Body', author: 'Ada' }), /Storage full/);
JS,
            $this->workspace,
        ], base_path());

        $process->run();

        $this->assertSame(0, $process->getExitCode(), $process->getErrorOutput());
    }

    public function test_a_php_kit_registers_its_migration_and_shares_threads_with_nested_replies(): void
    {
        $command = $this->generate(['kit' => 'forum', 'name' => 'ResearchLounge', '--edition' => 'php']);
        $this->preparePhpModule('ResearchLounge');
        $sessionId = str_repeat('a', 40);
        $this->withCookie(config('session.cookie'), str_repeat('b', 40));
        $this->post('/research-lounge/threads', ['author' => 'Grace', 'title' => 'Another visitor', 'body' => 'Hello'])->assertRedirect('/research-lounge');
        $this->withCookie(config('session.cookie'), $sessionId);

        $response = $this->post('/research-lounge/threads', [
            'author' => '  Ada  ',
            'title' => '  My research  ',
            'body' => 'Findings inside.',
            'session_id' => str_repeat('c', 40),
        ]);
        $thread = DB::table('research_lounge_threads')->where('title', 'My research')->sole();
        $this->post('/research-lounge/threads/'.$thread->id.'/comments', ['author' => 'Ada', 'body' => 'A comment'])->assertRedirect('/research-lounge');
        $comment = DB::table('research_lounge_comments')->sole();
        $this->post('/research-lounge/threads/'.$thread->id.'/comments', ['author' => 'Ada', 'body' => 'A reply', 'parent_id' => $comment->id])
            ->assertRedirect('/research-lounge')
            ->assertSessionHasNoErrors();

        $response->assertRedirect('/research-lounge')->assertSessionHasNoErrors();
        $this->assertSame(Command::SUCCESS, $command->getStatusCode());
        $this->assertStringContainsString('Run php artisan migrate.', $command->getDisplay());
        $this->assertSame($sessionId, $thread->session_id);
        $this->assertDatabaseCount('research_lounge_threads', 2);
        $this->get('/research-lounge')->assertOk()->assertInertia(fn (Assert $page): Assert => $page
            ->component('research-lounge/ResearchLounge', false)
            ->has('threads', 2)
            ->where('threads.0.title', 'My research')
            ->where('threads.0.author', 'Ada')
            ->where('threads.0.mine', true)
            ->where('threads.0.commentCount', 2)
            ->where('threads.0.comments.0.replies.0.body', 'A reply')
            ->where('threads.0.createdAt', '2026-10-11T12:00:00.000000Z')
            ->missing('threads.0.session_id')
            ->where('threads.1.title', 'Another visitor')
            ->where('threads.1.mine', false)
            ->where('threadsUrl', route('research-lounge.threads.store'))
        );
    }

    public function test_generated_php_forums_stop_replies_at_the_maximum_depth(): void
    {
        $this->generate(['kit' => 'forum', 'name' => 'DeepLounge', '--edition' => 'php']);
        $this->preparePhpModule('DeepLounge');
        $this->post('/deep-lounge/threads', ['author' => 'Ada', 'title' => 'Deep', 'body' => 'Dive in.']);
        $threadId = DB::table('deep_lounge_threads')->value('id');
        $parentId = null;

        for ($depth = 0; $depth <= 3; $depth++) {
            $this->post('/deep-lounge/threads/'.$threadId.'/comments', ['author' => 'Ada', 'body' => 'Depth '.$depth, 'parent_id' => $parentId])
                ->assertSessionHasNoErrors();
            $parentId = DB::table('deep_lounge_comments')->where('body', 'Depth '.$depth)->value('id');
        }

        $response = $this->from('/deep-lounge')->post('/deep-lounge/threads/'.$threadId.'/comments', [
            'author' => 'Ada', 'body' => 'Too deep', 'parent_id' => $parentId,
        ]);

        $response->assertRedirect('/deep-lounge')->assertSessionHasErrors(['parent_id']);
        $this->assertDatabaseCount('deep_lounge_comments', 4);
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    #[DataProvider('invalidThreads')]
    public function test_generated_php_forums_reject_invalid_threads_without_saving(
        string $name,
        string $slug,
        string $table,
        array $payload,
        string $message,
    ): void {
        $this->generate(['kit' => 'forum', 'name' => $name, '--edition' => 'php']);
        $this->preparePhpModule($name);

        $response = $this->from('/'.$slug)->post('/'.$slug.'/threads', ['author' => 'Ada', 'body' => 'A post', ...$payload]);

        $response->assertRedirect('/'.$slug)->assertSessionHasErrors(['title' => $message]);
        $this->assertDatabaseEmpty($table);
    }

    public function test_generated_php_forums_accept_the_120_character_title_boundary(): void
    {
        $this->generate(['kit' => 'forum', 'name' => 'BoundaryLounge', '--edition' => 'php']);
        $this->preparePhpModule('BoundaryLounge');

        $response = $this->post('/boundary-lounge/threads', ['author' => 'Ada', 'title' => str_repeat('a', 120), 'body' => 'A post']);

        $response->assertRedirect('/boundary-lounge')->assertSessionHasNoErrors();
        $this->assertDatabaseHas('boundary_lounge_threads', ['title' => str_repeat('a', 120)]);
    }

    #[DataProvider('invalidArguments')]
    public function test_invalid_arguments_are_rejected_before_any_files_are_written(array $arguments, string $message): void
    {
        $command = $this->generate($arguments);

        $this->assertSame(Command::INVALID, $command->getStatusCode());
        $this->assertStringContainsString($message, $command->getDisplay());
        $this->assertDirectoryDoesNotExist($this->workspace.'/app');
        $this->assertDirectoryDoesNotExist($this->workspace.'/resources');
        $this->assertDirectoryDoesNotExist($this->workspace.'/modules');
    }

    public function test_a_collision_preserves_existing_code_and_writes_nothing_else(): void
    {
        $path = $this->workspace.'/modules/ideas/resources/js/Pages/Ideas.jsx';
        $this->files->ensureDirectoryExists(dirname($path));
        $this->files->put($path, 'My hand-written page');

        $command = $this->generate(['kit' => 'forum', 'name' => 'Ideas']);

        $this->assertSame(Command::FAILURE, $command->getStatusCode());
        $this->assertSame('My hand-written page', $this->files->get($path));
        $this->assertFileDoesNotExist($this->workspace.'/modules/ideas/resources/js/ForumApp.jsx');
        $this->assertFileDoesNotExist($this->workspace.'/modules/ideas/src/Providers/IdeasServiceProvider.php');
        $this->assertStringContainsString('No files were written.', $command->getDisplay());
    }

    public function test_module_names_cannot_collide_with_different_capitalization(): void
    {
        $path = $this->workspace.'/modules/ideas/src/Providers/IdeasServiceProvider.php';
        $this->files->ensureDirectoryExists(dirname($path));
        $this->files->put($path, 'My existing provider');

        $command = $this->generate(['kit' => 'forum', 'name' => 'IDEAS']);

        $this->assertSame(Command::FAILURE, $command->getStatusCode());
        $this->assertSame('My existing provider', $this->files->get($path));
        $this->assertDirectoryDoesNotExist($this->workspace.'/resources');
        $this->assertDirectoryDoesNotExist($this->workspace.'/modules/i-d-e-a-s');
        $this->assertStringContainsString('module names are case-insensitive', $command->getDisplay());
    }

    public function test_a_blocked_parent_directory_is_rejected_before_writing(): void
    {
        $this->files->put($this->workspace.'/modules', 'An existing file');

        $command = $this->generate(['kit' => 'forum', 'name' => 'Ideas']);

        $this->assertSame(Command::FAILURE, $command->getStatusCode());
        $this->assertSame('An existing file', $this->files->get($this->workspace.'/modules'));
        $this->assertDirectoryDoesNotExist($this->workspace.'/resources');
    }

    public function test_module_directory_slugs_are_case_insensitive(): void
    {
        $this->files->ensureDirectoryExists($this->workspace.'/modules/IDEAS');

        $command = $this->generate(['kit' => 'forum', 'name' => 'Ideas']);

        $this->assertSame(Command::FAILURE, $command->getStatusCode());
        $this->assertDirectoryDoesNotExist($this->workspace.'/modules/ideas');
        $this->assertSame([], $this->files->allFiles($this->workspace.'/modules/IDEAS'));
    }

    public function test_a_module_directory_symlink_is_not_followed(): void
    {
        $outside = $this->workspace.'/outside';
        $this->files->ensureDirectoryExists($outside);
        symlink($outside, $this->workspace.'/modules');

        $command = $this->generate(['kit' => 'forum', 'name' => 'Ideas']);

        $this->assertSame(Command::FAILURE, $command->getStatusCode());
        $this->assertSame([], $this->files->allFiles($outside));
        $this->assertStringContainsString('No files were written.', $command->getDisplay());
    }

    /**
     * @return array<string, array{string, string, string, array<string, mixed>, string}>
     */
    public static function invalidThreads(): array
    {
        return [
            'missing' => ['MissingLounge', 'missing-lounge', 'missing_lounge_threads', [], 'Give your thread a title.'],
            'blank' => ['BlankLounge', 'blank-lounge', 'blank_lounge_threads', ['title' => '   '], 'Give your thread a title.'],
            'non-text' => ['NontextLounge', 'nontext-lounge', 'nontext_lounge_threads', ['title' => ['invalid']], 'Your thread title must be text.'],
            'too long' => ['LongLounge', 'long-lounge', 'long_lounge_threads', ['title' => str_repeat('a', 121)], 'Keep your thread title to 120 characters or fewer.'],
        ];
    }

    /**
     * @return array<string, array{array<string, string>, string}>
     */
    public static function invalidArguments(): array
    {
        return [
            'unknown kit' => [['kit' => 'chat', 'name' => 'Ideas'], 'Unknown kit.'],
            'unknown edition' => [['kit' => 'forum', 'name' => 'Community', '--edition' => 'go'], 'Choose --edition=js or --edition=php.'],
            'traversal' => [['kit' => 'forum', 'name' => '../Ideas'], 'Use a PascalCase module name'],
            'namespace' => [['kit' => 'forum', 'name' => 'App\\Ideas'], 'Use a PascalCase module name'],
            'lowercase' => [['kit' => 'forum', 'name' => 'ideas'], 'Use a PascalCase module name'],
            'reserved App namespace' => [['kit' => 'forum', 'name' => 'App'], 'reserved PHP namespaces'],
            'reserved case-insensitive App namespace' => [['kit' => 'forum', 'name' => 'APP'], 'reserved PHP namespaces'],
            'reserved Database namespace' => [['kit' => 'forum', 'name' => 'Database'], 'reserved PHP namespaces'],
            'reserved Tests namespace' => [['kit' => 'forum', 'name' => 'Tests'], 'reserved PHP namespaces'],
            'trailing newline' => [['kit' => 'forum', 'name' => "Ideas\n"], 'Use a PascalCase module name'],
            'code injection' => [['kit' => 'forum', 'name' => "Ideas';exit;"], 'Use a PascalCase module name'],
        ];
    }

    /**
     * @param  array<string, string>  $arguments
     */
    private function generate(array $arguments): CommandTester
    {
        $command = new SlipstreamKit;
        $application = new Application($this->workspace);
        $application->instance('files', $this->files);
        $command->setLaravel($application);
        $tester = new CommandTester($command);
        try {
            $tester->execute($arguments);
        } finally {
            Application::setInstance($this->app);
        }

        return $tester;
    }

    private function preparePhpModule(string $name): void
    {
        DB::select('select 1');
        $this->loadModule($name);
        $path = $this->workspace.'/modules/'.Str::kebab($name).'/database/migrations';
        $this->assertContains($path, $this->app['migrator']->paths());
        $migration = require $this->files->glob($path.'/*.php')[0];
        $migration->up();
    }

    private function loadModule(string $name): void
    {
        $prefix = $name.'\\';
        $path = $this->workspace.'/modules/'.Str::kebab($name).'/src/';
        $autoload = static function (string $class) use ($prefix, $path): void {
            if (str_starts_with($class, $prefix)) {
                require $path.str_replace('\\', '/', substr($class, strlen($prefix))).'.php';
            }
        };
        spl_autoload_register($autoload);
        $this->autoloaders[] = $autoload;
        $this->app->register($prefix.'Providers\\'.$name.'ServiceProvider');
        $this->app['router']->getRoutes()->refreshNameLookups();
    }
}
