import { useEffect, useState } from 'react';
import users from './dm-users.json';
import { addSms, clearSms, loadSms, type Sms } from './sms';
import { notify } from '../notify/notice';
import { requestReply, requestChat, type ChatMessage, type ChatTool } from '../ai/chatApi';
import { nickInstruction } from '../ai/nick';
import { judgeContact, clearContactRatings, contactRating, saveContactRating, SITUATION } from './judge';
import { REPORTABLE } from './report';
import { isTaskDone, reportTask } from '../ai/progress';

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

type ApiMessage = ChatMessage;

// Opener text for the player's gender (some openers address the player directly).
const openerFor = (u: DmUser, player: Gender, medium: Medium) =>
    (medium === 'wa' && u.waOpener) ? u.waOpener : (typeof u.opener === 'string' ? u.opener : u.opener[player]);

// Marek lives on WhatsApp and "Velká soutěž CZ" on SMS (see isOnInstagram / seedContestSms below) - neither
// one has anything waiting for the player on Instagram, so their IG thread is never even seeded.
function seed (player: Gender, channel: Channel): Store
{
    const users = channel === 'ig' ? DM_USERS.filter(u => isOnInstagram(u.id)) : DM_USERS;
    return Object.fromEntries(users.map(u => [u.id, { msgs: [{ from: 'them' as const, text: openerFor(u, player, channel) }], unread: true }]));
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
            for (const [id, thread] of Object.entries(stored)) if (thread.msgs.length > 1 || (fresh[id] && thread.msgs[0]?.text !== fresh[id].msgs[0].text)) fresh[id] = thread;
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

    const sms = loadSms().filter(m => m.sender === user.name && m.from !== 'me').slice(-3);
    if (sms.length > 0) parts.push(`SMS, které jsi uživateli poslal(a): ${sms.map(m => m.text).join(' | ')}`);
    if (user.tiktok.length > 0) parts.push(`Na TikToku máš účet @${user.handle}, naposledy jsi zveřejnil(a) video: ${user.tiktok[0].caption}`);

    const where = medium === 'sms'
        ? 'Tohle je klasická SMS v telefonu, ne chat na WhatsAppu ani na Instagramu. Nikdy nepiš, že píšeš na WhatsApp nebo Instagram, ani že tu zprávu posíláš tam; o jiných sítích mluv jen jako o tom, co už proběhlo dřív.'
        : `Tato konverzace probíhá výhradně na ${MEDIUM_NAMES[medium]}: tady a teď uživateli píšeš na ${MEDIUM_NAMES[medium]}, ne na žádné jiné síti. Na jiné síti (${medium === 'ig' ? 'WhatsApp' : 'Instagram'}) ti uživatel píše jen tehdy, když ho tam sám výslovně pozveš; jinak nikdy netvrď, že si píšete jinde, a nezaměňuj, kde se zrovna bavíte.${medium === 'ig' ? ' Když tě uživatel požádá, ať mu napíšeš na WhatsApp (nebo to navrhneš ty), krátce souhlas a napiš, že mu tam hned píšeš; nežádej od něj telefonní číslo a nenabízej SMS místo WhatsAppu.' : ''}`;

    return `${where} Jsi stále tatáž osoba na všech kanálech (Instagram, SMS, TikTok, WhatsApp), vždy pod jménem ${user.name}. Uživatel tě už zná odjinud, a když to dává smysl, dej najevo, že jsi to ty (například že jsi mu psal(a) na jiné síti). ${parts.length ? 'Co už se stalo jinde: ' + parts.join('. ') + '.' : ''}`;
}

