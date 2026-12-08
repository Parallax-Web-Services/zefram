import assert from 'node:assert/strict';
import test from 'node:test';
import { ValidationError, createForumStore, createRouter, forumLimits, validateText } from '../src/index.js';

function memoryStorage() {
    const values = new Map();

    return {
        getItem(key) {
            return values.get(key) ?? null;
        },
        setItem(key, value) {
            values.set(key, value);
        },
    };
}

function fixedIds(context, ...ids) {
    const queue = [...ids];
    context.mock.method(globalThis.crypto, 'randomUUID', () => queue.shift());
}

test('dispatches an async route with the original request and normalizes URL paths', async () => {
    const router = createRouter().post('/forum/threads/', async (request) => {
        const { title } = await request.json();

        return Response.json({ title }, { status: 201 });
    });
    const request = new Request('https://zefram.local/forum/threads?preview=1', {
        method: 'POST',
        body: JSON.stringify({ title: 'First signal' }),
    });

    const response = await router.handle(request);

    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { title: 'First signal' });
});

test('passes decoded path parameters to the matching route', async () => {
    const router = createRouter()
        .post('/forum/threads/:thread/comments', (request, params) => Response.json(params))
        .post('/forum/threads', () => Response.json({ route: 'threads' }));

    const response = await router.handle(new Request('https://zefram.local/forum/threads/a%20b/comments', { method: 'POST' }));
    const literal = await router.handle(new Request('https://zefram.local/forum/threads', { method: 'POST' }));

    assert.deepEqual(await response.json(), { thread: 'a b' });
    assert.deepEqual(await literal.json(), { route: 'threads' });
});

test('returns 404 for an unknown path', async () => {
    const router = createRouter()
        .get('/forum', () => Response.json([]))
        .post('/forum/threads/:thread/comments', () => Response.json({}));

    const missing = await router.handle(new Request('https://zefram.local/missing'));
    const tooDeep = await router.handle(new Request('https://zefram.local/forum/threads/1/comments/2', { method: 'POST' }));

    assert.equal(missing.status, 404);
    assert.deepEqual(await missing.json(), { message: 'Not found.' });
    assert.equal(tooDeep.status, 404);
});

test('returns 405 and available methods for a known path with the wrong method', async () => {
    const router = createRouter()
        .get('/forum', () => Response.json([]))
        .post('/forum', () => Response.json({}));

    const response = await router.handle(new Request('https://zefram.local/forum', { method: 'DELETE' }));

    assert.equal(response.status, 405);
    assert.equal(response.headers.get('Allow'), 'GET, POST');
});

test('surfaces route handler failures and rejects a response without the Response contract', async () => {
    const router = createRouter()
        .get('/broken', () => { throw new Error('Fix the route.'); })
        .get('/invalid', () => ({ title: 'Missing Response.json' }));

    await assert.rejects(router.handle(new Request('https://zefram.local/broken')), /Fix the route\./);
    await assert.rejects(router.handle(new Request('https://zefram.local/invalid')), /Route handlers must return a Response\./);
    assert.throws(() => createRouter().get('/invalid', null), /Route handlers must be functions\./);
});

test('trims valid text and returns the field message for missing or oversized text', () => {
    assert.deepEqual(validateText('  First signal  '), { value: 'First signal', error: null });
    assert.deepEqual(validateText('   ', { label: 'Title' }), { value: '', error: 'Title is required.' });
    assert.deepEqual(validateText({ title: 'Signal' }, { label: 'Title' }), { value: '', error: 'Title is required.' });
    assert.deepEqual(validateText('Signal', { label: 'Title', maxLength: 5 }), {
        value: 'Signal', error: 'Title must be 5 characters or fewer.',
    });
    assert.equal(validateText('a'.repeat(5001), { label: 'Post', maxLength: 5000 }).error, 'Post must be 5,000 characters or fewer.');
    assert.equal(validateText('a'.repeat(200)).error, null);
    assert.equal(validateText('a'.repeat(201)).error, 'Text must be 200 characters or fewer.');
    assert.deepEqual([
        validateText('\u{1F680}'.repeat(200)).error,
        validateText('\u{1F680}'.repeat(201)).error,
    ], [null, 'Text must be 200 characters or fewer.']);
});

