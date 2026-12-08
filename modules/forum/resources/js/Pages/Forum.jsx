import React, { useEffect, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import ForumApp from '../ForumApp.jsx';
import { createBrowserForum } from '../browser.js';
import zeframLockup from '../../../../../resources/images/zefram-lockup.png';
import { docsUrl } from '../../../../../resources/js/slipstream-kit.js';

function openBrowserForum() {
    try {
        const service = createBrowserForum({ storage: window.localStorage, key: 'zefram.voyage.forum' });
        return { service, threads: service.all(), error: null };
    } catch {
        return { service: null, threads: [], error: 'Browser storage is unavailable. Allow site storage to post.' };
    }
}

const firstError = (errors, fallback) => Object.values(errors)[0] || fallback;

export default function Forum({ edition = 'js', threads = [] }) {
    const [browser] = useState(openBrowserForum);
    const [browserThreads, setBrowserThreads] = useState(browser.threads);
    const [error, setError] = useState(edition === 'js' ? browser.error : null);

    useEffect(() => {
        setError(edition === 'js' ? browser.error : null);
    }, [edition, browser.error]);

    function postToLaravel(url, data) {
        return new Promise((resolve) => {
            router.post(url, data, {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    setError(null);
                    resolve(true);
                },
                onError: (errors) => {
                    setError(firstError(errors, 'Your post could not be saved.'));
                    resolve(false);
                },
                onFinish: () => resolve(false),
            });
        });
    }

    async function saveInBrowser(send) {
        if (!browser.service) {
            setError(browser.error);
            return false;
        }

        try {
            const result = await send(browser.service);
            setError(result.error);
            if (result.threads) setBrowserThreads(result.threads);
            return !result.error;
        } catch {
            setError('Your browser could not save this post. Allow site storage and try again.');
            return false;
        }
    }

    function post({ title, body, author }) {
        return edition === 'php'
            ? postToLaravel('/forum/threads', { title, body, author })
            : saveInBrowser((service) => service.post({ title, body, author }));
    }

    function reply({ threadId, parentId, body, author }) {
        return edition === 'php'
            ? postToLaravel(`/forum/threads/${threadId}/comments`, { body, author, parent_id: parentId })
            : saveInBrowser((service) => service.reply({ threadId, parentId, body, author }));
    }

    return (
        <>
            <Head title="Forum" />
            <div className="min-h-screen bg-[#090810] text-ink">
                <header className="border-b border-brand-border/40 bg-surface/70">
                    <div className="mx-auto flex max-w-5xl items-center justify-between gap-5 px-5 py-5">
                        <a href="/" aria-label="Zefram home"><img src={zeframLockup} alt="Zefram" className="h-auto w-[175px]" /></a>
                        <div className="flex items-center gap-5 text-sm text-brand-light"><a href={docsUrl('getting-started', { edition })} className="hover:text-ink">Docs</a><a href="/" aria-label="Maiden Voyage" className="hover:text-ink"><span className="sm:hidden">Tour</span><span className="hidden sm:inline">Maiden Voyage</span></a></div>
                    </div>
                </header>
                <main className="mx-auto max-w-5xl px-5 py-10">
                    <div className="mx-auto mb-8 flex max-w-3xl flex-wrap items-center justify-between gap-3">
                        <p className="text-xs font-medium uppercase tracking-widest text-brand-light">Forum module</p>
                        <div className="flex gap-1 rounded-lg border border-brand-border/50 bg-surface p-1" role="group" aria-label="Forum edition">
                            {['js', 'php'].map((option) => (
                                <button key={option} type="button" aria-pressed={edition === option}
                                    onClick={() => router.get('/forum', { edition: option }, { preserveScroll: true })}
                                    className={`rounded-md px-3 py-2 text-sm ${edition === option ? 'bg-[image:var(--brand-gradient)] text-white' : 'text-muted hover:text-ink'}`}>
                                    {option === 'js' ? 'JS · Browser' : 'PHP · Laravel'}
                                </button>
                            ))}
                        </div>
                    </div>
                    <ForumApp key={edition} threads={edition === 'php' ? threads : browserThreads} onPost={post} onReply={reply} error={error} />
                    <p className="mx-auto mt-8 max-w-3xl text-xs text-muted">
                        {edition === 'php' ? 'Saved in SQLite and shared with everyone using this app.' : 'Saved in this browser.'}
                    </p>
                </main>
            </div>
        </>
    );
}
