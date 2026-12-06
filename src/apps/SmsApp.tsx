import { useEffect, useRef, useState } from 'react';
import { SMS_EVENT, addOutgoingSms, addSms, loadSms, markSenderRead, type Sms } from '../instagram/sms';
import { rateContact, replyBySms, seedContestSms, smsPersona } from '../instagram/dm';
import { playerCharacter } from './player';
import { PersonAvatar } from './PersonAvatar';
import { useTypeToFocus } from './useTypeToFocus';
import { linkify } from './linkify';
import { ContactRatingCard } from '../components/ContactRatingCard';
import { ContactReportButton } from '../components/ContactReportButton';
import { chatEnded } from '../instagram/judge';
import './sms.css';

const clock = (t: number) => new Date(t).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
const initials = (name: string) => name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();

// SMS app of the in-game PC. Texts come from the same name the account has on Instagram / WhatsApp / TikTok,
// and the player can answer: the AI persona behind that name (e.g. Eliška) writes back as a text.
export function SmsApp ({ initialSender = null }: { initialSender?: string | null })
{
    // The fake contest's "you won!" text is waiting here the first time the SMS app is opened,
    // same as how Eliška is already waiting in Instagram's DMs. Seeded before the first read of
    // loadSms() (not in an effect) so it's already in `list` on the very first render.
    const [list, setList] = useState<Sms[]>(() => { seedContestSms(playerCharacter().gender); return loadSms(); });
    const [sender, setSender] = useState<string | null>(initialSender);
    const [input, setInput] = useState('');
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const bottomRef = useRef<HTMLDivElement | null>(null);
    const inputRef = useRef<HTMLInputElement | null>(null);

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
    const persona = thread ? smsPersona(thread.name) : null;
    const openThread = (name: string) => { setSender(name); setError(null); markSenderRead(name); };
    useTypeToFocus(inputRef, thread !== undefined && persona !== null, pending);

    // A text that arrives while the thread is open counts as read.
    const unreadHere = thread?.unread ?? 0;
    useEffect(() => { if (thread && unreadHere > 0) markSenderRead(thread.name); }, [thread, unreadHere]);
    useEffect(() => { bottomRef.current?.scrollIntoView({ block: 'end' }); }, [thread?.msgs.length, pending]);

    const submit = async () =>
    {
        const text = input.trim();
        if (!thread || !persona || !text || pending) return;
        setInput('');
        setError(null);
        addOutgoingSms(thread.name, text);
        setPending(true);

        try
        {
            const history = loadSms().filter(m => m.sender === thread.name);
            const reply = await replyBySms(persona, playerCharacter().gender, history);
            addSms(thread.name, reply, true);
            markSenderRead(thread.name);
            rateContact(persona, playerCharacter().gender);
        }
        catch (err)
        {
            setError(`Zpráva se nedoručila: ${err instanceof Error ? err.message : String(err)}`);
        }
        finally { setPending(false); }
    };

    if (thread)
    {
        return (
            <div className="sms-chat">
                <div className="sms-chat-head">
                    <button className="app-back" onClick={() => setSender(null)}>←</button>
                    {persona ? <PersonAvatar id={persona.id} size={34} /> : <div className="sms-avatar sms-avatar-small">{initials(thread.name)}</div>}
                    <div><b>{thread.name}</b><small>{pending ? 'píše…' : 'SMS'}</small></div>
                    {persona && <ContactReportButton user={persona} player={playerCharacter().gender} />}
                </div>
                <div className="sms-thread">
                    {thread.msgs.map(m => <div key={m.id} className={`sms-bubble ${m.from === 'me' ? 'me' : 'them'}`}>{linkify(m.text, thread.name)}<time>{clock(m.time)}</time></div>)}
                    {pending && <div className="sms-bubble them"><span className="sms-typing">píše…</span></div>}
                    {error && <div className="sms-error">{error}</div>}
                    {!persona && <div className="sms-noreply">Na tohoto odesílatele nelze odpovědět.</div>}
                    {persona && <ContactRatingCard id={persona.id} ended={chatEnded(persona.id, 'sms')} />}
                    <div ref={bottomRef} />
                </div>
                {persona && !chatEnded(persona.id, 'sms') && (
                    <div className="sms-input">
                        <input ref={inputRef} value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') void submit(); }} placeholder="Napiš SMS" disabled={pending} />
                        <button onClick={() => void submit()} disabled={pending || !input.trim()} aria-label="Odeslat">➤</button>
                    </div>
                )}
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
                        <span className={s.unread ? 'unread' : ''}>{s.last.from === 'me' ? '✓ ' : ''}{s.last.text}</span>
                    </div>
                    {s.unread > 0 && <i className="sms-dot" />}
                </button>
            ))}
        </div>
    );
}
