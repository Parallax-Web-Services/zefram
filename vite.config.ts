import { defineConfig, lazyPlugins } from 'vite-plus';
import laravel, { refreshPaths } from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
    plugins: lazyPlugins(() => [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.jsx'],
            refresh: [...refreshPaths, 'modules/**/src/**', 'modules/**/routes/**'],
        }),
        react(),
        tailwindcss(),
    ]),
    server: {
        watch: {
            ignored: ['**/storage/framework/views/**'],
        },
    },
});
