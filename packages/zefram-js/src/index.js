const normalizePath = (path) => new URL(path, 'https://zefram.local').pathname.replace(/\/+$/, '') || '/';
const escapePattern = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function compileRoute(path) {
    const keys = [];
    const pattern = path.split('/').map((segment) => {
        if (segment.startsWith(':') && segment.length > 1) {
            keys.push(segment.slice(1));
            return '([^/]+)';
        }

        return escapePattern(segment);
    }).join('/');

    return { keys, expression: new RegExp(`^${pattern}$`), methods: new Map() };
}

/**
 * Raised for input a person can correct. Route handlers turn it into a 422 response.
 */
export class ValidationError extends Error {
    constructor(message) {
        super(message);
        this.name = 'ValidationError';
    }
}

export function createRouter() {
    const routes = new Map();

    const router = {
        get(path, handler) {
            return register('GET', path, handler);
        },
        post(path, handler) {
            return register('POST', path, handler);
        },
        async handle(request) {
            const path = normalizePath(request.url);

            for (const route of routes.values()) {
                const match = route.expression.exec(path);

                if (!match) {
                    continue;
                }

                const handler = route.methods.get(request.method);

                if (!handler) {
                    return Response.json({ message: 'Method not allowed.' }, {
                        status: 405,
                        headers: { Allow: [...route.methods.keys()].join(', ') },
                    });
                }

                const params = Object.fromEntries(route.keys.map((key, index) => [key, decodeURIComponent(match[index + 1])]));
                const response = await handler(request, params);

                if (!(response instanceof Response)) {
                    throw new TypeError('Route handlers must return a Response.');
                }

                return response;
            }

            return Response.json({ message: 'Not found.' }, { status: 404 });
        },
    };

    function register(method, path, handler) {
        if (typeof handler !== 'function') {
            throw new TypeError('Route handlers must be functions.');
        }

        const normalizedPath = normalizePath(path);
        const route = routes.get(normalizedPath) ?? compileRoute(normalizedPath);
        route.methods.set(method, handler);
        routes.set(normalizedPath, route);

        return router;
    }

    return router;
}

export function validateText(value, { label = 'Text', maxLength = 200 } = {}) {
    const text = typeof value === 'string' ? value.trim() : '';

    if (text.length === 0) {
        return { value: text, error: `${label} is required.` };
    }

    if (Array.from(text).length > maxLength) {
        return { value: text, error: `${label} must be ${maxLength.toLocaleString('en-US')} characters or fewer.` };
    }

    return { value: text, error: null };
}

export const forumLimits = Object.freeze({
    author: 40,
    title: 120,
    body: 5000,
    comment: 2000,
    replyDepth: 3,
});

function requireText(value, label, maxLength) {
    const validation = validateText(value, { label, maxLength });

    if (validation.error) {
        throw new ValidationError(validation.error);
    }

    return validation.value;
}

const isRecord = (value) => value !== null && typeof value === 'object';
const isThread = (thread) => isRecord(thread)
    && typeof thread.id === 'string'
    && typeof thread.title === 'string'
    && typeof thread.body === 'string'
    && typeof thread.author === 'string'
    && typeof thread.createdAt === 'string'
    && typeof thread.lastActivityAt === 'string';
const isComment = (comment) => isRecord(comment)
    && typeof comment.id === 'string'
    && typeof comment.threadId === 'string'
    && (comment.parentId === null || typeof comment.parentId === 'string')
    && Number.isInteger(comment.depth)
    && typeof comment.body === 'string'
    && typeof comment.author === 'string'
    && typeof comment.createdAt === 'string';

/**
 * Keeps forum threads and their comment trees in a Storage-compatible adapter, such as localStorage.
 * Everything in a browser store belongs to the person using that browser, so every post is marked mine.
 */
export function createForumStore({ storage, key = 'zefram.forum' }) {
    if (typeof storage?.getItem !== 'function' || typeof storage?.setItem !== 'function') {
        throw new TypeError('A Storage-compatible adapter is required.');
    }

    function read() {
        const stored = storage.getItem(key);

        if (stored === null) {
            return { threads: [], comments: [] };
        }

        let data;

        try {
            data = JSON.parse(stored);
        } catch {
            return { threads: [], comments: [] };
        }

        const threads = Array.isArray(data?.threads) ? data.threads.filter(isThread) : [];
        const threadIds = new Set(threads.map((thread) => thread.id));
        const comments = Array.isArray(data?.comments)
            ? data.comments.filter((comment) => isComment(comment) && threadIds.has(comment.threadId))
            : [];

        return { threads, comments };
    }

    function write(data) {
        storage.setItem(key, JSON.stringify(data));
    }

    function replyTree(comments, parentId) {
        return comments
            .filter((comment) => comment.parentId === parentId)
            .map((comment) => ({
                id: comment.id,
                body: comment.body,
                author: comment.author,
                mine: true,
                createdAt: comment.createdAt,
                replies: replyTree(comments, comment.id),
            }));
    }

    function all() {
        const { threads, comments } = read();

        return threads
            .map((thread, position) => ({ thread, position }))
            .sort((first, second) => second.thread.lastActivityAt.localeCompare(first.thread.lastActivityAt)
                || second.position - first.position)
            .map(({ thread }) => {
                const threadComments = comments.filter((comment) => comment.threadId === thread.id);

                return {
                    ...thread,
                    mine: true,
                    commentCount: threadComments.length,
                    comments: replyTree(threadComments, null),
                };
            });
    }

    return {
        all,
        startThread({ author, title, body } = {}) {
            const post = {
                title: requireText(title, 'Title', forumLimits.title),
                body: requireText(body, 'Post', forumLimits.body),
                author: requireText(author, 'Name', forumLimits.author),
            };
            const createdAt = new Date().toISOString();
            const thread = { id: globalThis.crypto.randomUUID(), ...post, createdAt, lastActivityAt: createdAt };
            const data = read();
            write({ ...data, threads: [...data.threads, thread] });

            return thread;
        },
        comment({ threadId, parentId = null, author, body } = {}) {
            const data = read();
            const thread = data.threads.find((candidate) => candidate.id === threadId);

            if (!thread) {
                throw new ValidationError('That thread no longer exists.');
            }

            const parent = parentId === null || parentId === undefined
                ? null
                : data.comments.find((candidate) => candidate.id === parentId && candidate.threadId === threadId);

            if (parentId !== null && parentId !== undefined && !parent) {
                throw new ValidationError('Reply to a comment in this thread.');
            }

            if (parent && parent.depth >= forumLimits.replyDepth) {
                throw new ValidationError('This conversation is nested as deeply as it goes. Reply further up the thread.');
            }

            const post = {
                body: requireText(body, 'Comment', forumLimits.comment),
                author: requireText(author, 'Name', forumLimits.author),
            };
            const comment = {
                id: globalThis.crypto.randomUUID(),
                threadId,
                parentId: parent?.id ?? null,
                depth: parent ? parent.depth + 1 : 0,
                ...post,
                createdAt: new Date().toISOString(),
            };
            write({
                threads: data.threads.map((candidate) => candidate.id === threadId
                    ? { ...candidate, lastActivityAt: comment.createdAt }
                    : candidate),
                comments: [...data.comments, comment],
            });

            return comment;
        },
    };
}
