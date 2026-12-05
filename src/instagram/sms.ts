import { notify } from '../notify/notice';

// SMS inbox shared by the Instagram page (where the AI "sends" texts), the SMS page on the PC
// and the game scene (unread badge). Stored in localStorage so it survives page changes.
// `from` is 'me' for the player's own replies (missing = a received message).
export interface Sms { id: string; sender: string; text: string; time: number; read: boolean; from?: 'me' | 'them'; }

const KEY = 'ig-sms-v1';
export const SMS_EVENT = 'ig-sms-changed';

export function loadSms (): Sms[]
{
    try
    {
        const parsed = JSON.parse(localStorage.getItem(KEY) ?? '[]');
        return Array.isArray(parsed) ? parsed as Sms[] : [];
    }
    catch { return []; }
}

function save (list: Sms[])
{
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage full or blocked */ }
    window.dispatchEvent(new Event(SMS_EVENT));
}

// Sender is the same display name the account has on Instagram, e.g. "Velká soutěž CZ".
export function addSms (sender: string, text: string, quiet = false): Sms
{
    const sms: Sms = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, sender, text: text.trim(), time: Date.now(), read: false };
    save([...loadSms(), sms]);
    if (!quiet) notify({ app: 'sms', title: sender, text: sms.text, thread: sender });
    return sms;
}

// The player's own reply in the thread with `sender`.
export function addOutgoingSms (sender: string, text: string): Sms
{
    const sms: Sms = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, sender, text: text.trim(), time: Date.now(), read: true, from: 'me' };
    save([...loadSms(), sms]);
    return sms;
}

export function markSenderRead (sender: string)
{
    const list = loadSms();
    if (list.some(s => s.sender === sender && !s.read)) save(list.map(s => (s.sender === sender ? { ...s, read: true } : s)));
}

export const unreadSmsCount = () => loadSms().filter(s => !s.read).length;

// Wipes every SMS thread (see dm.ts's reset, which clears Instagram/WhatsApp and SMS together).
export function clearSms ()
{
    try { localStorage.removeItem(KEY); } catch { /* storage blocked */ }
    window.dispatchEvent(new Event(SMS_EVENT));
}
