import React from 'react';
import { Head } from '@inertiajs/react';
import KitSetup, { CodeBlock } from '../Components/KitSetup.jsx';
import { docsUrl } from '../slipstream-kit.js';
import zeframLockup from '../../images/zefram-lockup.png';

const pages = [
    { id: 'getting-started', title: 'Getting started', description: 'Run Zefram and build your first app.' },
    { id: 'modules', title: 'Modules', description: 'Keep a feature together and reuse it.' },
    { id: 'slipstream-kits', title: 'Slipstream kits', description: 'Generate a module you can make your own.' },
];

function CodeExample({ label, children }) {
    return <CodeBlock label={label} code={children} />;
}

function SectionHeading({ id, children }) {
    return <h2 id={id} className="mb-3 mt-9 scroll-mt-6 text-xl font-semibold tracking-tight text-ink">{children}</h2>;
}

function GettingStarted({ edition, tourUrl, nextUrl }) {
    return (
        <>
            <p className="text-lg leading-8 text-muted">
                Start with a forum: threads, comments, and replies inside replies. React and Tailwind handle the screen; choose where conversations live.
            </p>
            <p className="mt-4 leading-7 text-muted">
                Already running Zefram? <a className="text-brand-light underline underline-offset-4 hover:text-ink" href={tourUrl}>Start Maiden Voyage</a> and learn by changing real code.
            </p>
            <SectionHeading id="requirements">What you need</SectionHeading>
            <p className="leading-7 text-muted">
                {edition === 'js'
                    ? 'For the browser preview, use Node.js 24 with npm. The preview runs entirely in your browser and saves threads in browser storage.'
                    : 'For the PHP app, you need PHP 8.4 or later with the SQLite extension, Composer, and Node.js 24 with npm. Threads are saved in SQLite and shared with everyone using your app.'}
            </p>
            <SectionHeading id="run">Run it</SectionHeading>
            <p className="leading-7 text-muted">Open a terminal in your Zefram checkout.</p>
            {edition === 'js' ? (
                <>
                    <CodeExample label="Terminal">{'npm install\nnpm run build\nnpm run serve:js'}</CodeExample>
                    <p className="leading-7 text-muted">
                        Open the address printed by the server, usually <code className="font-mono text-sm text-ink">http://127.0.0.1:4173/</code>.
                    </p>
                </>
            ) : (
                <>
                    <CodeExample label="First setup">{'composer run setup'}</CodeExample>
                    <p className="leading-7 text-muted">
                        Run setup once to install dependencies, prepare SQLite, and build the frontend.
                    </p>
                    <CodeExample label="Start development">{'composer run dev'}</CodeExample>
                    <p className="leading-7 text-muted">
                        Aperture starts alongside Vite, the queue and the log viewer when available. Open the Site URL that Aperture prints, usually <code className="font-mono text-sm text-ink">http://127.0.0.1:8080/</code>.
                        Choose PHP in Maiden Voyage. Press Ctrl+C in the terminal to stop.
                    </p>
                    <p className="mt-4 leading-7 text-muted">
                        Zefram includes Aperture and Slipstream through <code className="font-mono text-sm text-ink">parallax/cli</code>.
                        On first launch, the project launcher downloads, verifies and caches a{' '}
                        <a className="text-brand-light underline" href="https://aperture.parallax.link/docs/cli#platform-requirements">native build</a>{' '}
                        for Windows x86-64, macOS on Apple silicon or Intel, or Linux x86-64 or ARM64.
                    </p>
                    <p className="mt-4 leading-7 text-muted">
                        To run just the web server, use <code className="font-mono text-sm text-ink">.\aperture.cmd serve</code> in Windows PowerShell
                        or <code className="font-mono text-sm text-ink">./aperture serve</code> on macOS and Linux.
                        For <a className="text-brand-light underline" href="https://aperture.parallax.link/docs/local-https">local HTTPS</a>,
                        run <code className="font-mono text-sm text-ink">.\aperture.cmd link</code> or <code className="font-mono text-sm text-ink">./aperture link</code>.
                    </p>
                </>
            )}
            <SectionHeading id="first-app">Build your first app</SectionHeading>
            <p className="leading-7 text-muted">
                Maiden Voyage walks you through three edits: name your forum, connect the form that starts a thread, and render replies inside replies with a recursive component.
                Each step explains what to change, why it matters, and what you should see.
            </p>
            <p className="mt-4 border-l-2 border-brand-border pl-4 leading-7 text-muted">
                <strong className="font-semibold text-ink">Expected result:</strong> a forum where you start a thread, comment on it, reply to the comment, and find the whole conversation after a reload.
                {edition === 'js' ? ' Browser threads stay in the same browser and site.' : ' PHP threads are stored in your app’s database.'}
            </p>
            <p className="mt-7 leading-7 text-muted">
                Next: <a className="text-brand-light underline underline-offset-4 hover:text-ink" href={nextUrl}>see how the Forum module fits together</a>.
            </p>
        </>
    );
}

