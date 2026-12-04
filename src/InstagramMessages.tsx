import { useEffect, useRef, useState } from 'react';
import users from './instagram/dm-users.json';

export type Gender = 'm' | 'f';
interface DmUser { id: string; name: string; handle: string; gender: Gender; colors: [string, string]; opener: string | Record<Gender, string>; persona: string; }
interface Msg { from: 'me' | 'them'; text: string; }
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
                let message = raw || `Chyba ${response.status}`;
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

    return { store, unreadCount, pending, error, send, markRead };
}

function DmAvatar ({ user, size }: { user: DmUser; size: number })
{
    const initials = user.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
    return (
        <div className="ig-dm-avatar" style={{ width: size, height: size, fontSize: size * 0.38, background: `linear-gradient(135deg, ${user.colors[0]}, ${user.colors[1]})` }}>
            {initials}
        </div>
    );
}

export function MessagesView ({ dm, onClose }: { dm: ReturnType<typeof useDmThreads>; onClose: () => void })
{
    const [openId, setOpenId] = useState<string | null>(null);
    const [input, setInput] = useState('');
    const bottomRef = useRef<HTMLDivElement | null>(null);
    const active = DM_USERS.find(u => u.id === openId) ?? null;
    const thread = active ? dm.store[active.id] : null;

    useEffect(() => { bottomRef.current?.scrollIntoView({ block: 'end' }); }, [thread?.msgs]);

    const open = (id: string) => { setOpenId(id); dm.markRead(id); };

    const submit = () =>
    {
        if (!active || !input.trim()) return;
        dm.send(active.id, input);
        setInput('');
    };

    if (!active || !thread)
    {
        return (
            <div className="ig-dm">
                <header className="ig-header">
                    <button className="ig-back" onClick={onClose}>← Zpět</button>
                    <b>Zprávy</b>
                    <span style={{ width: 40 }} />
                </header>
                <div className="ig-dm-list">
                    {DM_USERS.map(u =>
                    {
                        const last = dm.store[u.id].msgs[dm.store[u.id].msgs.length - 1];
                        const unread = dm.store[u.id].unread;
                        return (
                            <button key={u.id} className="ig-dm-row" onClick={() => open(u.id)}>
                                <DmAvatar user={u} size={52} />
                                <div className="ig-dm-row-text">
                                    <b>{u.name}</b>
                                    <span className={unread ? 'unread' : ''}>{last.from === 'me' ? 'Ty: ' : ''}{last.text || '…'}</span>
                                </div>
                                {unread && <i className="ig-dm-dot" />}
                            </button>
                        );
                    })}
                </div>
            </div>
        );
    }

    return (
        <div className="ig-dm">
            <header className="ig-header">
                <button className="ig-back" onClick={() => setOpenId(null)}>←</button>
                <span className="ig-dm-title"><DmAvatar user={active} size={28} /><span><b>{active.name}</b><small>{active.handle}</small></span></span>
                <span style={{ width: 20 }} />
            </header>
            <div className="ig-dm-thread">
                <div className="ig-dm-intro"><DmAvatar user={active} size={72} /><b>{active.name}</b><small>{active.handle} · Nový uživatel</small></div>
                {thread.msgs.map((m, i) => (
                    <div key={i} className={`ig-dm-bubble ${m.from}`}>{m.text || <span className="ig-dm-typing">psaní…</span>}</div>
                ))}
                {dm.error && <div className="ig-dm-error">Zpráva se nedoručila: {dm.error}</div>}
                <div ref={bottomRef} />
            </div>
            <div className="ig-dm-input">
                <input
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') submit(); }}
                    placeholder="Napiš zprávu…"
                    disabled={dm.pending !== null}
                />
                <button onClick={submit} disabled={dm.pending !== null || !input.trim()}>Odeslat</button>
            </div>
        </div>
    );
}
