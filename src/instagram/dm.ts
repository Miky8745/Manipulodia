import { useCallback, useEffect, useState } from 'react';
import users from './dm-users.json';
import { addSms, loadSms } from './sms';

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
const CHANNEL_NAMES: Record<Channel, string> = { ig: 'Instagramu', wa: 'WhatsAppu' };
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
function crossChannelContext (user: DmUser, channel: Channel): string
{
    const parts: string[] = [];
    const other: Channel = channel === 'ig' ? 'wa' : 'ig';

    try
    {
        const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS[other]) ?? 'null') as Store | null;
        const msgs = stored?.[user.id]?.msgs ?? [];
        if (msgs.some(m => m.from === 'me'))
        {
            parts.push(`Na ${CHANNEL_NAMES[other]} jste si psali (poslední zprávy): ${msgs.slice(-6).map(m => `${m.from === 'me' ? 'uživatel' : 'ty'}: ${m.text}`).join(' | ')}`);
        }
    }
    catch { /* ignore broken storage */ }

    const sms = loadSms().filter(m => m.sender === user.name).slice(-3);
    if (sms.length > 0) parts.push(`SMS, které jsi uživateli poslal(a): ${sms.map(m => m.text).join(' | ')}`);
    if (user.tiktok.length > 0) parts.push(`Na TikToku máš účet @${user.handle}, naposledy jsi zveřejnil(a) video: ${user.tiktok[0].caption}`);

    return `Právě píšeš na ${CHANNEL_NAMES[channel]}. Jsi stále tatáž osoba na všech kanálech (Instagram, SMS, TikTok, WhatsApp), vždy pod jménem ${user.name}. Uživatel tě už zná odjinud, a když to dává smysl, dej najevo, že jsi to ty (například že jsi mu psal(a) na jiné síti). ${parts.length ? 'Co už se stalo jinde: ' + parts.join('. ') + '.' : ''}`;
}

export function useDmThreads (player: Gender, channel: Channel = 'ig')
{
    const [store, setStore] = useState<Store>(() => load(player, channel));
    const [pending, setPending] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    // Sender name of the newest SMS the AI delivered; the page shows a short "new SMS" toast for it.
    const [incomingSms, setIncomingSms] = useState<string | null>(null);
    const clearIncomingSms = useCallback(() => setIncomingSms(null), []);

    useEffect(() => {
        try { localStorage.setItem(STORAGE_KEYS[channel], JSON.stringify(store)); } catch { /* storage full or blocked */ }
    }, [store, channel]);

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
                { role: 'system', content: `${RULES}\n\n${genderRules(user.gender, player)}\n\n${crossChannelContext(user, channel)}\n\nTvoje role: ${user.persona}\nTvé jméno: ${user.name}.` },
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

                // The AI said it texted the player: deliver each [SMS: ...] as a real SMS from the same name.
                for (const match of reply.matchAll(SMS_MARKER))
                {
                    addSms(user.name, match[1]);
                    setIncomingSms(user.name);
                }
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

    return { store, unreadCount, pending, error, incomingSms, clearIncomingSms, send, markRead, reset };
}