function Modules({ nextUrl }) {
    return (
        <>
            <p className="text-lg leading-8 text-muted">
                A module keeps one application feature together under the root modules directory: its routes, PHP behavior, database files, and React screen.
            </p>
            <p className="mt-4 leading-7 text-muted">
                Forum is our first module. Maiden Voyage and the Forum page use the same forum behavior.
                The React screen receives threads and two callbacks, onPost and onReply; the page connects them to browser storage or PHP.
            </p>
            <SectionHeading id="files">Where the files live</SectionHeading>
            <CodeExample label="Built-in Forum module">{`modules/forum/
  src/
    Providers/ForumServiceProvider.php
    Forum.php
    Models/Thread.php
    Models/Comment.php
    Http/Controllers/ForumController.php
    Http/Requests/StoreThreadRequest.php
    Http/Requests/StoreCommentRequest.php
  routes/web.php
  database/migrations/
  database/factories/ThreadFactory.php
  database/factories/CommentFactory.php
  resources/js/
    ForumApp.jsx
    browser.js
    Pages/Forum.jsx`}</CodeExample>
            <dl className="space-y-4 leading-7 text-muted">
                <div>
                    <dt className="font-semibold text-ink">Feature</dt>
                    <dd><code className="font-mono text-sm text-ink">ForumApp.jsx</code> renders the thread list, each conversation, and its reply tree. <code className="font-mono text-sm text-ink">browser.js</code> validates and saves browser threads through the same routes the PHP edition uses.</dd>
                </div>
                <div>
                    <dt className="font-semibold text-ink">Page</dt>
                    <dd><code className="font-mono text-sm text-ink">Pages/Forum.jsx</code> connects the screen to its data and chooses JS or PHP storage.</dd>
                </div>
                <div>
                    <dt className="font-semibold text-ink">PHP module</dt>
                    <dd>The Forum namespace belongs to this module. Its provider loads routes and migrations; the controller, requests, service, and models handle threads and comments. A comment touches its thread, so active conversations rise to the top.</dd>
                </div>
            </dl>
            <p className="mt-4 leading-7 text-muted">
                PHP migrations and factories stay inside their module. The provider registers its migrations with Laravel.
                The page is named <code className="font-mono text-sm text-ink">forum/Forum</code> in Inertia; the first part identifies its module.
            </p>
            <SectionHeading id="reuse">Reuse the screen</SectionHeading>
            <p className="leading-7 text-muted">
                Import the component from another page. This small example supplies one thread with a comment and logs submitted posts to the browser console.
            </p>
            <CodeExample label="resources/js/Pages/LoungePreview.jsx">{`import React from 'react';
import ForumApp from '../../../modules/forum/resources/js/ForumApp.jsx';

const now = new Date().toISOString();
const threads = [{
    id: 1,
    title: 'What should we build next?',
    body: 'Pitch your idea below.',
    author: 'Ada',
    mine: false,
    createdAt: now,
    lastActivityAt: now,
    commentCount: 1,
    comments: [{ id: 1, body: 'A forum!', author: 'Grace', mine: false, createdAt: now, replies: [] }],
}];

export default function LoungePreview() {
    return (
        <ForumApp
            forumName="The Lounge"
            threads={threads}
            onPost={(post) => console.log(post)}
            onReply={(reply) => console.log(reply)}
            error={null}
        />
    );
}`}</CodeExample>
            <p className="leading-7 text-muted">
                To open this page, add a route in the Laravel/Inertia app:
            </p>
            <CodeExample label="routes/web.php">{`use Inertia\\Inertia;

Route::get('/lounge-preview', fn () => Inertia::render('LoungePreview'))
    ->name('lounge.preview');`}</CodeExample>
            <p className="mb-5 leading-7 text-muted">
                Keep the existing routes and imports; Route is already imported in this file. Run <code className="font-mono text-sm text-ink">npm run build</code>,
                then visit <code className="font-mono text-sm text-ink">/lounge-preview</code> on your Laravel server.
                This route example uses the Laravel/Inertia app, rather than the standalone browser tour.
            </p>
            <p className="border-l-2 border-brand-border pl-4 leading-7 text-muted">
                <strong className="font-semibold text-ink">Expected result:</strong> the forum screen with your name and the sample thread. Open it to see the comment.
                To save posts, connect <code className="font-mono text-sm text-ink">onPost</code> and <code className="font-mono text-sm text-ink">onReply</code> to the browser service or PHP routes, as the existing Forum page does.
            </p>
            <SectionHeading id="register">Register a module</SectionHeading>
            <p className="leading-7 text-muted">
                A module with PHP routes needs a Composer namespace mapping and an explicit provider.
                For example, after generating a Community kit, add this entry inside <code className="font-mono text-sm text-ink">autoload.psr-4</code> in <code className="font-mono text-sm text-ink">composer.json</code>.
                Keep the existing mappings and use commas between entries:
            </p>
            <CodeExample label="Composer autoload entry">{'"Community\\\\": "modules/community/src/",'}</CodeExample>
            <p className="mt-4 leading-7 text-muted">Add the provider to the existing array in <code className="font-mono text-sm text-ink">bootstrap/providers.php</code>:</p>
            <CodeExample label="bootstrap/providers.php">{`return [
    App\\Providers\\AppServiceProvider::class,
    Forum\\Providers\\ForumServiceProvider::class,
    Community\\Providers\\CommunityServiceProvider::class,
];`}</CodeExample>
            <p className="leading-7 text-muted">Keep your existing providers in the list, then refresh Composer's autoload files:</p>
            <CodeExample label="Autoload command">{'composer dump-autoload'}</CodeExample>
            <p className="leading-7 text-muted">Composer loads the Community namespace; its provider makes the module's routes available.</p>
            <p className="mt-7 leading-7 text-muted">
                Next: <a className="text-brand-light underline underline-offset-4 hover:text-ink" href={nextUrl}>generate your own module with a Slipstream kit</a>.
            </p>
        </>
    );
}

