// Wraps fetch() for same-origin /api/* calls so the frontend still works when
// run without the local backend (e.g. `npm run dev-nolog` on its own, instead
// of `npm run dev:all`), and on static hosts like GitHub Pages that have no
// backend at all. In dev, Vite's /api proxy answers with an empty 500/502
// when it can't reach localhost:3001; a static host like GH Pages answers
// with its own HTML error page: 404 for GET (no matching file) or 405 for
// POST/PATCH (method rejected before the path is even looked up); in any
// other context a dead backend simply throws. All of these fall back to the
// deployed backend. Every real route answers either JSON (success/error on
// most routes) or, for /api/chat's streamed completion, text/event-stream -
// that content-type check, rather than status code or body length, is what
// tells a genuine backend response apart from a static host's error page.
const REMOTE_API_BASE = 'https://manipulodia.onrender.com';
const REAL_BACKEND_CONTENT_TYPES = ['application/json', 'text/event-stream'];

export async function apiFetch (path: string, init?: RequestInit): Promise<Response>
{
    try
    {
        const response = await fetch(path, init);
        const contentType = response.headers.get('content-type') ?? '';
        if (REAL_BACKEND_CONTENT_TYPES.some(type => contentType.includes(type))) return response;
    }
    catch { /* local backend unreachable, fall through to remote */ }

    return fetch(REMOTE_API_BASE + path, init);
}
