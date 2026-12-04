import { useEffect, useState } from 'react';
import { EventBus } from './game/EventBus';
import { SMS_EVENT, loadSms, markSenderRead, type Sms } from './instagram/sms';
import './SmsPanel.css';

const clock = (t: number) => new Date(t).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
const initials = (name: string) => name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();

// SMS app window inside the in-game PC (internet environment). Opened by the Chat tile.
// Messages only arrive here, from the same name the account has on Instagram; replying is not possible.
export function SmsPanel ()
{
    const [open, setOpen] = useState(false);
    const [list, setList] = useState<Sms[]>(loadSms);
    const [sender, setSender] = useState<string | null>(null);

    const close = () =>
    {
        setOpen(false);
        setSender(null);
        EventBus.emit('sms-closed');
    };

    useEffect(() => {
        const onOpen = () => { setList(loadSms()); setOpen(true); };
        const onOnlineState = (inOnlineWorld: boolean) => { if (!inOnlineWorld) { setOpen(false); setSender(null); } };
        const refresh = () => setList(loadSms());

        const onAppOpen = () => { setOpen(false); setSender(null); };
        EventBus.on('sms-open', onOpen);
        EventBus.on('app-open', onAppOpen);
        EventBus.on('online-world-state', onOnlineState);
        window.addEventListener(SMS_EVENT, refresh);
        return () => {
            EventBus.off('sms-open', onOpen);
            EventBus.off('app-open', onAppOpen);
            EventBus.off('online-world-state', onOnlineState);
            window.removeEventListener(SMS_EVENT, refresh);
        };
    }, []);

    if (!open) return null;

    const senders = [...new Set(list.map(s => s.sender))]
        .map(name => {
            const msgs = list.filter(s => s.sender === name);
            return { name, msgs, last: msgs[msgs.length - 1], unread: msgs.filter(m => !m.read).length };
        })
        .sort((a, b) => b.last.time - a.last.time);

    const thread = senders.find(s => s.name === sender);
    const openThread = (name: string) => { setSender(name); markSenderRead(name); };

    return (
        <div className="sms-window" role="dialog" aria-label="Zprávy">
            <header className="sms-header">
                {thread ? <button onClick={() => setSender(null)}>← Zprávy</button> : <span style={{ width: 70 }} />}
                <b>{thread ? thread.name : 'Zprávy'}</b>
                <button onClick={close} aria-label="Zavřít">✕</button>
            </header>

            <div className="sms-body">
                {!thread && (senders.length === 0
                    ? <div className="sms-empty">Zatím žádné SMS.</div>
                    : senders.map(s => (
                        <button key={s.name} className="sms-row" onClick={() => openThread(s.name)}>
                            <div className="sms-avatar">{initials(s.name)}</div>
                            <div className="sms-row-text">
                                <div><b>{s.name}</b><time>{clock(s.last.time)}</time></div>
                                <span className={s.unread ? 'unread' : ''}>{s.last.text}</span>
                            </div>
                            {s.unread > 0 && <i className="sms-dot" />}
                        </button>
                    )))}

                {thread && (
                    <div className="sms-thread">
                        {thread.msgs.map(m => (
                            <div key={m.id} className="sms-bubble">{m.text}<time>{clock(m.time)}</time></div>
                        ))}
                        <div className="sms-noreply">Na tohoto odesílatele nelze odpovědět.</div>
                    </div>
                )}
            </div>
        </div>
    );
}