function SlipstreamKits({ edition, moduleName, standalone, tourUrl }) {
    return (
        <>
            <p className="text-lg leading-8 text-muted">
                A Slipstream kit copies a working feature into your app. The generated files are yours to edit.
            </p>
            <p className="mt-4 leading-7 text-muted">
                The first kit is Forum. It generates threads, comments, and nested replies: a React module, an Inertia page, and a PHP route provider.
                JS stores threads in the browser. PHP adds database storage, validation, reply-depth limits, and a module migration.
            </p>
            <SectionHeading id="requirements">Before you generate</SectionHeading>
            <p className="leading-7 text-muted">
                Run the generator from a Zefram checkout set up with PHP 8.4 or later, Composer, and Node.js 24 with npm.
                Both kit editions use the included Slipstream CLI and the Laravel/Inertia app to serve their page.
                The standalone browser preview is for Maiden Voyage; it does not install a generated kit.
            </p>
            <SectionHeading id="generate">Name it, scaffold it, run it</SectionHeading>
            <KitSetup name={moduleName} edition={edition} standalone={standalone} />
            <SectionHeading id="customize">Make it yours</SectionHeading>
            <p className="leading-7 text-muted">
                Start in the generated <code className="font-mono text-sm text-ink">ForumApp.jsx</code> to change the thread list, conversation layout, or copy.
                Change the browser service or PHP files when you need different behavior. Rebuild after frontend changes.
            </p>
            <p className="mt-4 leading-7 text-muted">
                Each generated module has its own storage. The generator refuses to overwrite existing files, so choose a new name for another module.
            </p>
            <p className="mt-7 leading-7 text-muted">
                Want to try the pieces first? <a className="text-brand-light underline underline-offset-4 hover:text-ink" href={tourUrl}>Take Maiden Voyage</a>.
            </p>
        </>
    );
}

