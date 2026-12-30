import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import inertia from '@inertiajs/vite';
import { wayfinder } from '@laravel/vite-plugin-wayfinder';
import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { bunny } from 'laravel-vite-plugin/fonts';
import { defineConfig, lazyPlugins } from 'vite-plus';

/**
 * The PHP binary that generates the Wayfinder routes, or null when there is none. Some build
 * environments (a Node-only container) have no PHP; the generated files are committed, so the
 * plugin is simply skipped there. Set WAYFINDER_PHP to force a binary.
 */
function phpBinary(): string | null {
    const candidates = [
        process.env.WAYFINDER_PHP,
        'php',
        'php8.5',
        'php8.4',
        'php8.3',
    ].filter((bin): bin is string => Boolean(bin));

    for (const bin of candidates) {
        try {
            execSync(`${bin} -v`, { stdio: 'ignore' });

            return bin;
        } catch {
            // Try the next candidate.
        }
    }

    return null;
}

const php = phpBinary();
const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as {
    version: string;
};

export default defineConfig({
    define: {
        __APP_VERSION__: JSON.stringify(version),
    },
    plugins: lazyPlugins(() => [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.tsx'],
            refresh: true,
            fonts: [
                bunny('IBM Plex Sans', {
                    weights: [400, 500, 600, 700],
                    subsets: ['latin', 'latin-ext'],
                }),
                bunny('IBM Plex Mono', {
                    weights: [400, 500],
                    subsets: ['latin', 'latin-ext'],
                }),
                // Only the public and sign-in pages use these, so the app must not preload them.
                bunny('Red Hat Display', {
                    weights: [600],
                    subsets: ['latin', 'latin-ext'],
                    preload: false,
                }),
                bunny('Red Hat Text', {
                    weights: [400, 500, 600, 700],
                    subsets: ['latin', 'latin-ext'],
                    preload: false,
                }),
            ],
        }),
        inertia(),
        react(),
        babel({
            presets: [reactCompilerPreset()],
        }),
        tailwindcss(),
        ...(php
            ? [
                  wayfinder({
                      formVariants: true,
                      command: `${php} artisan wayfinder:generate`,
                  }),
              ]
            : []),
    ]),
    server: {
        watch: {
            ignored: [
                '**/.agents/**',
                '**/.claude/**',
                '**/.cursor/**',
                '**/.junie/**',
                '**/vendor/**',
            ],
        },
    },
    lint: {
        ignorePatterns: [
            'vendor/**',
            'node_modules/**',
            'public/**',
            'bootstrap/ssr/**',
            'tailwind.config.js',
            'resources/js/actions/**',
            'resources/js/components/ui/*',
            'resources/js/routes/**',
            'resources/js/wayfinder/**',
        ],
        options: {
            denyWarnings: true,
            typeAware: true,
        },
    },
    fmt: {
        printWidth: 80,
        tabWidth: 4,
        singleQuote: true,
        semi: true,
        singleAttributePerLine: false,
        htmlWhitespaceSensitivity: 'css',
        ignorePatterns: [
            '.github/**',
            'composer.json',
            'resources/js/components/ui/*',
            'resources/views/mail/*',
        ],
        sortTailwindcss: {
            functions: ['clsx', 'cn', 'cva'],
            stylesheet: 'resources/css/app.css',
        },
    },
});