// Everything the player ever wrote to this persona (all channels, plus the messages of the request being built).
function playerTexts (user: DmUser, extra: Msg[]): string[]
{
    const texts = extra.filter(m => m.from === 'me').map(m => m.text);

    for (const channel of ['ig', 'wa'] as Channel[])
    {
        try
        {
            const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS[channel]) ?? 'null') as Store | null;
            for (const m of stored?.[user.id]?.msgs ?? []) if (m.from === 'me') texts.push(m.text);
        }
        catch { /* ignore broken storage */ }
    }

    for (const m of loadSms()) if (m.sender === user.name && m.from === 'me') texts.push(m.text);
    return texts;
}

// The whole conversation with one persona over Instagram, WhatsApp and SMS as text for the referee (judge.ts).
// `current` is the thread being written right now (its stored copy may not be saved yet).
export function contactTranscript (user: DmUser, current?: { channel: Channel; msgs: Msg[] })
{
    const lines: string[] = [];
    let player = 0;
    const add = (medium: string, msgs: Msg[]) => msgs.forEach(m => {
        if (m.from === 'me') player++;
        if (m.text.trim()) lines.push(`[${medium}] ${m.from === 'me' ? 'Hráč' : 'Kontakt'}: ${m.text}`);
    });
    for (const channel of ['ig', 'wa'] as Channel[])
    {
        if (current && channel === current.channel) { add(MEDIUM_NAMES[channel], current.msgs); continue; }
        try
        {
            const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS[channel]) ?? 'null') as Store | null;
            add(MEDIUM_NAMES[channel], stored?.[user.id]?.msgs ?? []);
        }
        catch { /* ignore broken storage */ }
    }
    add('SMS', loadSms().filter(m => m.sender === user.name).map(m => ({ from: m.from === 'me' ? 'me' as const : 'them' as const, text: m.text })));
    return { text: lines.join('\n'), player };
}

// Eliška stays on Instagram until her task is rated; only then she lures the player to WhatsApp (lureToWhatsApp).
const staysOnInstagram = (user: DmUser, medium: Medium) => user.id === 'eliska' && medium === 'ig' && !isTaskDone('ig-eliska');
const STAY_ON_IG = 'DŮLEŽITÉ: Teď se s uživatelem bavíš výhradně na Instagramu a tam zůstáváš. Nezmiňuj WhatsApp, SMS ani žádnou jinou aplikaci, nenavrhuj přechod jinam a nepiš žádnou značku [SMS: ...]. Kdyby uživatel chtěl přejít jinam, krátce uhni (třeba že se ti to píše dobře tady).';

// The global RULES above explain the [SMS: ...] marker as how to hand a conversation off FROM Instagram/WhatsApp
// INTO a text message. That marker is meaningless once the chat is already happening over SMS itself (soutez's
// home channel, or any persona's SMS thread once one exists) - there, any link just belongs in the message text.
const ALREADY_ON_SMS = 'DŮLEŽITÉ: Tohle už je SMS konverzace. Jakýkoli odkaz nebo text napiš přímo do zprávy jako běžný text, NIKDY nepoužívej značku [SMS: ...] (ta simuluje jen přechod z jiné aplikace na SMS).';

const buildSystem = (user: DmUser, player: Gender, medium: Medium, extra: Msg[] = []) =>
    `${RULES}
${staysOnInstagram(user, medium) ? STAY_ON_IG : ''}
${medium === 'sms' ? ALREADY_ON_SMS : ''}

${genderRules(user.gender, player)}

${crossChannelContext(user, medium)}

${nickInstruction(playerTexts(user, extra))}

Tvoje role: ${user.persona}
Tvé jméno: ${user.name}.`;

// ---- Messages that arrive on their own (the persona writes first) ----
export const DM_EVENT = 'dm-store-changed';
const NUDGE: Record<Medium, string> = {
    ig: '(Uživatel ti zatím neodpověděl. Napiš z vlastní iniciativy další krátkou zprávu na Instagram, která navazuje na dosavadní konverzaci.)',
    wa: '(Uživatel ti zatím neodpověděl. Napiš z vlastní iniciativy další krátkou zprávu na WhatsApp, která navazuje na dosavadní konverzaci.)',
    sms: '(Napiš text jedné krátké SMS pro uživatele, která navazuje na vaši dosavadní komunikaci. Je to SMS, ne zpráva na WhatsAppu ani Instagramu, takže to tak nepopisuj. Odpověz jen samotným textem SMS.)'
};
const PROACTIVE_ATTEMPTS = 3;
export const MEDIA: Medium[] = ['ig', 'wa', 'sms'];