test('builds reply trees, counts comments, and bumps a thread when someone comments', (context) => {
    const storage = memoryStorage();
    const store = createForumStore({ storage, key: 'voyage' });
    fixedIds(context, 'older', 'newer', 'comment', 'reply');
    context.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-08T12:00:00Z').getTime() });

    store.startThread({ author: ' Ada ', title: ' Older thread ', body: ' First ' });
    context.mock.timers.tick(1000);
    store.startThread({ author: 'Grace', title: 'Newer thread', body: 'Second' });
    assert.deepEqual(store.all().map((thread) => thread.title), ['Newer thread', 'Older thread']);

    context.mock.timers.tick(1000);
    store.comment({ threadId: 'older', author: 'Grace', body: ' Bump ' });
    store.comment({ threadId: 'older', parentId: 'comment', author: 'Ada', body: 'Thanks' });

    const [older, newer] = createForumStore({ storage, key: 'voyage' }).all();
    assert.equal(newer.title, 'Newer thread');
    assert.deepEqual(older, {
        id: 'older',
        title: 'Older thread',
        body: 'First',
        author: 'Ada',
        createdAt: '2026-12-08T12:00:00.000Z',
        lastActivityAt: '2026-12-08T12:00:02.000Z',
        mine: true,
        commentCount: 2,
        comments: [{
            id: 'comment',
            body: 'Bump',
            author: 'Grace',
            mine: true,
            createdAt: '2026-12-08T12:00:02.000Z',
            replies: [{ id: 'reply', body: 'Thanks', author: 'Ada', mine: true, createdAt: '2026-12-08T12:00:02.000Z', replies: [] }],
        }],
    });
    assert.deepEqual(createForumStore({ storage, key: 'other' }).all(), []);
});

test('rejects invalid posts, unknown threads, foreign parents, and replies past the depth limit', (context) => {
    const storage = memoryStorage();
    const store = createForumStore({ storage });
    fixedIds(context, 'first', 'second', 'c0', 'c1', 'c2', 'c3', 'elsewhere');

    assert.throws(() => store.startThread({ author: 'Ada', title: '  ', body: 'Body' }), new ValidationError('Title is required.'));
    assert.throws(() => store.startThread({ author: 'Ada', title: 'a'.repeat(forumLimits.title + 1), body: 'Body' }), /Title must be 120 characters or fewer\./);
    assert.throws(() => store.startThread({ author: '', title: 'Title', body: 'Body' }), /Name is required\./);
    assert.equal(storage.getItem('zefram.forum'), null);

    store.startThread({ author: 'Ada', title: 'First', body: 'Body' });
    store.startThread({ author: 'Ada', title: 'Second', body: 'Body' });
    assert.throws(() => store.comment({ threadId: 'missing', author: 'Ada', body: 'Hello' }), /That thread no longer exists\./);
    assert.throws(() => store.comment({ threadId: 'first', author: 'Ada', body: 'a'.repeat(2001) }), /Comment must be 2,000 characters or fewer\./);

    let parentId = null;
    for (let depth = 0; depth <= forumLimits.replyDepth; depth++) {
        parentId = store.comment({ threadId: 'first', parentId, author: 'Ada', body: `Depth ${depth}` }).id;
    }
    assert.throws(() => store.comment({ threadId: 'first', parentId, author: 'Ada', body: 'Too deep' }), /nested as deeply as it goes/);

    store.comment({ threadId: 'second', author: 'Ada', body: 'Elsewhere' });
    assert.throws(() => store.comment({ threadId: 'first', parentId: 'elsewhere', author: 'Ada', body: 'Wrong thread' }), /Reply to a comment in this thread\./);
    assert.equal(store.all().find((thread) => thread.id === 'first').commentCount, forumLimits.replyDepth + 1);
});

test('surfaces unavailable storage instead of reporting it as a validation error', () => {
    const storage = memoryStorage();
    storage.setItem = () => { throw new Error('Storage quota exceeded.'); };
    const store = createForumStore({ storage });

    assert.throws(() => store.startThread({ author: 'Ada', title: 'Title', body: 'Body' }), (error) => !(error instanceof ValidationError) && /Storage quota exceeded\./.test(error.message));
    assert.throws(() => createForumStore({ storage: {} }), /A Storage-compatible adapter is required\./);
});

test('recovers from corrupt storage and omits invalid or orphaned records', () => {
    const storage = memoryStorage();
    const store = createForumStore({ storage });
    const thread = { id: 'kept', title: 'Kept', body: 'Body', author: 'Ada', createdAt: '2026-12-08T12:00:00.000Z', lastActivityAt: '2026-12-08T12:00:00.000Z' };
    const comment = { id: 'c', threadId: 'kept', parentId: null, depth: 0, body: 'Hi', author: 'Ada', createdAt: '2026-12-08T12:00:00.000Z' };
    storage.setItem('zefram.forum', 'broken JSON');

    assert.deepEqual(store.all(), []);

    storage.setItem('zefram.forum', JSON.stringify([thread]));
    assert.deepEqual(store.all(), []);

    storage.setItem('zefram.forum', JSON.stringify({
        threads: [null, { title: 'Missing fields' }, thread],
        comments: [comment, { ...comment, id: 'orphan', threadId: 'gone' }, { ...comment, id: 'bad', depth: 'deep' }],
    }));
    const [restored] = store.all();
    assert.equal(store.all().length, 1);
    assert.equal(restored.commentCount, 1);
    assert.equal(restored.comments[0].id, 'c');
});
