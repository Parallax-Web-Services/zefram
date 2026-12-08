const sections = new Set(['getting-started', 'modules', 'slipstream-kits']);

export function createKitPlan(name = 'Community', edition = 'js') {
    if (edition !== 'js' && edition !== 'php') {
        return { error: 'Choose the JS or PHP edition.' };
    }
    const validName = typeof name === 'string' && /^[A-Z]/.test(name) && !/[^A-Za-z0-9]/.test(name);
    if (!validName) {
        return { error: 'Use a PascalCase module name with letters and numbers, such as Community or BookClub.' };
    }
    if (name.toLowerCase() === 'forum') {
        return { error: 'Forum is already included. Choose a new module name, such as Community.' };
    }

    if (['app', 'database', 'tests'].includes(name.toLowerCase())) {
        return { error: 'That namespace is reserved. Choose a new module name, such as Community.' };
    }

    const slug = name.replace(/(.)(?=[A-Z])/g, '$1-').toLowerCase();
    const modulePath = `modules/${slug}`;
    const componentPath = `${modulePath}/resources/js/ForumApp.jsx`;
    const files = [
        `${modulePath}/src/Providers/${name}ServiceProvider.php`,
        `${modulePath}/routes/web.php`,
        `${modulePath}/resources/js/Pages/${name}.jsx`,
        componentPath,
    ];

    if (edition === 'js') {
        files.push(`${modulePath}/resources/js/browser.js`);
    } else {
        files.push(
            `${modulePath}/src/Forum.php`,
            `${modulePath}/src/Models/Thread.php`,
            `${modulePath}/src/Models/Comment.php`,
            `${modulePath}/src/Http/Requests/StoreThreadRequest.php`,
            `${modulePath}/src/Http/Requests/StoreCommentRequest.php`,
            `${modulePath}/src/Http/Controllers/ForumController.php`,
            `${modulePath}/database/migrations/{timestamp}_create_${slug.replaceAll('-', '_')}_forum_tables.php`,
        );
    }

    return {
        error: null,
        name,
        edition,
        slug,
        command: `slipstream kit forum ${name} --edition=${edition}`,
        providerLine: `${name}\\Providers\\${name}ServiceProvider::class,`,
        autoloadLine: `"${name}\\\\": "${modulePath}/src/",`,
        autoloadCommand: 'composer dump-autoload',
        componentPath,
        files,
        migrationCommand: edition === 'php' ? 'php artisan migrate' : null,
        buildCommand: 'npm run build',
        serveCommand: 'php artisan serve',
        visitPath: `/${slug}`,
    };
}

export function docsUrl(section = 'getting-started', { edition = 'js', name = 'Community', standalone = false } = {}) {
    const currentSection = sections.has(section) ? section : 'getting-started';
    const query = new URLSearchParams();
    if (standalone) query.set('docs', currentSection);
    query.set('edition', edition === 'php' ? 'php' : 'js');
    if (typeof name === 'string') query.set('name', name);
    return `${standalone ? '' : `/docs/${currentSection}`}?${query}`;
}
