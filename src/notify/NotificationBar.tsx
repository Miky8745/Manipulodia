import { useEffect, useState } from 'react';
import { NOTICE_EVENT, noticeUrl, type Notice } from './notice';
import { playerCharacter } from '../apps/player';
import './notify.css';

const APP_LABEL = { instagram: 'Instagram', whatsapp: 'WhatsApp', sms: 'SMS' } as const;
const APP_ICON = { instagram: '📷', whatsapp: '💬', sms: '✉️' } as const;
const SHOWN_MS = 7000;

// Slides down from the top; a click opens the app (and the conversation) in the internet.
export function NotificationBar ()
{
    const [queue, setQueue] = useState<Notice[]>([]);
    const current = queue[0];

    useEffect(() => {
        const onNotice = (e: Event) => setQueue(q => [...q, (e as CustomEvent<Notice>).detail]);
        window.addEventListener(NOTICE_EVENT, onNotice);
        return () => window.removeEventListener(NOTICE_EVENT, onNotice);
    }, []);

    useEffect(() => {
        if (!current) return;
        const timer = window.setTimeout(() => setQueue(q => q.slice(1)), SHOWN_MS);
        return () => window.clearTimeout(timer);
    }, [current]);

    // Enter opens the notice that is on screen. In a text field it only does so while the field is empty
    // (with text typed in, Enter sends the message there).
    useEffect(() => {
        if (!current) return;

        const onKey = (e: KeyboardEvent) =>
        {
            if (e.key !== 'Enter' || e.repeat) return;
            const target = e.target instanceof HTMLElement ? e.target : null;
            if (target)
            {
                const isField = ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
                const text = isField ? (target as HTMLInputElement).value : target.isContentEditable ? target.textContent : '';
                if ((isField || target.isContentEditable) && text?.trim()) return;
            }
            e.preventDefault();
            window.location.href = noticeUrl(current, playerCharacter().id);
        };

        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [current]);

    if (!current) return null;

    return (
        <button className={`notice notice-${current.app}`} onClick={() => { window.location.href = noticeUrl(current, playerCharacter().id); }}>
            <span className="notice-icon">{APP_ICON[current.app]}</span>
            <span className="notice-text">
                <b>{current.title}</b>
                <span>{current.text}</span>
            </span>
            <small>{APP_LABEL[current.app]} · teď · Enter</small>
        </button>
    );
}
