import React, { useState } from 'react';
import { Button, Card, Input, Textarea } from '../../../../resources/js/Components/Slipstream.jsx';

const MAX_REPLY_DEPTH = 3;
const relativeTime = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

function timeAgo(timestamp) {
    const seconds = Math.round((new Date(timestamp).getTime() - Date.now()) / 1000);
    const units = [['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60]];

    for (const [unit, size] of units) {
        if (Math.abs(seconds) >= size) {
            return relativeTime.format(Math.round(seconds / size), unit);
        }
    }

    return 'just now';
}

function Byline({ author, mine, timestamp }) {
    return (
        <p className="text-xs text-muted">
            <span className="font-medium text-brand-light">{author}</span>
            {mine && <span className="ml-1.5 rounded bg-brand/15 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-brand-light">you</span>}
            <span className="ml-1.5">· {timeAgo(timestamp)}</span>
        </p>
    );
}

function CommentForm({ label, submitLabel, onSubmit, onCancel }) {
    const [body, setBody] = useState('');
    const [saving, setSaving] = useState(false);

    async function submit(event) {
        event.preventDefault();
        setSaving(true);

        try {
            if (await onSubmit(body)) {
                setBody('');
            }
        } finally {
            setSaving(false);
        }
    }

    return (
        <form onSubmit={submit} className="space-y-3">
            <Textarea aria-label={label} value={body} onChange={(event) => setBody(event.target.value)} rows={3} placeholder="Add to the conversation" />
            <div className="flex gap-2">
                <Button type="submit" disabled={saving}>{saving ? 'Posting…' : submitLabel}</Button>
                {onCancel && <Button variant="secondary" onClick={onCancel}>Cancel</Button>}
            </div>
        </form>
    );
}

function Comment({ comment, depth, onReply }) {
    const [replying, setReplying] = useState(false);

    async function reply(body) {
        const saved = await onReply({ parentId: comment.id, body });

        if (saved) {
            setReplying(false);
        }

        return saved;
    }

    return (
        <li className="space-y-3">
            <div>
                <Byline author={comment.author} mine={comment.mine} timestamp={comment.createdAt} />
                <p className="mt-1.5 whitespace-pre-line text-sm leading-6 text-ink">{comment.body}</p>
                {depth < MAX_REPLY_DEPTH && !replying && (
                    <button type="button" onClick={() => setReplying(true)} className="mt-1.5 rounded text-xs text-brand-light hover:text-ink focus-visible:outline-2 focus-visible:outline-brand-light">Reply</button>
                )}
            </div>
            {replying && <CommentForm label={`Reply to ${comment.author}`} submitLabel="Post reply" onSubmit={reply} onCancel={() => setReplying(false)} />}
            {comment.replies.length > 0 && (
                <ul className="space-y-4 border-l border-brand-border/40 pl-4">
                    {comment.replies.map((child) => <Comment key={child.id} comment={child} depth={depth + 1} onReply={onReply} />)}
                </ul>
            )}
        </li>
    );
}

function ThreadView({ thread, onReply, onBack }) {
    const reply = ({ parentId = null, body }) => onReply({ threadId: thread.id, parentId, body });

    return (
        <div className="space-y-6">
            <button type="button" onClick={onBack} className="rounded text-sm text-brand-light hover:text-ink focus-visible:outline-2 focus-visible:outline-brand-light">← All threads</button>
            <Card>
                <h2 className="text-xl font-semibold tracking-tight text-ink">{thread.title}</h2>
                <div className="mt-2"><Byline author={thread.author} mine={thread.mine} timestamp={thread.createdAt} /></div>
                <p className="mt-4 whitespace-pre-line text-sm leading-6 text-ink">{thread.body}</p>
            </Card>
            <section aria-label="Comments" className="space-y-5">
                <h3 className="text-sm font-semibold text-ink">{thread.commentCount === 1 ? '1 comment' : `${thread.commentCount} comments`}</h3>
                <CommentForm label="Your comment" submitLabel="Comment" onSubmit={(body) => reply({ body })} />
                <ul className="space-y-5">
                    {thread.comments.map((comment) => <Comment key={comment.id} comment={comment} depth={0} onReply={reply} />)}
                </ul>
            </section>
        </div>
    );
}

function ThreadList({ threads, onPost, onOpen }) {
    const [title, setTitle] = useState('');
    const [body, setBody] = useState('');
    const [saving, setSaving] = useState(false);

    async function submit(event) {
        event.preventDefault();
        setSaving(true);

        try {
            if (await onPost({ title, body })) {
                setTitle('');
                setBody('');
            }
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="space-y-6">
            <Card>
                <form onSubmit={submit} className="space-y-3">
                    <h2 className="text-sm font-semibold text-ink">Start a thread</h2>
                    <Input aria-label="Thread title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="What do you want to talk about?" />
                    <Textarea aria-label="Thread post" value={body} onChange={(event) => setBody(event.target.value)} placeholder="Share the details" />
                    <Button type="submit" disabled={saving}>{saving ? 'Posting…' : 'Post thread'}</Button>
                </form>
            </Card>
            <p className="text-sm text-muted">{threads.length === 1 ? '1 thread' : `${threads.length} threads`}</p>
            <ul className="space-y-3">
                {threads.map((thread) => (
                    <li key={thread.id}>
                        <button type="button" onClick={() => onOpen(thread.id)} className="block w-full rounded-lg border border-brand-border/40 bg-surface-raised p-4 text-left transition hover:border-brand-border focus-visible:outline-2 focus-visible:outline-brand-light">
                            <span className="block text-base font-semibold text-ink">{thread.title}</span>
                            <span className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                                <Byline author={thread.author} mine={thread.mine} timestamp={thread.createdAt} />
                                <span className="text-xs text-muted">{thread.commentCount} {thread.commentCount === 1 ? 'comment' : 'comments'} · active {timeAgo(thread.lastActivityAt)}</span>
                            </span>
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
}

/**
 * A complete forum screen. The page supplies threads and decides where posts are saved:
 * onPost({ title, body, author }) and onReply({ threadId, parentId, body, author }) resolve to true once saved.
 */
export default function ForumApp({ threads = [], onPost, onReply, error, forumName = 'Forum' }) {
    const [author, setAuthor] = useState('Guest');
    const [openThreadId, setOpenThreadId] = useState(null);
    const openThread = threads.find((thread) => thread.id === openThreadId) ?? null;

    return (
        <div className="mx-auto max-w-3xl">
            <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-semibold tracking-tight text-ink">{forumName}</h1>
                    <p className="mt-2 text-sm leading-6 text-muted">Start a conversation, then keep it going.</p>
                </div>
                <label className="w-44 text-xs text-muted">
                    Posting as
                    <Input value={author} onChange={(event) => setAuthor(event.target.value)} className="mt-1.5" />
                </label>
            </header>
            {error && <p role="alert" className="mb-5 rounded-md border border-rose-400/20 bg-rose-400/5 px-4 py-3 text-sm text-rose-300">{error}</p>}
            {openThread
                ? <ThreadView thread={openThread} onReply={(reply) => onReply({ ...reply, author })} onBack={() => setOpenThreadId(null)} />
                : <ThreadList threads={threads} onPost={(post) => onPost({ ...post, author })} onOpen={setOpenThreadId} />}
        </div>
    );
}
