import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

// GitHub Pages is a static host: a direct request to a path like /play has no
// matching file, so it serves 404.html instead of running our client-side
// router in main.tsx. Copying the built index.html to 404.html makes GH Pages
// serve the app (with a 404 status) for any unmatched path, so main.tsx still
// gets a chance to route it.
const spaFallback404 = () => {
    return {
        name: 'spa-fallback-404',
        closeBundle() {
            const outDir = path.resolve(import.meta.dirname, '..', 'dist');
            fs.copyFileSync(path.join(outDir, 'index.html'), path.join(outDir, '404.html'));
        }
    }
}

const phasermsg = () => {
    return {
        name: 'phasermsg',
        buildStart() {
            process.stdout.write(`Building for production...\n`);
        },
        buildEnd() {
            const line = "---------------------------------------------------------";
            const msg = `❤️❤️❤️ Tell us about your game! - games@phaser.io ❤️❤️❤️`;
            process.stdout.write(`${line}\n${msg}\n${line}\n`);

            process.stdout.write(`✨ Done ✨\n`);
        }
    }
}

export default defineConfig({
    base: './',
    plugins: [
        react(),
        phasermsg(),
        spaFallback404()
    ],
    logLevel: 'warning',
    build: {
        rollupOptions: {
            output: {
                manualChunks: {
                    phaser: ['phaser']
                }
            }
        },
        minify: 'terser',
        terserOptions: {
            compress: {
                passes: 2
            },
            mangle: true,
            format: {
                comments: false
            }
        }
    }
});
