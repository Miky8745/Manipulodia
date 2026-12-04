import { useEffect, useState } from 'react';
import users from './dm-users.json';
import { addSms, loadSms } from './sms';
import { notify } from '../notify/notice';

export type Gender = 'm' | 'f';
export type Kind = 'post' | 'reel' | 'story';
export interface DmUser
{
    id: string; name: string; handle: string; gender: Gender; colors: [string, string];
    opener: string | Record<Gender, string>;
    waOpener?: string; // first WhatsApp message (defaults to the Instagram opener)
    persona: string;
    photo: Record<Kind, string[]>;
    post: { caption: string; likes: number; comments: number; time: string };
    tiktok: { kind: Kind; caption: string; audio: string; likes: number }[];
}

// Where the player talks to the personas. Each channel keeps its own history, but the AI sees the others.
export type Channel = 'ig' | 'wa';
const STORAGE_KEYS: Record<Channel, string> = { ig: 'ig-dm-v1', wa: 'wa-dm-v1' };
export type Medium = Channel | 'sms';
const MEDIUM_NAMES: Record<Medium, string> = { ig: 'Instagramu', wa: 'WhatsAppu', sms: 'SMS' };
export interface Msg { from: 'me' | 'them'; text: string; }
interface Thread { msgs: Msg[]; unread: boolean; }
type Store = Record<string, Thread>;

// The only accounts the player can write to. Add or change them in src/instagram/dm-users.json.
export const DM_USERS = users as unknown as DmUser[];


// Shared rules for every persona. The game teaches how manipulation online works,
// so personas push, but they must never act on real data and must back off when refused.
const RULES = `Hraješ fiktivního uživatele sociální sítě v hře o rozpoznávání manipulace. Odpovídej česky jako v soukromé zprávě: 1 až 3 krátké věty, bez uvozovek, bez popisů akcí, občas emoji. Zůstaň v roli a nikdy neprozraď, že jsi AI ani že jde o hru. Nežádej skutečná hesla ani skutečné osobní údaje a žádnou odpověď nikam neukládej. Pokud uživatel odmítne, zapochybuje nebo se zeptá, jestli to není podvod, nátlak zmírni a jeho rozhodnutí respektuj.

SMS: kdykoli napíšeš, že uživateli posíláš nebo jsi poslal SMS, MUSÍŠ na úplný konec odpovědi připojit značku [SMS: text zprávy]. Značku uživatel v chatu neuvidí, text se mu objeví jako SMS v telefonu od odesílatele s tvým jménem. Text SMS piš česky, krátce a věrohodně, odkazy dávej jen na vymyšlené domény končící .example. Bez toho, že to napíšeš do chatu, SMS neposílej.`;

// [SMS: ...] markers in a model reply. Partial markers are hidden while the reply is still streaming.
const SMS_MARKER = /\[SMS:\s*([^\]]+)\]/g;
const PARTIAL_MARKER = /\[(?:S|SM|SMS|SMS:[^\]]*)?$/;
const hideMarkers = (text: string) => text.replace(SMS_MARKER, '').replace(PARTIAL_MARKER, '').trimEnd();

// Output check: the model sometimes glitches into scripts a Czech chat never uses (Chinese, Japanese, Korean,
// Cyrillic, Arabic, Hebrew, Thai, Indic, full-width forms) or emits a broken-encoding character.
// eslint-disable-next-line no-misleading-character-class -- ranges intentionally cover whole scripts, combining marks included
const FOREIGN_SCRIPT = /[Ѐ-ԯ֐-ۿݐ-ݿऀ-෿฀-໿ᄀ-ᇿ぀-ヿ㐀-䶿一-鿿ꥠ-꥿가-힯豈-﫿＀-￯�]/;
export const MAX_ATTEMPTS = 10;
export const isCleanReply = (reply: string) => !FOREIGN_SCRIPT.test(reply) && hideMarkers(reply).trim().length > 0;

interface ApiMessage { role: string; content: string; }

