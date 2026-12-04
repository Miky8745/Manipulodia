// Finds free, commercially usable photos for every avatar on Wikimedia Commons and saves them as
// src/sprites/instagram/<id>-<post|reel|story>.jpg. Only files whose machine-readable licence is
// CC0 / public domain are accepted (no attribution needed). Credits go to src/instagram/credits.json.
// Usage: node scripts/fetch-instagram-photos.mjs [--force] [--only=prusa] [--dry]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataFile = path.join(here, '..', 'src', 'instagram', 'posts.json');
const creditsFile = path.join(here, '..', 'src', 'instagram', 'credits.json');
const outDir = path.join(here, '..', 'src', 'sprites', 'instagram');

const args = process.argv.slice(2);
const force = args.includes('--force');
const dry = args.includes('--dry');
const only = args.find(a => a.startsWith('--only='))?.split('=')[1];

const UA = 'SchoolProjectPhotoFinder/1.0 (educational game)';
const FREE = /^(cc0|cc[ -]?zero|public domain|pd\b|no restrictions)/i;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const BAD_TEXT = /(oil on canvas|painting|engraving|lithograph|portrait|museum|exhibit)/i;
const BAD = /(sign|signage|logo|map|poster|diagram|stamp|screenshot|icon|aircraft|airplane|aeroplane|boeing|airbus|md-11|airport|station|stub|scan|drawing|painting)/i;

// Polite fetch: waits and retries when Commons answers 429 (rate limit).
async function politeFetch (url)
{
    for (let attempt = 0; attempt < 6; attempt++)
    {
        const res = await fetch(url, { headers: { 'User-Agent': UA } });
        if (res.status !== 429) return res;
        const wait = (Number(res.headers.get('retry-after')) || 5 * (attempt + 1)) * 1000;
        console.log(`  rate limited, waiting ${Math.round(wait / 1000)}s`);
        await sleep(wait);
    }
    throw new Error('still rate limited');
}

// A query that starts with "File:" pins one exact Commons file (licence is still checked).
async function direct (title)
{
    const url = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({
        action: 'query', titles: title, prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1280', format: 'json'
    });
    const page = Object.values((await (await politeFetch(url)).json()).query?.pages ?? {})[0];
    const info = page?.imageinfo?.[0];
    if (!info || !FREE.test(info.extmetadata?.LicenseShortName?.value ?? '')) return [];
    return [{ title: page.title, info, index: 0 }];
}

async function search (query)
{
    if (query.startsWith('File:')) return direct(query);
    const url = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({
        action: 'query', generator: 'search', gsrnamespace: '6', gsrlimit: '30',
        gsrsearch: `filetype:bitmap incategory:CC-Zero ${query}`,
        prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1280', format: 'json'
    });
    const res = await politeFetch(url);
    if (!res.ok) throw new Error(`commons ${res.status}`);
    const pages = Object.values((await res.json()).query?.pages ?? {});
    return pages
        .map(p => ({ title: p.title, info: p.imageinfo?.[0], index: p.index ?? 0 }))
        .filter(p => p.info && p.info.mime === 'image/jpeg' && p.info.width >= 700 && p.info.height >= 500)
        .filter(p => FREE.test(p.info.extmetadata?.LicenseShortName?.value ?? ''))
        .filter(p =>
        {
            const m = p.info.extmetadata ?? {};
            const text = [p.title, strip(m.ImageDescription?.value), m.Categories?.value ?? ''].join(' ').toLowerCase();
            const words = query.toLowerCase().split(/s+/).filter(w => w.length > 2);
            return !BAD.test(p.title) && !BAD_TEXT.test(text) && words.every(w => text.includes(w.replace(/s$/, '')));
        })
        .sort((a, b) => a.index - b.index);
}

function strip (html) { return stripImpl(html); }
const stripImpl = html => String(html ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

const dmFile = path.join(here, '..', 'src', 'instagram', 'dm-users.json');
const entries = [...JSON.parse(fs.readFileSync(dataFile, 'utf8')), ...JSON.parse(fs.readFileSync(dmFile, 'utf8'))]
    .filter(e => e.photo && (!only || e.id === only));
const credits = fs.existsSync(creditsFile) ? JSON.parse(fs.readFileSync(creditsFile, 'utf8')) : {};
const used = new Set(Object.values(credits).map(c => c.title));
fs.mkdirSync(outDir, { recursive: true });

for (const entry of entries)
{
    for (const kind of ['post', 'reel', 'story'])
    {
        const key = `${entry.id}-${kind}`;
        const file = path.join(outDir, `${key}.jpg`);
        if (fs.existsSync(file) && credits[key] && !force) { console.log(`skip ${key}`); continue; }

        let picked = null;
        for (const query of entry.photo[kind])
        {
            try
            {
                picked = (await search(query)).find(p => !used.has(p.title));
            }
            catch (err) { console.error(`  search "${query}" failed: ${err.message}`); }
            await sleep(1200);
            if (picked) { picked.query = query; break; }
        }

        if (!picked) { console.error(`NONE ${key} (queries: ${entry.photo[kind].join(' | ')})`); continue; }

        const m = picked.info.extmetadata;
        console.log(`${dry ? 'would use' : 'ok  '} ${key}  <- "${picked.query}"  ${picked.title}  [${m.LicenseShortName.value}]`);
        if (dry) continue;

        const img = await politeFetch(picked.info.thumburl || picked.info.url);
        if (!img.ok) { console.error(`FAIL download ${key}: ${img.status}`); continue; }
        fs.writeFileSync(file, Buffer.from(await img.arrayBuffer()));

        used.add(picked.title);
        credits[key] = {
            title: picked.title,
            author: strip(m.Artist?.value) || 'neuvedeno',
            license: m.LicenseShortName.value,
            source: picked.info.descriptionurl
        };
        fs.writeFileSync(creditsFile, JSON.stringify(credits, null, 2));
        await sleep(1200);
    }
}
