import { useEffect, useState } from 'react';
import { SMS_EVENT, loadSms, markSenderRead, type Sms } from './instagram/sms';
import './SmsPage.css';

const clock = (t: number) => new Date(t).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
const initials = (name: string) => name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();

// SMS app on the in-game PC. Messages only arrive here (the sender is the same name as on Instagram);
// replying is not possible, like with real automated senders.
function SmsPage ()
{
    const [list, setList] = useState<Sms[]>(loadSms);
    const [open, setOpen] = useState<string | null>(null);

    useEffect(() => {
        const refresh = () => setList(loadSms());
        window.addEventListener(SMS_EVENT, refresh);
        window.addEventListener('storage', refresh);
        return () => { window.removeEventListener(SMS_EVENT, refresh); window.removeEventListener('storage', refresh); };
    }, []);

    const senders = [...new Set(list.map(s => s.sender))]
        .map(name => {
            const msgs = list.filter(s => s.sender === name);
            return { name, msgs, last: msgs[msgs.length - 1], unread: msgs.filter(m => !m.read).length };
        })
        .sort((a, b) => b.last.time - a.last.time);

    const openThread = (name: string) => { setOpen(name); markSenderRead(name); };
    const thread = senders.find(s => s.name === open);

    return (
        <div className="sms-page">
            <div className="sms-phone">
                <header className="sms-header">
                    {thread
                        ? <button onClick={() => setOpen(null)}>← Zprávy</button>
                        : <button onClick={() => window.history.back()}>← Zpět na PC</button>}
                    <b>{thread ? thread.name : 'Zprávy'}</b>
                    <span style={{ width: 80 }} />
                </header>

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

export default SmsPage;
