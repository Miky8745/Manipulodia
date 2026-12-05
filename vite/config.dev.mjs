import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
    base: './',
    plugins: [
        react(),
    ],
    server: {
        host: true,
        port: 8080,
        proxy: {
            '/api': 'http://localhost:3001'
        }
    }
})
