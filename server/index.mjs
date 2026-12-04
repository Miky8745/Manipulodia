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

if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
    });
}

app.listen(PORT, () => {
    console.log(`Chat API server listening on http://localhost:${PORT}`);
});