export default function Docs({ section = 'getting-started', edition = 'js', moduleName = 'Community', standalone = false }) {
    const currentPage = pages.find((page) => page.id === section) || pages[0];
    const options = { edition, name: moduleName, standalone };
    const tourUrl = standalone ? window.location.pathname : `/?edition=${edition}`;
    const linkClass = 'rounded-md px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-brand-light';

    return (
        <>
            {!standalone && <Head title={`${currentPage.title} · Docs`} />}
            <div className="min-h-screen bg-[#090810] text-ink">
                <header className="border-b border-hair bg-surface/70">
                    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8">
                        <a href={tourUrl} aria-label="Zefram home"><img src={zeframLockup} alt="Zefram" className="h-auto w-[175px]" /></a>
                        <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-2">
                            <a href={docsUrl('getting-started', options)} aria-current="page" className={`${linkClass} text-brand-light`}>Docs</a>
                            <a href={tourUrl} className={`${linkClass} text-muted hover:text-ink`}>Maiden Voyage</a>
                            {!standalone && <a href={`/forum?edition=${edition}`} className={`${linkClass} text-muted hover:text-ink`}>Forum</a>}
                        </nav>
                    </div>
                </header>

                <nav aria-label="Documentation contents" className="border-b border-hair bg-surface">
                    <div className="mx-auto max-w-6xl px-5 py-6 sm:px-8">
                        <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-brand-light">Documentation</p>
                        <div className="grid gap-4 sm:grid-cols-3 sm:gap-6">
                            {pages.map((page, index) => (
                                <a key={page.id} href={docsUrl(page.id, options)}
                                    aria-current={page.id === currentPage.id ? 'page' : undefined}
                                    className={`block border-l-2 pl-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-light ${page.id === currentPage.id ? 'border-brand text-ink' : 'border-hair text-muted hover:border-brand-border hover:text-ink'}`}>
                                    <span className="text-sm font-semibold"><span className="mr-2 text-brand-light">{index + 1}.</span>{page.title}</span>
                                    <span className="mt-1 block text-sm leading-6 text-muted">{page.description}</span>
                                </a>
                            ))}
                        </div>
                    </div>
                </nav>

                <main className="mx-auto max-w-4xl px-5 py-10 text-[15px] sm:px-8 sm:py-12">
                    <div className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-hair pb-6">
                        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{currentPage.title}</h1>
                        {currentPage.id === 'getting-started' && <div className="flex gap-1 rounded-md border border-brand-border/50 bg-surface p-1" role="group" aria-label="Documentation edition">
                            {['js', 'php'].map((option) => (
                                <a key={option} href={docsUrl(currentPage.id, { ...options, edition: option })}
                                    aria-current={edition === option ? 'true' : undefined}
                                    className={`rounded px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-brand-light ${edition === option ? 'bg-[image:var(--brand-gradient)] text-white' : 'text-muted hover:text-ink'}`}>
                                    {option === 'js' ? 'JS' : 'PHP'}
                                </a>
                            ))}
                        </div>}
                    </div>
                    {currentPage.id === 'getting-started' && <GettingStarted edition={edition} tourUrl={tourUrl} nextUrl={docsUrl('modules', options)} />}
                    {currentPage.id === 'modules' && <Modules nextUrl={docsUrl('slipstream-kits', options)} />}
                    {currentPage.id === 'slipstream-kits' && <SlipstreamKits edition={edition} moduleName={moduleName} standalone={standalone} tourUrl={tourUrl} />}
                </main>
                <footer className="mx-auto max-w-4xl border-t border-hair px-5 py-6 text-sm text-muted sm:px-8">
                    Zefram · React, Tailwind, and room to make it yours.
                </footer>
            </div>
        </>
    );
}