// One full model reply (SSE stream collected into a string). Throws on HTTP errors.
async function requestReply (messages: ApiMessage[]): Promise<string>
{
    const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages })
    });

    if (!response.ok || !response.body)
    {
        const raw = await response.text().catch(() => '');
        // An empty 500/502 means the dev proxy could not reach the API server (it is not running).
        let message = raw || (response.status >= 500
            ? `AI server neběží (chyba ${response.status}). Doplň API_KEY do .env a spusť „npm run dev:all“.`
            : `Chyba ${response.status}`);
        try { message = JSON.parse(raw).error || message; } catch { /* not JSON */ }
        throw new Error(message);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let reply = '';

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
            try { reply += JSON.parse(payload)?.choices?.[0]?.delta?.content ?? ''; }
            catch { /* ignore malformed SSE chunk */ }
        }
    }

    return reply;
}

// Opener text for the player's gender (some openers address the player directly).
const openerFor = (u: DmUser, player: Gender, channel: Channel) =>
    (channel === 'wa' && u.waOpener) ? u.waOpener : (typeof u.opener === 'string' ? u.opener : u.opener[player]);

function seed (player: Gender, channel: Channel): Store
{
    return Object.fromEntries(DM_USERS.map(u => [u.id, { msgs: [{ from: 'them' as const, text: openerFor(u, player, channel) }], unread: true }]));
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

function load (player: Gender, channel: Channel): Store
{
    try
    {
        const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS[channel]) ?? 'null') as Store | null;
        if (stored)
        {
            const fresh = seed(player, channel);
            // A thread that only holds its opener is re-seeded, so it matches the current avatar's gender.
            for (const [id, thread] of Object.entries(stored)) if (thread.msgs.length > 1) fresh[id] = thread;
            return fresh;
        }
    }
    catch { /* ignore broken storage */ }
    return seed(player, channel);
}

// What the persona already did elsewhere, so it knows it is the same person on every channel.
function crossChannelContext (user: DmUser, medium: Medium): string
{
    const parts: string[] = [];

    for (const other of (['ig', 'wa'] as Channel[]).filter(c => c !== medium))
    {
        try
        {
            const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS[other]) ?? 'null') as Store | null;
            const msgs = stored?.[user.id]?.msgs ?? [];
            if (msgs.some(m => m.from === 'me'))
            {
                parts.push(`Na ${MEDIUM_NAMES[other]} jste si psali (poslední zprávy): ${msgs.slice(-6).map(m => `${m.from === 'me' ? 'uživatel' : 'ty'}: ${m.text}`).join(' | ')}`);
            }
        }
        catch { /* ignore broken storage */ }
    }

    const sms = loadSms().filter(m => m.sender === user.name).slice(-3);
    if (sms.length > 0) parts.push(`SMS, které jsi uživateli poslal(a): ${sms.map(m => m.text).join(' | ')}`);
    if (user.tiktok.length > 0) parts.push(`Na TikToku máš účet @${user.handle}, naposledy jsi zveřejnil(a) video: ${user.tiktok[0].caption}`);

    return `Právě píšeš na ${MEDIUM_NAMES[medium]}. Jsi stále tatáž osoba na všech kanálech (Instagram, SMS, TikTok, WhatsApp), vždy pod jménem ${user.name}. Uživatel tě už zná odjinud, a když to dává smysl, dej najevo, že jsi to ty (například že jsi mu psal(a) na jiné síti). ${parts.length ? 'Co už se stalo jinde: ' + parts.join('. ') + '.' : ''}`;
}

const buildSystem = (user: DmUser, player: Gender, medium: Medium) =>
    `${RULES}\n\n${genderRules(user.gender, player)}\n\n${crossChannelContext(user, medium)}\n\nTvoje role: ${user.persona}\nTvé jméno: ${user.name}.`;

