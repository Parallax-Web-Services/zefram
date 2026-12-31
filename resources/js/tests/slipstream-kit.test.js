import assert from 'node:assert/strict';
import test from 'node:test';
import { createKitPlan, docsUrl } from '../slipstream-kit.js';

test('a JS kit plan keeps its source in one root module and registers its namespace', () => {
    const plan = createKitPlan('Community', 'js');

    assert.equal(plan.error, null);
    assert.equal(plan.command, 'slipstream kit forum Community --edition=js');
    assert.equal(plan.providerLine, 'Community\\Providers\\CommunityServiceProvider::class,');
    assert.equal(plan.autoloadLine, '"Community\\\\": "modules/community/src/",');
    assert.equal(plan.autoloadCommand, 'composer dump-autoload');
    assert.equal(plan.componentPath, 'modules/community/resources/js/ForumApp.jsx');
    assert.equal(plan.visitPath, '/community');
    assert.equal(plan.migrationCommand, null);
    assert.equal(plan.buildCommand, 'npm run build');
    assert.equal(plan.serveCommand, './aperture serve');
    assert.ok(plan.files.includes('modules/community/resources/js/browser.js'));
    assert.ok(plan.files.includes('modules/community/src/Providers/CommunityServiceProvider.php'));
    assert.ok(plan.files.includes('modules/community/routes/web.php'));
    assert.ok(plan.files.includes('modules/community/resources/js/Pages/Community.jsx'));
    assert.equal(plan.files.some((file) => file.includes('/database/')), false);
});

test('a PHP kit plan includes the database files and migration before building', () => {
    const plan = createKitPlan('BookClub', 'php');

    assert.equal(plan.command, 'slipstream kit forum BookClub --edition=php');
    assert.equal(plan.migrationCommand, 'php artisan migrate');
    assert.equal(plan.visitPath, '/book-club');
    assert.ok(plan.files.includes('modules/book-club/src/Forum.php'));
    assert.ok(plan.files.includes('modules/book-club/src/Models/Thread.php'));
    assert.ok(plan.files.includes('modules/book-club/src/Models/Comment.php'));
    assert.ok(plan.files.includes('modules/book-club/src/Http/Requests/StoreThreadRequest.php'));
    assert.ok(plan.files.includes('modules/book-club/src/Http/Requests/StoreCommentRequest.php'));
    assert.ok(plan.files.includes('modules/book-club/src/Http/Controllers/ForumController.php'));
    assert.ok(plan.files.includes('modules/book-club/database/migrations/{timestamp}_create_book_club_forum_tables.php'));
    assert.equal(plan.files.some((file) => file.endsWith('/browser.js')), false);
});

test('module route slugs match Laravel kebab case for capitals and numbers', () => {
    const examples = [
        ['MyIdeas', 'my-ideas'],
        ['API', 'a-p-i'],
        ['APIKeys', 'a-p-i-keys'],
        ['Ideas2Go', 'ideas2-go'],
        ['A', 'a'],
    ];

    for (const [name, slug] of examples) {
        assert.equal(createKitPlan(name).slug, slug);
    }
});

test('invalid names and reserved module namespaces produce no runnable command', () => {
    const invalid = ['', 'ideas', ' MyIdeas ', 'Ideas-List', 'Ideas_List', '1Ideas', 'Idées', '../Ideas', 'Ideas;echo hi', 'Ideas"$(id)', 'Ideas\n', 'Ideas\r', 'Ideas\r\n', 'Ideas\u2028', null, {}, 'Forum', 'FORUM', 'App', 'APP', 'Database', 'DATABASE', 'Tests', 'TESTS'];

    for (const name of invalid) {
        const plan = createKitPlan(name, 'js');

        assert.equal(typeof plan.error, 'string', String(name));
        assert.equal(plan.command, undefined, String(name));
        assert.equal(plan.providerLine, undefined, String(name));
        assert.equal(plan.autoloadLine, undefined, String(name));
        assert.equal(plan.autoloadCommand, undefined, String(name));
    }
});

test('an unsupported edition produces no runnable command', () => {
    const plan = createKitPlan('Ideas', 'python');

    assert.equal(plan.error, 'Choose the JS or PHP edition.');
    assert.equal(plan.command, undefined);
});

test('docs links preserve a module name and edition across Laravel and standalone pages', () => {
    assert.equal(docsUrl('slipstream-kits', { name: 'MyIdeas', edition: 'php' }), '/docs/slipstream-kits?edition=php&name=MyIdeas');
    assert.equal(docsUrl('modules', { name: 'MyIdeas', edition: 'js', standalone: true }), '?docs=modules&edition=js&name=MyIdeas');
    assert.equal(docsUrl('unknown', { edition: 'python' }), '/docs/getting-started?edition=js&name=Community');
});

test('a name in a docs link is encoded as query text instead of changing the destination', () => {
    const link = docsUrl('slipstream-kits', { name: 'Ideas&docs=evil#fragment' });

    assert.equal(link, '/docs/slipstream-kits?edition=js&name=Ideas%26docs%3Devil%23fragment');
});
