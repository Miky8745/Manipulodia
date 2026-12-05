// GitHub Pages serves this project at https://<user>.github.io/<repo>/, so every
// route the app renders (via window.location.pathname) needs that `/<repo>` prefix.
// Everywhere else (Render, local dev) the app is mounted at the domain root. Detect
// the prefix from the URL itself rather than hardcoding the repo name, so it keeps
// working if the repo is renamed.
const githubPagesPrefix = () =>
{
    if (!window.location.hostname.endsWith('.github.io')) return '';
    const [, repo] = window.location.pathname.split('/');
    return repo ? `/${repo}` : '';
};

export const BASE_PATH = githubPagesPrefix();

// Prefix an app-relative path (e.g. "/play?x=1") with BASE_PATH for navigation.
export function withBase (path: string): string
{
    return `${BASE_PATH}${path}`;
}

// window.location.pathname with BASE_PATH stripped, for route matching.
export function routePath (): string
{
    const { pathname } = window.location;
    return BASE_PATH && pathname.startsWith(BASE_PATH) ? (pathname.slice(BASE_PATH.length) || '/') : pathname;
}