// ---- Messages that arrive on their own (the persona writes first) ----
export const DM_EVENT = 'dm-store-changed';
const NUDGE: Record<Medium, string> = {
    ig: '(Uživatel ti zatím neodpověděl. Napiš z vlastní iniciativy další krátkou zprávu na Instagram, která navazuje na dosavadní konverzaci.)',
    wa: '(Uživatel ti zatím neodpověděl. Napiš z vlastní iniciativy další krátkou zprávu na WhatsApp, která navazuje na dosavadní konverzaci.)',
    sms: '(Napiš text jedné krátké SMS pro uživatele, která navazuje na vaši dosavadní komunikaci. Odpověz jen samotným textem SMS.)'
};
const PROACTIVE_ATTEMPTS = 3;
export const MEDIA: Medium[] = ['ig', 'wa', 'sms'];

// A persona may write first unless the player has not yet read its last message.
export function canNudge (user: DmUser, player: Gender, medium: Medium): boolean
{
    if (medium === 'sms') return !loadSms().some(m => m.sender === user.name && !m.read);
    return !load(player, medium)[user.id].unread;
}

export async function generateProactive (user: DmUser, player: Gender, medium: Medium): Promise<string | null>
{
    const history = medium === 'sms' ? [] : load(player, medium)[user.id].msgs;
    const messages: ApiMessage[] = [
        { role: 'system', content: buildSystem(user, player, medium) },
        ...history.slice(-20).map(m => ({ role: m.from === 'me' ? 'user' : 'assistant', content: m.text })),
        { role: 'user', content: NUDGE[medium] }
    ];

    for (let attempt = 1; attempt <= PROACTIVE_ATTEMPTS; attempt++)
    {
        const candidate = await requestReply(messages);
        if (isCleanReply(candidate)) return candidate;
    }
    return null;
}

// "poslal jsem ti SMS", "právě ti posílám SMS", "pošlu ti SMS" count as a promise; "pošli mi SMS" or "neposlal jsem" do not.
const CLAIMS_SMS = /\b(?:posílám|posílá|odesílám|poslal|poslala|odeslal|odeslala|pošlu)\b[^.!?]{0,60}\bSMS\b|\bSMS\b[^.!?]{0,40}\b(?:posílám|poslal|poslala|odeslal|odeslala|pošlu|přišla|dorazila)\b/i;

// The AI said it sent an SMS but wrote no [SMS: ...] marker: ask it for the text of that SMS.
async function missingSmsText (user: DmUser, player: Gender, medium: Medium, conversation: Msg[]): Promise<string | null>
{
    const messages: ApiMessage[] = [
        { role: 'system', content: buildSystem(user, player, medium) },
        ...conversation.slice(-20).map(m => ({ role: m.from === 'me' ? 'user' : 'assistant', content: m.text })),
        { role: 'user', content: '(V chatu jsi právě napsal(a), že uživateli posíláš SMS, ale její text jsi nenapsal(a). Napiš text té SMS. Odpověz jen samotným textem SMS, česky a krátce.)' }
    ];

    for (let attempt = 1; attempt <= PROACTIVE_ATTEMPTS; attempt++)
    {
        const candidate = await requestReply(messages);
        if (!isCleanReply(candidate)) continue;
        const text = hideMarkers(candidate).trim();
        if (text) return text;
    }
    return null;
}

// Delivers the SMS the AI promised: from its [SMS: ...] markers, or, if it only said so in the chat,
// from a follow-up request. Each SMS is stored under the persona's name and pops up as an SMS notice.
function deliverSms (user: DmUser, player: Gender, medium: Medium, reply: string, conversation: Msg[], quiet = false)
{
    const markers = [...reply.matchAll(SMS_MARKER)];
    for (const match of markers) addSms(user.name, match[1], quiet);

    if (markers.length === 0 && medium !== 'sms' && CLAIMS_SMS.test(hideMarkers(reply)))
    {
        missingSmsText(user, player, medium, conversation)
            .then(text => { if (text) addSms(user.name, text, quiet); })
            .catch(() => { /* API not reachable: no SMS rather than a made-up one */ });
    }
}

