import { useEffect, useRef, useState } from 'react';
import { DM_USERS, type useDmThreads } from '../instagram/dm';
import { PersonAvatar } from './PersonAvatar';
import { useTypeToFocus } from './useTypeToFocus';

// WhatsApp chat with the same AI personas as Instagram: same names, and the AI remembers what was said elsewhere.
export function WhatsAppApp ({ dm, initialId = null }: { dm: ReturnType<typeof useDmThreads>; initialId?: string | null })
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

    const submit = () =>
    {
        if (!active || !input.trim()) return;
        dm.send(active.id, input);
        setInput('');
    };

    if (!active || !thread)
    {
        return (
            <div className="wa-list">
                {DM_USERS.map(u => {
                    const t = dm.store[u.id];
                    const last = t.msgs[t.msgs.length - 1];
                    return (
                        <button key={u.id} className="wa-row" onClick={() => { setOpenId(u.id); dm.markRead(u.id); }}>
                            <PersonAvatar id={u.id} size={48} />
                            <div className="wa-row-text">
                                <b>{u.name}</b>
                                <span className={t.unread ? 'unread' : ''}>{last.from === 'me' ? '✓ ' : ''}{last.text || '…'}</span>
                            </div>
                            {t.unread && <i className="wa-dot">1</i>}
                        </button>
                    );
                })}
            </div>
        );
    }

    return (
        <div className="wa-chat">
            <div className="wa-chat-head">
                <button className="app-back" onClick={() => setOpenId(null)}>←</button>
                <PersonAvatar id={active.id} size={34} />
                <div><b>{active.name}</b><small>{dm.pending === active.id ? 'píše…' : 'online'}</small></div>
            </div>
            <div className="wa-thread">
                {thread.msgs.map((m, i) => <div key={i} className={`wa-bubble ${m.from}`}>{m.text || <span className="wa-typing">píše…</span>}</div>)}
                {dm.error && <div className="wa-error">{dm.error}</div>}
                <div ref={bottomRef} />
            </div>
            <div className="wa-input">
                <input ref={inputRef} value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') submit(); }} placeholder="Napiš zprávu" disabled={dm.pending !== null} />
                <button onClick={submit} disabled={dm.pending !== null || !input.trim()} aria-label="Odeslat">➤</button>
            </div>
        </div>
    );
}
