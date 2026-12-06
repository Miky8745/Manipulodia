import { Fragment, useEffect, useRef, useState } from 'react';
import { DM_USERS as ALL_DM_USERS, isOnWhatsApp, type useDmThreads } from '../instagram/dm';
import { PersonAvatar } from './PersonAvatar';
import { useTypeToFocus } from './useTypeToFocus';
import { MAMKA_HISTORY, MAMKA_ID, MAMKA_LINK_TITLE, MAMKA_NAME, clockOf, dayLabel, mamkaText, useMamka } from './mamka';
import { playerCharacter } from './player';
import { withBase } from '../lib/basePath';
import { ContactRatingCard } from '../components/ContactRatingCard';
import { ContactReportButton } from '../components/ContactReportButton';
import { chatEnded } from '../instagram/judge';

// WhatsApp chat with the same AI personas as Instagram: same names, and the AI remembers what was said elsewhere.
export function WhatsAppApp ({ dm, initialId = null }: { dm: ReturnType<typeof useDmThreads>; initialId?: string | null })
{
    // Contacts that are on WhatsApp so far (Eliška and Marek only after they wrote that they wrote there).
    const DM_USERS = ALL_DM_USERS.filter(u => isOnWhatsApp(u.id));
    const player = playerCharacter();
    const mamka = useMamka(player.label);
    const [openId, setOpenId] = useState<string | null>(initialId && (initialId === MAMKA_ID || DM_USERS.some(u => u.id === initialId)) ? initialId : null);
    const [input, setInput] = useState('');
    const bottomRef = useRef<HTMLDivElement | null>(null);
    const active = DM_USERS.find(u => u.id === openId) ?? null;
    const thread = active ? dm.store[active.id] : null;
    const inputRef = useRef<HTMLInputElement | null>(null);
    useTypeToFocus(inputRef, active !== null, dm.pending !== null);

    useEffect(() => { bottomRef.current?.scrollIntoView({ block: 'end' }); }, [thread?.msgs, openId, mamka.delivered]);
    // Opened from a notice: the conversation counts as read.
    const { markRead } = dm;
    useEffect(() => { if (openId) markRead(openId); }, [openId, thread?.msgs.length, markRead]);

    const submit = () =>
    {
        if (!active || !input.trim()) return;
        dm.send(active.id, input);
        setInput('');
    };

    // Opened Mamka's chat counts as read.
    const { markRead: markMamkaRead } = mamka;
    useEffect(() => { if (openId === MAMKA_ID) markMamkaRead(); }, [openId, markMamkaRead]);

    if (openId === MAMKA_ID)
    {
        return (
            <div className="wa-chat">
                <div className="wa-chat-head">
                    <button className="app-back" onClick={() => setOpenId(null)}>←</button>
                    <PersonAvatar id={MAMKA_ID} size={34} />
                    <div><b>{MAMKA_NAME}</b><small>online</small></div>
                </div>
                <div className="wa-thread">
                    {MAMKA_HISTORY.map((m, i) => (
                        <Fragment key={i}>
                            {(i === 0 || MAMKA_HISTORY[i - 1].daysAgo !== m.daysAgo) && <div className="wa-day">{dayLabel(m.daysAgo)}</div>}
                            <div className={`wa-bubble ${m.from}`}>{m.text}<time className="wa-time">{m.time}</time></div>
                        </Fragment>
                    ))}
                    {mamka.delivered && (
                        <>
                            <div className="wa-day">Dnes</div>
                            <div className="wa-bubble them">
                                {mamkaText(player.label)}
                                <br />
                                <a className="msg-link" href={withBase(`/google?${new URLSearchParams({ postava: player.id, clanek: 'manipulace', zpet: 'whatsapp' }).toString()}`)}>{MAMKA_LINK_TITLE}</a>
                                <time className="wa-time">{clockOf(mamka.deliveredAt ?? Date.now())}</time>
                            </div>
                        </>
                    )}
                    <div ref={bottomRef} />
                </div>
                <div className="wa-input">
                    <input placeholder="Mamka teď nemůže odpovídat" disabled />
                    <button disabled aria-label="Odeslat">➤</button>
                </div>
            </div>
        );
    }

    if (!active || !thread)
    {
        return (
            <div className="wa-list">
                {(
                    <button className="wa-row" onClick={() => setOpenId(MAMKA_ID)}>
                        <PersonAvatar id={MAMKA_ID} size={48} />
                        <div className="wa-row-text">
                            <b>{MAMKA_NAME}</b>
                            <span className={mamka.unread ? 'unread' : ''}>{mamka.delivered ? MAMKA_LINK_TITLE : MAMKA_HISTORY[MAMKA_HISTORY.length - 1].text}</span>
                        </div>
                        {mamka.unread && <i className="wa-dot">1</i>}
                    </button>
                )}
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
                <ContactReportButton user={active} player={player.gender} />
            </div>
            <div className="wa-thread">
                {thread.msgs.map((m, i) => <div key={i} className={`wa-bubble ${m.from}`}>{m.text || <span className="wa-typing">píše…</span>}</div>)}
                {dm.error && <div className="wa-error">{dm.error}</div>}
                <ContactRatingCard id={active.id} ended={chatEnded(active.id, 'wa')} />
                <div ref={bottomRef} />
            </div>
            {!chatEnded(active.id, 'wa') && <div className="wa-input">
                <input ref={inputRef} value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') submit(); }} placeholder="Napiš zprávu" disabled={dm.pending !== null} />
                <button onClick={submit} disabled={dm.pending !== null || !input.trim()} aria-label="Odeslat">➤</button>
            </div>}
        </div>
    );
}