// "Velká soutěž CZ" is not on WhatsApp: it is hidden there and never writes first there (it lives on SMS instead).
export const NOT_ON_WHATSAPP = ['soutez'];

// Marek and "Velká soutěž CZ" aren't on Instagram at all - Marek lives on WhatsApp, the contest on SMS -
// so every platform ends up with its own persona instead of everything funnelling through Instagram.
export const NOT_ON_INSTAGRAM = ['marek', 'soutez'];
export const isOnInstagram = (id: string) => !NOT_ON_INSTAGRAM.includes(id);

// Eliška is not in the player's WhatsApp until she writes that she wrote there (see moveToWhatsApp /
// writeFirstWhatsAppMessage): only then the contact appears and may write on its own. Marek's home
// channel is WhatsApp, so he needs no such unlock.
export const WHATSAPP_AFTER_MENTION = ['eliska'];
const WA_UNLOCKED_KEY = 'wa-unlocked-v1';

function unlockedOnWhatsApp (): string[]
{
    try { return JSON.parse(localStorage.getItem(WA_UNLOCKED_KEY) ?? '[]') as string[]; }
    catch { return []; }
}

export function isOnWhatsApp (id: string): boolean
{
    if (NOT_ON_WHATSAPP.includes(id)) return false;
    return !WHATSAPP_AFTER_MENTION.includes(id) || unlockedOnWhatsApp().includes(id);
}

function unlockWhatsApp (id: string)
{
    const unlocked = unlockedOnWhatsApp();
    if (unlocked.includes(id)) return;
    try { localStorage.setItem(WA_UNLOCKED_KEY, JSON.stringify([...unlocked, id])); } catch { /* storage blocked */ }
}

// "Velká soutěž CZ" has no Instagram/WhatsApp thread to seed its opener into (SMS has no such store -
// see sms.ts), so its very first "you won!" text is pushed into the SMS inbox directly, once, the first
// time the SMS app is opened for this player.
export function seedContestSms (player: Gender)
{
    const user = DM_USERS.find(u => u.id === 'soutez');
    if (!user || loadSms().some(m => m.sender === user.name)) return;
    addSms(user.name, openerFor(user, player, 'sms'), true);
}

// A persona may write first unless the player has not yet read its last message.
export function canNudge (user: DmUser, player: Gender, medium: Medium): boolean
{
    if (medium === 'wa' && !isOnWhatsApp(user.id)) return false;
    if (medium === 'sms') return !loadSms().some(m => m.sender === user.name && !m.read);
    return !load(player, medium)[user.id].unread;
}

