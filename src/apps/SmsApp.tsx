import { useEffect, useState } from 'react';
import { SMS_EVENT, loadSms, markSenderRead, type Sms } from '../instagram/sms';
import './sms.css';

const clock = (t: number) => new Date(t).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
const initials = (name: string) => name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();

// SMS app of the in-game PC. Messages only arrive here, from the same name the account has on
// Instagram / WhatsApp / TikTok; replying is not possible, like with automated senders.
export function SmsApp ({ initialSender = null }: { initialSender?: string | null })
{
    const [list, setList] = useState<Sms[]>(loadSms);
    const [sender, setSender] = useState<string | null>(initialSender);

    useEffect(() => { if (initialSender) markSenderRead(initialSender); }, [initialSender]);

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

    const thread = senders.find(s => s.name === sender);
    const openThread = (name: string) => { setSender(name); markSenderRead(name); };

    if (thread)
    {
        return (
            <div className="sms-thread">
                <button className="app-back" onClick={() => setSender(null)}>← Všechny zprávy</button>
                <h3 className="sms-title">{thread.name}</h3>
                {thread.msgs.map(m => <div key={m.id} className="sms-bubble">{m.text}<time>{clock(m.time)}</time></div>)}
                <div className="sms-noreply">Na tohoto odesílatele nelze odpovědět.</div>
            </div>
        );
    }

    if (senders.length === 0) return <div className="sms-empty">Zatím žádné SMS.</div>;

    return (
        <div>
            {senders.map(s => (
                <button key={s.name} className="sms-row" onClick={() => openThread(s.name)}>
                    <div className="sms-avatar">{initials(s.name)}</div>
                    <div className="sms-row-text">
                        <div><b>{s.name}</b><time>{clock(s.last.time)}</time></div>
                        <span className={s.unread ? 'unread' : ''}>{s.last.text}</span>
                    </div>
                    {s.unread > 0 && <i className="sms-dot" />}
                </button>
            ))}
        </div>
    );
}
