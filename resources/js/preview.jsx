import React from 'react';
import { createRoot } from 'react-dom/client';
import { transform } from 'sucrase';
import * as Slipstream from './Components/Slipstream';

const root = createRoot(document.getElementById('root'));
let Component = null;
let generation = 0;
let threads = [];
let error = null;

function report(type, details = {}) {
    window.parent.postMessage({ type, ...details }, '*');
}

/**
 * Copy only the named fields that can cross postMessage, so a mistyped value
 * reaches validation instead of failing to send.
 */
function fieldsOf(value, names) {
    return Object.fromEntries(names.map((name) => {
        const field = value?.[name];
        return [name, ['string', 'number'].includes(typeof field) || field === null ? field : undefined];
    }));
}

function commentsIn(comments) {
    return (Array.isArray(comments) ? comments : []).flatMap((comment) => [comment, ...commentsIn(comment.replies)]);
}

class PreviewBoundary extends React.Component {
    state = { error: null };

    static getDerivedStateFromError(error) {
        return { error };
    }

    componentDidCatch(error) {
        report('voyage:error', { message: error.message });
    }

    render() {
        if (this.state.error) {
            return <p role="alert" className="p-6 text-sm text-rose-300">
                {this.state.error.message}
            </p>;
        }

        return this.props.children;
    }
}

function reportRendered() {
    const count = document.querySelector('[data-voyage-count]');
    const threadCount = count ? Number(count.dataset.voyageCount) : null;
    const comments = threads.flatMap((thread) => commentsIn(thread?.comments));
    const visibleCommentIds = Array.from(document.querySelectorAll('[data-voyage-comment]'))
        .filter((element) => comments.some((comment) => (
            String(comment.id) === element.dataset.voyageComment
            && element.textContent.includes(comment.body)
        )))
        .map((element) => element.dataset.voyageComment);

    report('voyage:rendered', {
        title: document.querySelector('h1')?.textContent.trim() ?? '',
        threadCount: Number.isFinite(threadCount) ? threadCount : null,
        visibleCommentIds,
    });
}

/**
 * Report what the page shows after each change, including changes made by the
 * App's own state, such as opening a thread.
 */
function Rendered() {
    React.useEffect(() => {
        let frame = null;
        const observer = new MutationObserver(() => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(reportRendered);
        });

        reportRendered();
        observer.observe(document.getElementById('root'), { childList: true, subtree: true, characterData: true });

        return () => {
            observer.disconnect();
            cancelAnimationFrame(frame);
        };
    }, []);

    return null;
}

function render() {
    if (!Component) {
        return;
    }

    root.render(
        <PreviewBoundary key={generation}>
            <Component
                threads={threads}
                error={error}
                onPost={(post) => report('voyage:post', { post: fieldsOf(post, ['title', 'body', 'author']) })}
                onReply={(reply) => report('voyage:reply', { reply: fieldsOf(reply, ['threadId', 'parentId', 'body', 'author']) })}
            />
            <Rendered />
        </PreviewBoundary>,
    );
}

window.addEventListener('message', (event) => {
    if (event.source !== window.parent) {
        return;
    }

    const message = event.data;

    if (message?.type === 'voyage:threads') {
        threads = Array.isArray(message.threads) ? message.threads : [];
        error = message.error ?? null;
        render();
        return;
    }

    if (message?.type !== 'voyage:source') {
        return;
    }

    try {
        const code = transform(message.source, {
            transforms: ['jsx'],
            jsxRuntime: 'classic',
            production: true,
            filePath: 'App.jsx',
        }).code;
        const nextComponent = new Function(
            'React',
            'Slipstream',
            `"use strict";\n${code}\nreturn typeof App === "function" ? App : null;`,
        )(React, Slipstream);

        if (!nextComponent) {
            throw new Error('Define function App({ threads, onPost, onReply, error }) to render your forum.');
        }

        Component = nextComponent;
        generation += 1;
        threads = Array.isArray(message.threads) ? message.threads : [];
        error = message.error ?? null;
        render();
    } catch (error) {
        report('voyage:error', { message: error.message });
    }
});

window.addEventListener('error', (event) => {
    report('voyage:error', { message: event.message });
});

window.addEventListener('unhandledrejection', (event) => {
    report('voyage:error', { message: event.reason?.message ?? String(event.reason) });
});

report('voyage:ready');
