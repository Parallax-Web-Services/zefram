import { ValidationError, createForumStore, createRouter } from '../../../../packages/zefram-js/src/index.js';

const fields = (value) => (value !== null && typeof value === 'object' ? value : {});

/**
 * The browser edition of the forum. Requests go through the same routes as the PHP edition,
 * handled in the page by @zefram/js and saved to browser storage.
 */
export function createBrowserForum({ storage, key = 'zefram.modules.forum' }) {
    const store = createForumStore({ storage, key });

    function respond(save) {
        try {
            save();
        } catch (error) {
            if (error instanceof ValidationError) {
                return Response.json({ error: error.message }, { status: 422 });
            }

            throw error;
        }

        return Response.json({ threads: store.all(), error: null }, { status: 201 });
    }

    const router = createRouter()
        .post('/forum/threads', async (request) => {
            const post = fields(await request.json());

            return respond(() => store.startThread(post));
        })
        .post('/forum/threads/:thread/comments', async (request, { thread }) => {
            const post = fields(await request.json());

            return respond(() => store.comment({ ...post, threadId: thread }));
        });

    async function send(path, body) {
        const response = await router.handle(new Request(`https://zefram.local${path}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        }));

        return response.json();
    }

    return {
        all: store.all,
        post: ({ title, body, author } = {}) => send('/forum/threads', { title, body, author }),
        reply: ({ threadId, parentId = null, body, author } = {}) => send(
            `/forum/threads/${encodeURIComponent(String(threadId))}/comments`,
            { parentId, body, author },
        ),
    };
}
