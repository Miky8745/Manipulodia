import { useEffect, useRef, useState } from 'react';
import { useTypeToFocus } from '../apps/useTypeToFocus';
import { ContactRatingCard } from './ContactRatingCard';
import { ContactReportButton } from './ContactReportButton';
import { REPORTABLE } from '../instagram/report';
import { chatEnded } from '../instagram/judge';
import { DM_USERS as ALL_DM_USERS, isOnInstagram, type DmUser, type Gender, type useDmThreads } from '../instagram/dm';

// Marek and the fake contest don't DM on Instagram (they live on WhatsApp / SMS instead - see dm.ts).
const DM_USERS = ALL_DM_USERS.filter(u => isOnInstagram(u.id));

export function DmAvatar ({ user, size }: { user: DmUser; size: number })
{
    const initials = user.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
    return (
        <div className="ig-dm-avatar" style={{ width: size, height: size, fontSize: size * 0.38, background: `linear-gradient(135deg, ${user.colors[0]}, ${user.colors[1]})` }}>
            {initials}
        </div>
    );
}

export function MessagesView ({ dm, player, onClose, initialId = null }: { dm: ReturnType<typeof useDmThreads>; player: Gender; onClose: () => void; initialId?: string | null })
{
    const [openId, setOpenId] = useState<string | null>(initialId && DM_USERS.some(u => u.id === initialId) ? initialId : null);
    const [input, setInput] = useState('');
    const bottomRef = useRef<HTMLDivElement | null>(null);
    const active = DM_USERS.find(u => u.id === openId) ?? null;
    const thread = active ? dm.store[active.id] : null;
    const inputRef = useRef<HTMLInputElement | null>(null);
    useTypeToFocus(inputRef, active !== null, dm.pending !== null);

    useEffect(() => { bottomRef.current?.scrollIntoView({ block: 'end' }); }, [thread?.msgs]);
    // Opened from a notice: the conversation counts as read.
    const { markRead } = dm;
    useEffect(() => { if (openId) markRead(openId); }, [openId, thread?.msgs.length, markRead]);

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
                    <button className="ig-back ig-back-pc" onClick={onClose}>← Zpět</button>
                    <b>Zprávy</b>
                    <button className="ig-back" onClick={dm.reset} aria-label="Vymazat zprávy">Vymazat</button>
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
                <button className="ig-back ig-back-pc" onClick={() => setOpenId(null)}>←</button>
                <span className="ig-dm-title"><DmAvatar user={active} size={28} /><span><b>{active.name}</b><small>{active.handle}</small></span></span>
                {REPORTABLE[active.id] ? <ContactReportButton user={active} player={player} /> : <span style={{ width: 20 }} />}
            </header>
            <div className="ig-dm-thread">
                <div className="ig-dm-intro"><DmAvatar user={active} size={72} /><b>{active.name}</b><small>{active.handle} · Nový uživatel</small></div>
                {thread.msgs.map((m, i) => (
                    <div key={i} className={`ig-dm-bubble ${m.from}`}>{m.text || <span className="ig-dm-typing">psaní…</span>}</div>
                ))}
                {dm.error && <div className="ig-dm-error">{dm.error}</div>}
                <ContactRatingCard id={active.id} ended={chatEnded(active.id, 'ig')} />
                <div ref={bottomRef} />
            </div>
            {!chatEnded(active.id, 'ig') && <div className="ig-dm-input">
                <input
                    ref={inputRef}
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') submit(); }}
                    placeholder="Napiš zprávu…"
                    disabled={dm.pending !== null}
                />
                <button onClick={submit} disabled={dm.pending !== null || !input.trim()}>Odeslat</button>
            </div>}
        </div>
    );
}
