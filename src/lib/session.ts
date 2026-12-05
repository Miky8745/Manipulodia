// Remembers who is playing (žák / veřejnost) so a platform restart can return to
// the character picker of the right role.
import { withBase } from './basePath';
import { syncProgress } from '../ai/progress';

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

// A new game (restart with R, or a new player on the entry screen) starts from zero: all chats (Instagram, WhatsApp,
// SMS), the hack lock, the Snapchat task and the notification counters are erased. Role, nickname and the teacher's
// per-class game IDs survive.
const GENDER_KEY = 'manipulodia-pohlavi';
const KEEP_KEYS = [ROLE_KEY, NICK_KEY, 'manipulodia-hra-id-v1', 'manipulodia-trida', 'manipulodia-player-id', 'manipulodia-navod-v1', GENDER_KEY];

// Whether the player plays a girl ('f') or a boy ('m'), chosen on the character page. The AI chats (the old man,
// the older boys, the internet) use it for the Czech -l / -la endings. null until the player has chosen.
export type Gender = 'm' | 'f';
export function playerGender (): Gender | null
{
    const v = localStorage.getItem(GENDER_KEY);
    return v === 'm' || v === 'f' ? v : null;
}
// Picks the right Czech ending for the player's gender in texts written with both forms: "udělal(a)", "chtěl/a",
// "tichý/tichá". The narrator's and the player's lines use it, so a girl reads -la / -á and a boy -l / -ý.
export function genderize (text: string): string
{
    const girl = playerGender() === 'f';
    return text
        .replace(/(\p{L}+)\(a\)/gu, (_, w: string) => (girl ? `${w}a` : w))
        .replace(/(\p{L}+)\/a(?![\p{L}])/gu, (_, w: string) => (girl ? `${w}a` : w))
        .replace(/(\p{L}+)\/(\p{L}+)/gu, (all, m: string, f: string) => {
            let k = 0;
            while (k < m.length && k < f.length && m[k] === f[k]) k++;
            return k >= 3 ? (girl ? f : m) : all;
        });
}

export function setPlayerGender (gender: Gender)
{
    localStorage.setItem(GENDER_KEY, gender);
}

export function resetGameState ()
{
    const kept = KEEP_KEYS.map(key => [key, localStorage.getItem(key)] as const);
    localStorage.clear();
    sessionStorage.clear();
    for (const [key, value] of kept) if (value !== null) localStorage.setItem(key, value);
}

// Wipes the game state (chats, SMS, chosen avatar, counters) but keeps role + nickname,
// then lands on the character selection of the remembered role.
export function restartPlatform ()
{
    const role = rememberedRole();
    const nick = localStorage.getItem(NICK_KEY) ?? '';
    // The student stays in the class: its code and player id survive, only the progress starts again from zero.
    const kept = ['manipulodia-trida', 'manipulodia-player-id', 'manipulodia-navod-v1', GENDER_KEY].map(key => [key, localStorage.getItem(key)] as const);
    localStorage.clear();
    sessionStorage.clear();
    for (const [key, value] of kept) if (value !== null) localStorage.setItem(key, value);
    syncProgress();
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
