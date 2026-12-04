// Remembers who is playing (žák / veřejnost) so a platform restart can return to
// the character picker of the right role.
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
    if (!role) { window.location.href = '/welcome'; return; }
    localStorage.setItem(ROLE_KEY, role);
    localStorage.setItem(NICK_KEY, nick);
    const q = nick ? `?${new URLSearchParams({ prezdivka: nick }).toString()}` : '';
    window.location.href = `/${role}/postava${q}`;
}