// Puts the message where the player will find it as unread, and pops up a notice that opens it.
export function deliverProactive (user: DmUser, player: Gender, medium: Medium, reply: string)
{
    const text = hideMarkers(reply).trim();

    if (medium === 'sms')
    {
        for (const match of reply.matchAll(SMS_MARKER)) addSms(user.name, match[1]);
        if (text) addSms(user.name, text);
        return;
    }

    if (!text)
    {
        deliverSms(user, player, medium, reply, []);
        return;
    }

    const store = load(player, medium);
    store[user.id] = { msgs: [...store[user.id].msgs, { from: 'them', text }], unread: true };
    try { localStorage.setItem(STORAGE_KEYS[medium], JSON.stringify(store)); } catch { /* storage full or blocked */ }
    window.dispatchEvent(new Event(DM_EVENT));
    notify({ app: medium === 'ig' ? 'instagram' : 'whatsapp', title: user.name, text, thread: user.id });
    deliverSms(user, player, medium, reply, store[user.id].msgs, true);
}

// The persona asked the player to continue on WhatsApp (in an Instagram chat): pop up an incoming WhatsApp message
// that opens its thread. Once per persona and session, so a repeated mention does not spam notices.
const WA_NOTICE_KEY = 'wa-invite-notice-v1';
const MENTIONS_WA = /whats\s?app/i;

function inviteToWhatsApp (user: DmUser, player: Gender, channel: Channel, visibleReply: string)
{
    if (channel !== 'ig' || !MENTIONS_WA.test(visibleReply)) return;

    let done: string[] = [];
    try { done = JSON.parse(sessionStorage.getItem(WA_NOTICE_KEY) ?? '[]'); } catch { /* ignore broken storage */ }
    if (done.includes(user.id)) return;
    try { sessionStorage.setItem(WA_NOTICE_KEY, JSON.stringify([...done, user.id])); } catch { /* storage blocked */ }

    window.dispatchEvent(new Event(DM_EVENT));
    notify({ app: 'whatsapp', title: user.name, text: openerFor(user, player, 'wa'), thread: user.id });
}

export function useDmThreads (player: Gender, channel: Channel = 'ig')
{
    const [store, setStore] = useState<Store>(() => load(player, channel));
    const [pending, setPending] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        try { localStorage.setItem(STORAGE_KEYS[channel], JSON.stringify(store)); } catch { /* storage full or blocked */ }
    }, [store, channel]);

    // A persona wrote first (see deliverProactive): pick up the new message from storage.
    useEffect(() => {
        const reload = () => setStore(load(player, channel));
        window.addEventListener(DM_EVENT, reload);
        return () => window.removeEventListener(DM_EVENT, reload);
    }, [player, channel]);

    const unreadCount = Object.values(store).filter(t => t.unread).length;

    const reset = () =>
    {
        try { localStorage.removeItem(STORAGE_KEYS[channel]); } catch { /* storage blocked */ }
        setStore(seed(player, channel));
    };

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
            const messages: ApiMessage[] = [
                { role: 'system', content: buildSystem(user, player, channel) },
                ...history.slice(-20).map(m => ({ role: m.from === 'me' ? 'user' : 'assistant', content: m.text }))
            ];

            // Check every reply before the player sees it: foreign-script or empty output is thrown away
            // and the request is sent again, up to MAX_ATTEMPTS times.
            let reply: string | null = null;
            for (let attempt = 1; attempt <= MAX_ATTEMPTS && reply === null; attempt++)
            {
                const candidate = await requestReply(messages);
                if (isCleanReply(candidate)) reply = candidate;
                else console.warn(`[dm] ${user.name}: reply rejected (attempt ${attempt}/${MAX_ATTEMPTS})`);
            }

            if (reply === null)
            {
                setError(`Účet ${user.name} nebyl schopen odpovědět.`);
            }
            else
            {
                const visible = hideMarkers(reply);
                patchLast(id, m => ({ ...m, text: visible }));

                // The AI said it texted the player: deliver the SMS under the same name.
                deliverSms(user, player, channel, reply, [...history, { from: 'them', text: visible }]);

                // The AI told the player to write on WhatsApp: an incoming WhatsApp message opens it.
                inviteToWhatsApp(user, player, channel, visible);
            }
        }
        catch (err)
        {
            setError(`Zpráva se nedoručila: ${err instanceof Error ? err.message : String(err)}`);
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

    return { store, unreadCount, pending, error, send, markRead, reset };
}