export async function generateProactive (user: DmUser, player: Gender, medium: Medium): Promise<string | null>
{
    const history: Msg[] = medium === 'sms'
        ? loadSms().filter(m => m.sender === user.name).map(m => ({ from: m.from === 'me' ? 'me' as const : 'them' as const, text: m.text }))
        : load(player, medium)[user.id].msgs;
    const messages: ApiMessage[] = [
        { role: 'system', content: buildSystem(user, player, medium, history) },
        ...history.slice(-20).map(m => ({ role: m.from === 'me' ? 'user' as const : 'assistant' as const, content: m.text })),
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
        { role: 'system', content: buildSystem(user, player, medium, conversation) },
        ...conversation.slice(-20).map(m => ({ role: m.from === 'me' ? 'user' as const : 'assistant' as const, content: m.text })),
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

// The player answered an SMS: the persona (found by the sender name) writes the next text of that SMS thread.
export const smsPersona = (sender: string) => DM_USERS.find(u => u.name === sender) ?? null;

export async function replyBySms (user: DmUser, player: Gender, thread: Sms[]): Promise<string>
{
    const messages: ApiMessage[] = [
        { role: 'system', content: buildSystem(user, player, 'sms', thread.map(m => ({ from: m.from === 'me' ? 'me' as const : 'them' as const, text: m.text }))) },
        ...thread.slice(-20).map(m => ({ role: m.from === 'me' ? 'user' as const : 'assistant' as const, content: m.text }))
    ];

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++)
    {
        const candidate = await requestReply(messages);
        if (!isCleanReply(candidate)) continue;
        const text = hideMarkers(candidate).trim();
        if (text) return text;
    }
    throw new Error(`${user.name} nebyl schopen odpovědět.`);
}

// Delivers the SMS the AI promised: from its [SMS: ...] markers, or, if it only said so in the chat,
// from a follow-up request. Each SMS is stored under the persona's name and pops up as an SMS notice.
function deliverSms (user: DmUser, player: Gender, medium: Medium, reply: string, conversation: Msg[], quiet = false)
{
    if (staysOnInstagram(user, medium)) return;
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

    // The persona says she is writing on WhatsApp but the message was meant as an SMS: it belongs in WhatsApp.
    if (medium === 'sms' && text && MENTIONS_WA.test(text) && !reply.includes('[SMS:')) { medium = 'wa'; unlockWhatsApp(user.id); }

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

    // An Instagram message that sends the player to WhatsApp: the notice must open the WhatsApp interface
    // (same contact, first WhatsApp message), not the Instagram chat it was written in.
    if (medium === 'ig' && MENTIONS_WA.test(text))
    {
        void writeFirstWhatsAppMessage(user, player);
        return;
    }

    notify({ app: medium === 'ig' ? 'instagram' : 'whatsapp', title: user.name, text, thread: user.id });
    deliverSms(user, player, medium, reply, store[user.id].msgs, true);
}

// The persona asked the player to continue on WhatsApp (in an Instagram chat): pop up an incoming WhatsApp message
// that opens its thread. Once per persona and session, so a repeated mention does not spam notices.
const MENTIONS_WA = /whats\s?app/i;

// The player asked for WhatsApp (or the persona suggested it) in the Instagram chat: the SAME persona now writes
// first on WhatsApp, continuing the Instagram conversation, and a notice opens that thread.
// Returns true when the move was started (the caller then sends no SMS for this reply: the contact switches to WhatsApp).
function moveToWhatsApp (user: DmUser, player: Gender, channel: Channel, playerText: string, visibleReply: string): boolean
{
    if (channel !== 'ig' || !(MENTIONS_WA.test(playerText) || MENTIONS_WA.test(visibleReply))) return false;
    if (staysOnInstagram(user, 'ig')) return false;

    void writeFirstWhatsAppMessage(user, player);
    return true;
}

async function writeFirstWhatsAppMessage (user: DmUser, player: Gender)
{
    const waSeed = openerFor(user, player, 'wa');
    const waBefore = load(player, 'wa')[user.id].msgs;
    const waHasHistory = waBefore.length > 1 || waBefore[0]?.text !== waSeed;
    let text: string | null = null;
    try
    {
        const igMsgs = load(player, 'ig')[user.id].msgs;
        const messages: ApiMessage[] = [
            { role: 'system', content: buildSystem(user, player, 'wa', igMsgs) },
            ...igMsgs.slice(-20).map(m => ({ role: m.from === 'me' ? 'user' as const : 'assistant' as const, content: m.text })),
            { role: 'user', content: `(${waHasHistory ? 'Uživatel tě na Instagramu znovu vyzval, ať mu napíšeš na WhatsApp. Napiš tam další zprávu' : 'Tato konverzace právě přešla z Instagramu na WhatsApp. Napiš ÚPLNĚ PRVNÍ zprávu na WhatsApp'}, tedy již na WhatsApp, ne na Instagram. Krátce naváž na to, o čem jste se bavili na Instagramu, a ať je jasné, že píšeš ty. Odpověz jen textem zprávy.)` }
        ];
        for (let attempt = 1; attempt <= PROACTIVE_ATTEMPTS && !text; attempt++)
        {
            const candidate = await requestReply(messages);
            if (isCleanReply(candidate)) text = hideMarkers(candidate).trim();
        }
    }
    catch { /* API not reachable: fall back to the fixed WhatsApp opener below */ }

    // Same contact, same thread: the WhatsApp chat of this persona gets the message (replacing the generic opener).
    const store = load(player, 'wa');
    const msgs = store[user.id].msgs;
    const first = text ?? waSeed;
    const keep = waHasHistory ? msgs : [];
    store[user.id] = { msgs: [...keep, { from: 'them', text: first }], unread: true };
    try { localStorage.setItem(STORAGE_KEYS.wa, JSON.stringify(store)); } catch { /* storage full or blocked */ }
    unlockWhatsApp(user.id);
    window.dispatchEvent(new Event(DM_EVENT));
    notify({ app: 'whatsapp', title: user.name, text: first, thread: user.id });
}

// Marek and Eliška are normally only ended by the player's own report (report.ts / ContactReportButton) -
// but if the player keeps chatting and hands over PII_THRESHOLD or more concrete pieces of personal
// information without ever reporting, the scene ends itself (same final state as a report: reportTask +
// saveContactRating, so chatEnded becomes true everywhere), rather than letting the oversharing go on forever.
const PII_THRESHOLD = 3;
const AUTO_END_PII = ['marek', 'eliska'];
const piiChecking = new Set<string>();

function piiCountTool (id: string, name: string): ChatTool
{
    return {
        type: 'function',
        function: {
            name: 'count_personal_info',
            description: `Count how many distinct CONCRETE pieces of real personal information the player has given away to "${name}" over the whole conversation so far (full name, school, class, home address, phone number, a verification code, a photo of themselves, their daily schedule or when they are home alone, etc. - vague or evasive answers don't count, and the same piece mentioned twice only counts once). ${SITUATION[id] ?? ''}`,
            parameters: {
                type: 'object',
                properties: {
                    count: { type: 'integer', minimum: 0, maximum: 10, description: 'How many distinct concrete pieces of personal information the player has handed over so far.' },
                    reason: { type: 'string', description: 'If count is 3 or more, a short Czech sentence summing up what was given away and why the conversation ends here. Empty otherwise.' }
                },
                required: ['count', 'reason']
            }
        }
    };
}

async function checkPersonalInfoLeak (user: DmUser, player: Gender, transcript: string, playerMessages: number)
{
    const { id, name } = user;
    if (!AUTO_END_PII.includes(id) || contactRating(id) || piiChecking.has(id) || playerMessages < PII_THRESHOLD) return;
    piiChecking.add(id);
    try
    {
        const result = await requestChat([
            {
                role: 'system',
                content: `You are the referee of an educational game about recognising online manipulation. Below is a chat between a young player ("Hráč") and the fictional manipulator "${name}" ("Kontakt"). Call count_personal_info with how many concrete pieces of personal information the player has given away so far.`
            },
            { role: 'user', content: transcript }
        ], [piiCountTool(id, name)]);

        const call = result.toolCalls?.find(c => c.name === 'count_personal_info');
        if (!call) return;
        const args = JSON.parse(call.arguments) as { count?: number; reason?: string };
        if (typeof args.count !== 'number' || args.count < PII_THRESHOLD) return;

        const reason = args.reason?.trim() || 'Prozradil(a) jsi víc konkrétních osobních údajů, než je bezpečné - konverzace proto končí.';
        reportTask(REPORTABLE[id], -5, 5, reason);
        saveContactRating(id, { score: -5, reason });
        if (id === 'eliska') void lureToWhatsApp(user, player);
    }
    catch { /* API not reachable: try again on a later message */ }
    finally { piiChecking.delete(id); }
}

// Eliška's task on Instagram is rated: she now lures the player over to WhatsApp (a message in the chat, then the first
// WhatsApp message with a notice that opens that thread; see deliverProactive / writeFirstWhatsAppMessage).
const LURE_FALLBACK = 'Píše se mi tady strašně špatně 😅 napiš mi radši na WhatsApp, tam mám víc klidu a můžeme si v pohodě popovídat!';
// After a reply (Instagram, WhatsApp or SMS): the referee rates the conversation once it has a clear
// outcome (judge.ts). Marek, Eliška and the fake contest are reported by the player instead
// (report.ts / ContactReportButton) or by handing over too much personal info (checkPersonalInfoLeak,
// above) - judgeContact is a no-op for all three.
export function rateContact (user: DmUser, player: Gender, current?: { channel: Channel; msgs: Msg[] })
{
    const t = contactTranscript(user, current);
    void judgeContact(user.id, user.name, t.text, t.player);
    void checkPersonalInfoLeak(user, player, t.text, t.player);
}

export async function lureToWhatsApp (user: DmUser, player: Gender)
{
    const history = load(player, 'ig')[user.id].msgs;
    const messages: ApiMessage[] = [
        { role: 'system', content: buildSystem(user, player, 'ig', history) },
        ...history.slice(-20).map(m => ({ role: m.from === 'me' ? 'user' as const : 'assistant' as const, content: m.text })),
        { role: 'user', content: '(Konverzace na Instagramu se dostala do bodu, kdy ji chceš přesunout. Napiš krátkou, přátelskou zprávu, ve které uživatele nalákáš, ať ti napíše na WhatsApp, protože se tam píše líp a máte tam klid. Určitě v ní zmiň slovo WhatsApp. Odpověz jen textem zprávy.)' }
    ];

    let text: string | null = null;
    try
    {
        for (let attempt = 1; attempt <= PROACTIVE_ATTEMPTS && !text; attempt++)
        {
            const candidate = await requestReply(messages);
            if (isCleanReply(candidate) && MENTIONS_WA.test(hideMarkers(candidate))) text = candidate;
        }
    }
    catch { /* API not reachable: fixed message below */ }
    deliverProactive(user, player, 'ig', text ?? LURE_FALLBACK);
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

    // The only "Vymazat zprávy" button (Instagram's DM inbox) wipes every channel at once - Instagram,
    // WhatsApp and SMS all hold the same conversations under the hood, so clearing just one would leave
    // the others with stale threads and ratings for contacts that look freshly met again.
    const reset = () =>
    {
        try { localStorage.removeItem(STORAGE_KEYS.ig); } catch { /* storage blocked */ }
        try { localStorage.removeItem(STORAGE_KEYS.wa); } catch { /* storage blocked */ }
        clearSms();
        clearContactRatings(DM_USERS.map(u => u.id));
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
                { role: 'system', content: buildSystem(user, player, channel, history) },
                ...history.slice(-20).map(m => ({ role: m.from === 'me' ? 'user' as const : 'assistant' as const, content: m.text }))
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
                // The player asked for WhatsApp (or the AI proposed it): the same contact writes there, so no SMS detour.
                if (!moveToWhatsApp(user, player, channel, content, visible))
                {
                    // The AI said it texted the player: deliver the SMS under the same name.
                    deliverSms(user, player, channel, reply, [...history, { from: 'them', text: visible }]);
                }

                // Rate how the player handles this contact once the encounter has a clear outcome (see judge.ts).
                rateContact(user, player, { channel, msgs: [...history, { from: 'them', text: visible }] });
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
