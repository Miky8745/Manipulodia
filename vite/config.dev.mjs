import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import os from 'node:os'

const PORT = 8080;

// The dev server binds host: true (0.0.0.0), so other devices on the same
// network (e.g. a phone scanning the QR code) can reach it - but only via the
// machine's LAN IP, never via "localhost". Picks the first non-internal IPv4
// address, same as what `vite --host` prints as a Network URL.
function lanOrigin ()
{
    const ifaces = Object.values(os.networkInterfaces()).flat();
    const lan = ifaces.find(i => i && i.family === 'IPv4' && !i.internal);
    return lan ? `http://${lan.address}:${PORT}` : undefined;
}

// https://vitejs.dev/config/
export default defineConfig({
    base: './',
    plugins: [
        react(),
    ],
    define: {
        'import.meta.env.VITE_LAN_ORIGIN': JSON.stringify(lanOrigin())
    },
    server: {
        host: true,
        port: PORT,
        // Never silently move to another port (8081...): another port is another origin with an empty localStorage, i.e. all chats gone.
        strictPort: true,
        proxy: {
            '/api': 'http://localhost:3001'
        }
    }
})
