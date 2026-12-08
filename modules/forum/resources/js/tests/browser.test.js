import assert from 'node:assert/strict';
import test from 'node:test';
import { createBrowserForum } from '../browser.js';

function memoryStorage() {
    const values = new Map();
    return {
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value),
    };
}

test('a browser thread and its replies are readable by another consumer of the same key', async () => {
    const storage = memoryStorage();
    const forum = createBrowserForum({ storage, key: 'shared' });

    const started = await forum.post({ title: '  Launch plans  ', body: 'Who is in?', author: 'Ada' });
    const [thread] = started.threads;
    const commented = await forum.reply({ threadId: thread.id, body: 'Count me in.', author: 'Grace' });
    const comment = commented.threads[0].comments[0];
    const replied = await forum.reply({ threadId: thread.id, parentId: comment.id, body: 'Great.', author: 'Ada' });

    assert.equal(started.error, null);
    assert.equal(thread.title, 'Launch plans');
    assert.equal(replied.threads[0].commentCount, 2);
    assert.equal(replied.threads[0].comments[0].replies[0].body, 'Great.');
    assert.deepEqual(createBrowserForum({ storage, key: 'shared' }).all(), replied.threads);
    assert.deepEqual(createBrowserForum({ storage, key: 'other' }).all(), []);
});

test('invalid browser posts return a field error without saving', async () => {
    const forum = createBrowserForum({ storage: memoryStorage() });

    assert.deepEqual(await forum.post({ title: ' ', body: 'Body', author: 'Ada' }), { error: 'Title is required.' });
    assert.deepEqual(await forum.post({ title: 'Title', body: 'Body', author: 'a'.repeat(41) }), { error: 'Name must be 40 characters or fewer.' });
    assert.deepEqual(await forum.reply({ threadId: 'missing', body: 'Hello', author: 'Ada' }), { error: 'That thread no longer exists.' });
    assert.deepEqual(forum.all(), []);
});

test('a browser post surfaces storage failure so the caller can report it', async () => {
    const storage = memoryStorage();
    storage.setItem = () => { throw new Error('Storage is full.'); };
    const forum = createBrowserForum({ storage });

    await assert.rejects(forum.post({ title: 'Title', body: 'Body', author: 'Ada' }), /Storage is full/);
    assert.deepEqual(forum.all(), []);
});
