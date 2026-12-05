import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, '..', 'dist');

const API_KEY = process.env.API_KEY;
const API_BASE_URL = process.env.API_BASE_URL || 'https://ai-api.k8s.plzen.eu/v1';
const PORT = process.env.PORT || 3001;

if (!API_KEY) {
    console.error('Missing API_KEY in .env');
    process.exit(1);
}

const app = express();

// The GitHub Pages build (static, no backend of its own) calls this server cross-origin
// as a fallback, so /api/* needs CORS headers - same-origin use (Render serving its own
// dist/) doesn't send an Origin header and is unaffected. Local frontend-only dev
// (`npm run dev-nolog` without the local API server) falls back the same way, from
// whatever port Vite picks, so localhost/127.0.0.1 on any port is allowed too.
const ALLOWED_ORIGINS = ['https://miky8745.github.io'];
const isLocalDevOrigin = origin => /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && (ALLOWED_ORIGINS.includes(origin) || isLocalDevOrigin(origin))) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
});

app.use(express.json());

app.get('/api/models', async (_req, res) => {
    let upstream;
    try {
        upstream = await fetch(`${API_BASE_URL}/models`, {
            headers: { Authorization: `Bearer ${API_KEY}` }
        });
    } catch (err) {
        return res.status(502).json({ error: 'Failed to reach model API', detail: String(err) });
    }

    const text = await upstream.text();
    if (!upstream.ok) {
        console.error(`GET /models -> ${upstream.status}: ${text}`);
        return res.status(upstream.status).json({ error: 'Upstream error', detail: text });
    }

    try {
        res.status(upstream.status).json(JSON.parse(text));
    } catch {
        res.status(502).json({ error: 'Upstream returned non-JSON response', detail: text });
    }
});

app.post('/api/chat', async (req, res) => {
    const { messages, model, tools, tool_choice } = req.body || {};

    if (!Array.isArray(messages)) {
        return res.status(400).json({ error: 'messages must be an array' });
    }

    try {
        const upstream = await fetch(`${API_BASE_URL}/chat/completions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${API_KEY}`
            },
            body: JSON.stringify({
                model: model || process.env.MODEL_NAME,
                messages,
                stream: true,
                ...(tools ? { tools, tool_choice: tool_choice ?? 'auto' } : {})
            })
        });

        if (!upstream.ok || !upstream.body) {
            const text = await upstream.text().catch(() => '');
            console.error(`POST /chat/completions -> ${upstream.status}: ${text}`);
            if (upstream.status === 429) {
                return res.status(429).json({ error: 'Rate limit exceeded (600k tokens/min per team) — wait a bit and try again', detail: text });
            }
            return res.status(upstream.status || 502).json({ error: 'Upstream error', detail: text });
        }

        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders();

        for await (const chunk of upstream.body) {
            res.write(chunk);
        }
        res.end();
    } catch (err) {
        if (!res.headersSent) {
            res.status(502).json({ error: 'Failed to reach model API', detail: String(err) });
        } else {
            res.end();
        }
    }
});

// ---- Players & progress (in-memory) ----
const TOTAL_TASKS = 10;
const players = new Map(); // id -> player
let nextPlayerId = 1;

const sameRoom = (p, skola, kategorie) =>
    (!skola || p.skola.toLowerCase() === String(skola).trim().toLowerCase()) &&
    (!kategorie || p.kategorie === kategorie);

app.get('/api/players', (req, res) => {
    const { skola, kategorie } = req.query;
    res.json({
        totalTasks: TOTAL_TASKS,
        players: [...players.values()].filter((p) => sameRoom(p, skola, kategorie))
    });
});

app.post('/api/players', (req, res) => {
    const { name, skola, kategorie } = req.body || {};
    if (typeof name !== 'string' || name.trim() === '') {
        return res.status(400).json({ error: 'name is required' });
    }
    const now = Date.now();
    const player = {
        id: String(nextPlayerId++),
        name: name.trim().slice(0, 50),
        skola: typeof skola === 'string' ? skola.trim() : '',
        kategorie: typeof kategorie === 'string' ? kategorie : '',
        completedTasks: 0,
        score: 0,
        joinedAt: now,
        lastSeen: now
    };
    players.set(player.id, player);
    res.status(201).json(player);
});

app.patch('/api/players/:id/progress', (req, res) => {
    const player = players.get(req.params.id);
    if (!player) return res.status(404).json({ error: 'player not found' });
    const { completedTasks, score } = req.body || {};
    if (Number.isFinite(completedTasks)) {
        player.completedTasks = Math.max(0, Math.min(TOTAL_TASKS, Math.floor(completedTasks)));
    }
    if (Number.isFinite(score)) player.score = score;
    player.lastSeen = Date.now();
    res.json(player);
});

if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
    });
}

app.listen(PORT, () => {
    console.log(`Chat API server listening on http://localhost:${PORT}`);
});
