// Remembers who is playing (žák / veřejnost) so a platform restart can return to
// the character picker of the right role.
import { withBase } from './basePath';

export type Role = 'zaci' | 'verejnost';

const ROLE_KEY = 'manipulodia-role';
const NICK_KEY = 'manipulodia-prezdivka';

export function rememberRole (role: Role, prezdivka: string)
{
    localStorage.setItem(ROLE_KEY, role);
    localStorage.setItem(NICK_KEY, prezdivka);
}

export function rememberedRole (): Role | null
{
    const v = localStorage.getItem(ROLE_KEY);
    return v === 'zaci' || v === 'verejnost' ? v : null;
}

// Wipes the game state (chats, SMS, chosen avatar, counters) but keeps role + nickname,
// then lands on the character selection of the remembered role.
export function restartPlatform ()
{
    const role = rememberedRole();
    const nick = localStorage.getItem(NICK_KEY) ?? '';
    localStorage.clear();
    sessionStorage.clear();
    if (!role) { window.location.href = withBase('/welcome'); return; }
    localStorage.setItem(ROLE_KEY, role);
    localStorage.setItem(NICK_KEY, nick);
    const q = nick ? `?${new URLSearchParams({ prezdivka: nick }).toString()}` : '';
    window.location.href = withBase(`/${role}/postava${q}`);
}

// The nickname travels in the URL (?prezdivka=) only between the entry screens and /play. Every other page
// (/instagram, /snapchat, the apps, the scam-link page) links back to /play without it, so it is also kept in
// localStorage: pages store it when the URL has one, and read it back when it doesn't.
export function storeNickFromUrl ()
{
    const nick = new URLSearchParams(window.location.search).get('prezdivka');
    if (nick) localStorage.setItem(NICK_KEY, nick);
}

export function currentNick (): string
{
    return new URLSearchParams(window.location.search).get('prezdivka') ?? localStorage.getItem(NICK_KEY) ?? '';
}
