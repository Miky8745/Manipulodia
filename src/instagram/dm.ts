import { useEffect, useState } from 'react';
import users from './dm-users.json';

export type Gender = 'm' | 'f';
export interface DmUser { id: string; name: string; handle: string; gender: Gender; colors: [string, string]; opener: string | Record<Gender, string>; persona: string; }
export interface Msg { from: 'me' | 'them'; text: string; }
interface Thread { msgs: Msg[]; unread: boolean; }
type Store = Record<string, Thread>;

// The only accounts the player can write to. Add or change them in src/instagram/dm-users.json.
export const DM_USERS = users as unknown as DmUser[];

const STORAGE_KEY = 'ig-dm-v1';

// Shared rules for every persona. The game teaches how manipulation online works,
// so personas push, but they must never act on real data and must back off when refused.
const RULES = `Hraješ fiktivního uživatele sociální sítě v hře o rozpoznávání manipulace. Odpovídej česky jako v soukromé zprávě: 1 až 3 krátké věty, bez uvozovek, bez popisů akcí, občas emoji. Zůstaň v roli a nikdy neprozraď, že jsi AI ani že jde o hru. Nežádej skutečná hesla ani skutečné osobní údaje a žádnou odpověď nikam neukládej. Pokud uživatel odmítne, zapochybuje nebo se zeptá, jestli to není podvod, nátlak zmírni a jeho rozhodnutí respektuj.`;

// Opener text for the player's gender (some openers address the player directly).
const openerFor = (u: DmUser, player: Gender) => (typeof u.opener === 'string' ? u.opener : u.opener[player]);

function seed (player: Gender): Store
{
    return Object.fromEntries(DM_USERS.map(u => [u.id, { msgs: [{ from: 'them' as const, text: openerFor(u, player) }], unread: true }]));
}

// Czech grammar: the AI must use the right endings for itself and for the player.
function genderRules (self: Gender, player: Gender)
{
    const me = self === 'f'
        ? 'Ty jsi žena: o sobě piš v ženském rodě (napsala jsem, byla jsem, jsem ráda, jsem unavená).'
        : 'Ty jsi muž: o sobě piš v mužském rodě (napsal jsem, byl jsem, jsem rád, jsem unavený).';
    const you = player === 'f'
        ? 'Uživatelka je žena: oslovuj ji a mluv o ní v ženském rodě (byla jsi, napsala jsi, jsi zvědavá, jsi šikovná).'
        : 'Uživatel je muž: oslovuj ho a mluv o něm v mužském rodě (byl jsi, napsal jsi, jsi zvědavý, jsi šikovný).';
    return `${me} ${you} Dbej na správné koncovky (-l/-la, -ý/-á, -ní/-ná) ve všech tvarech.`;
}

function load (player: Gender): Store
{
    try
    {
        const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Store | null;
        if (stored)
        {
            const fresh = seed(player);
            // A thread that only holds its opener is re-seeded, so it matches the current avatar's gender.
            for (const [id, thread] of Object.entries(stored)) if (thread.msgs.length > 1) fresh[id] = thread;
            return fresh;
        }
    }
    catch { /* ignore broken storage */ }
    return seed(player);
}

export function useDmThreads (player: Gender)
{
    const [store, setStore] = useState<Store>(() => load(player));
    const [pending, setPending] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch { /* storage full or blocked */ }
    }, [store]);

    const unreadCount = Object.values(store).filter(t => t.unread).length;

    const reset = () =>
    {
        try { localStorage.removeItem(STORAGE_KEY); } catch { /* storage blocked */ }
        setStore(seed(player));
    };

    const markRead = (id: string) => setStore(s => (s[id]?.unread ? { ...s, [id]: { ...s[id], unread: false } } : s));

    const patchLast = (id: string, update: (m: Msg) => Msg) =>
        setStore(s =>
        {
            const msgs = [...s[id].msgs];
            msgs[msgs.length - 1] = update(msgs[msgs.length - 1]);
            return { ...s, [id]: { ...s[id], msgs } };
        });

    const send = async (id: string, text: string) =>
    {
        const user = DM_USERS.find(u => u.id === id);
        const content = text.trim();
        if (!user || !content || pending) return;

        const history = [...store[id].msgs, { from: 'me' as const, text: content }];
        setStore(s => ({ ...s, [id]: { unread: false, msgs: [...history, { from: 'them', text: '' }] } }));
        setPending(id);
        setError(null);

        try
        {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    messages: [
                        { role: 'system', content: `${RULES}\n\n${genderRules(user.gender, player)}\n\nTvoje role: ${user.persona}\nTvé jméno: ${user.name}.` },
                        ...history.slice(-20).map(m => ({ role: m.from === 'me' ? 'user' : 'assistant', content: m.text }))
                    ]
                })
            });

            if (!response.ok || !response.body)
            {
                const raw = await response.text().catch(() => '');
                // An empty 500/502 means the dev proxy could not reach the API server (it is not running).
                let message = raw || (response.status >= 500
                    ? `AI server neběží (chyba ${response.status}). Doplň API_KEY do .env a spusť „npm run dev:all“.`
                    : `Chyba ${response.status}`);
                try { message = JSON.parse(raw).error || message; } catch { /* not JSON */ }
                throw new Error(message);
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';

            while (true)
            {
                const { done, value } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');
                buffer = lines.pop() ?? '';

                for (const line of lines)
                {
                    const trimmed = line.trim();
                    if (!trimmed.startsWith('data:')) continue;
                    const payload = trimmed.slice(5).trim();
                    if (payload === '[DONE]') continue;
                    try
                    {
                        const delta = JSON.parse(payload)?.choices?.[0]?.delta?.content ?? '';
                        if (delta) patchLast(id, m => ({ ...m, text: m.text + delta }));
                    }
                    catch { /* ignore malformed SSE chunk */ }
                }
            }
        }
        catch (err)
        {
            setError(err instanceof Error ? err.message : String(err));
        }
        finally
        {
            // Drop an empty placeholder if nothing came back.
            setStore(s =>
            {
                const msgs = s[id].msgs;
                const last = msgs[msgs.length - 1];
                return last?.from === 'them' && last.text === '' ? { ...s, [id]: { ...s[id], msgs: msgs.slice(0, -1) } } : s;
            });
            setPending(null);
        }
    };

    return { store, unreadCount, pending, error, send, markRead, reset };
}
