// Generates the photorealistic Instagram content (src/sprites/instagram/<id>-<post|reel|story>.jpg).
//   1) Qwen 3 (text model) expands each short scene from src/instagram/posts.json into a detailed prompt.
//   2) An image model (Qwen-Image or similar) renders it via the OpenAI-compatible /images/generations.
// Usage: node scripts/generate-instagram.mjs [--force] [--only=tadeas] [--no-enhance]
// Env (.env): API_KEY, API_BASE_URL, QWEN_MODEL (text, default qwen3), IMAGE_MODEL_NAME (default qwen-image)
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '/');
const dataFile = path.join(root, '..', 'src', 'instagram', 'posts.json');
const outDir = path.join(root, '..', 'src', 'sprites', 'instagram');

const API_KEY = process.env.API_KEY;
const BASE = process.env.API_BASE_URL || 'https://ai-api.k8s.plzen.eu/v1';
const TEXT_MODEL = process.env.QWEN_MODEL || 'qwen3';
const IMAGE_MODEL = process.env.IMAGE_MODEL_NAME || 'qwen-image';
const SIZES = { post: '1024x1024', reel: '720x1280', story: '720x1280' };

const args = process.argv.slice(2);
const force = args.includes('--force');
const enhance = !args.includes('--no-enhance');
const only = args.find(a => a.startsWith('--only='))?.split('=')[1];

if (!API_KEY) { console.error('Missing API_KEY in .env'); process.exit(1); }

const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${API_KEY}` };

async function enhancePrompt (look, scene, kind)
{
    const res = await fetch(`${BASE}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
            model: TEXT_MODEL,
            stream: false,
            messages: [
                { role: 'system', content: 'You write prompts for a photorealistic image model. Reply with ONE English prompt (max 90 words), no preface, no quotes. It must read like a real unedited smartphone or DSLR photo: natural light, real skin and fabric texture, shallow depth of field, no illustration, no cartoon, no text overlays.' },
                { role: 'user', content: `/no_think\nSubject: ${look}.\nScene: ${scene}.\nFormat: ${kind === 'post' ? 'square feed photo' : 'vertical 9:16 frame'}.` }
            ]
        })
    });
    if (!res.ok) throw new Error(`chat ${res.status}: ${await res.text()}`);
    const json = await res.json();
    return String(json.choices?.[0]?.message?.content ?? '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
}

async function renderImage (prompt, size)
{
    const res = await fetch(`${BASE}/images/generations`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ model: IMAGE_MODEL, prompt, size, n: 1, response_format: 'b64_json' })
    });
    if (!res.ok) throw new Error(`images ${res.status}: ${await res.text()}`);
    const item = (await res.json()).data?.[0];
    if (item?.b64_json) return Buffer.from(item.b64_json, 'base64');
    if (item?.url) return Buffer.from(await (await fetch(item.url)).arrayBuffer());
    throw new Error('image response had neither b64_json nor url');
}

fs.mkdirSync(outDir, { recursive: true });
const entries = JSON.parse(fs.readFileSync(dataFile, 'utf8')).filter(e => !only || e.id === only);

for (const entry of entries)
{
    for (const kind of ['post', 'reel', 'story'])
    {
        const file = path.join(outDir, `${entry.id}-${kind}.jpg`);
        if (fs.existsSync(file) && !force) { console.log(`skip ${entry.id}-${kind}`); continue; }

        try
        {
            const scene = entry[kind].scene;
            const prompt = enhance
                ? await enhancePrompt(entry.look, scene, kind).catch(() => `${entry.look}, ${scene}`)
                : `${entry.look}, ${scene}`;
            fs.writeFileSync(file, await renderImage(`Photorealistic photo. ${prompt}`, SIZES[kind]));
            console.log(`ok   ${entry.id}-${kind}`);
        }
        catch (err)
        {
            console.error(`FAIL ${entry.id}-${kind}: ${err.message}`);
        }
    }
}
