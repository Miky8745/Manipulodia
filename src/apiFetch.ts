// Wraps fetch() for same-origin /api/* calls so the frontend still works when
// run without the local backend (e.g. `npm run dev-nolog` on its own, instead
// of `npm run dev:all`), and on static hosts like GitHub Pages that have no
// backend at all. In dev, Vite's /api proxy answers with an empty 500/502
// when it can't reach localhost:3001; a static host like GH Pages answers
// with 404; in any other context a dead backend simply throws. All of these
// fall back to the deployed backend.
const REMOTE_API_BASE = 'https://manipulodia.onrender.com';

export async function apiFetch (path: string, init?: RequestInit): Promise<Response>
{
    try
    {
        const response = await fetch(path, init);
        if (response.status !== 500 && response.status !== 502 && response.status !== 404) return response;

        const body = await response.clone().text().catch(() => '');
        if (body) return response;
    }
    catch { /* local backend unreachable, fall through to remote */ }

    return fetch(REMOTE_API_BASE + path, init);
}
