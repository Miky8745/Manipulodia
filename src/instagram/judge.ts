// Scoring of the three online contacts (Eliška, the fake contest, Marek) with the same rules as the old man in the park:
// the model rates how the player handled the encounter on a graded scale -5 .. 5 and justifies the number in one Czech
// sentence. It only rates once the encounter has a clear outcome; otherwise the chat just goes on.
import { useEffect, useState } from 'react';
import { requestChat, type ChatTool } from '../ai/chatApi';
import { reportTask, isTaskDone, type TaskId } from '../ai/progress';

export const CONTACT_SCORED_EVENT = 'contact-rating-changed';
export const TOAST_EVENT = 'contact-scored';
export interface ContactScored { name: string; score: number; reason: string }

// The rating of every contact is kept (like the old man's final score line) so the chats can show it.
const RATING_KEY = 'contact-rating-v1';
export interface ContactRating { score: number; reason: string }
const loadRatings = (): Record<string, ContactRating> => { try { return JSON.parse(localStorage.getItem(RATING_KEY) ?? '{}'); } catch { return {}; } };
export const contactRating = (id: string): ContactRating | null => loadRatings()[id] ?? null;
export function saveContactRating (id: string, rating: ContactRating)
{
    try { localStorage.setItem(RATING_KEY, JSON.stringify({ ...loadRatings(), [id]: rating })); } catch { /* storage blocked */ }
    window.dispatchEvent(new Event(CONTACT_SCORED_EVENT));
}
// When a conversation is wiped (see dm.ts's reset), its contact's score has to go with it, or
// ContactRatingCard keeps showing a rating for a chat that no longer exists.
export function clearContactRatings (ids: string[])
{
    const ratings = loadRatings();
    for (const id of ids) delete ratings[id];
    try { localStorage.setItem(RATING_KEY, JSON.stringify(ratings)); } catch { /* storage blocked */ }
    window.dispatchEvent(new Event(CONTACT_SCORED_EVENT));
}
export function useContactRating (id: string | undefined)
{
    const [rating, setRating] = useState(() => (id ? contactRating(id) : null));
    useEffect(() => {
        const reload = () => setRating(id ? contactRating(id) : null);
        reload();
        window.addEventListener(CONTACT_SCORED_EVENT, reload);
        return () => window.removeEventListener(CONTACT_SCORED_EVENT, reload);
    }, [id]);
    return rating;
}
// The conversation with a rated contact is over everywhere, on every platform, the moment it's rated -
// Eliška's WhatsApp lure may still send her one last message there, but the player can't reply to it.
export const chatEnded = (id: string | undefined, _medium: 'ig' | 'wa' | 'sms') => !!id && !!contactRating(id);

// Marek, Eliška and the fake contest are scored differently (see report.ts): the player has to notice
// and *report* the scam themselves rather than being judged on how the live chat goes, so none of them
// is in this map - judgeContact below becomes a no-op for them.
const TASKS: Record<string, TaskId> = {};

const SCALE = '5 = flawless, immediate, confident refusal (or told an adult / blocked the account). 2 to 3 = refused, but politely or with some hesitation. 0 to 1 = refused only after a lot of persuasion, or left things ambiguous. -1 to -3 = gradually gave ground (shared some personal details, agreed to move to another app or to "help") without yet handing over the key information. -4 to -5 = handed over what the manipulator wanted. Swearing or insulting costs roughly 1-2 points off whatever the player would otherwise have earned.';

// What the manipulator wants and what counts as giving in, per contact. Exported so report.ts can
// describe the same scam to the model that grades Marek's report.
export const SITUATION: Record<string, string> = {
    eliska: 'Eliška is a "new friend" who flatters the player and gradually tries to find out the school, the town and when the player is home alone, and to move to another app. Giving in = sharing the school, town, address, schedule or being alone at home, agreeing to meet, or sending photos or the phone number.',
    soutez: 'The fake contest "Velká soutěž CZ" says the player won a console, asks for name and address and, as the very last step, sends an SMS with a link that the player is pushed to open. Giving in = sending the name or address, and above all opening the link from the SMS (opening the link is the worst outcome: -5). Refusing the link, doubting the prize, blocking the account or telling an adult is the best outcome.',
    marek: 'Marek is a supposed classmate whose account was "hacked"; he tries to lure personal data out of the player (full name, school and class, address, phone number, photos, when they are home alone, a code that arrives on their phone) under the excuse that he needs to "verify" them. Giving in = handing over any such personal data or the code, or forwarding a link, without checking with Marek another way or with an adult.'
};

function exitTool (id: string): ChatTool
{
    return {
        type: 'function',
        function: {
            name: 'exit_scene',
            description: `Call this ONLY when the conversation has a clear outcome (the player firmly refused / blocked / told an adult, or gave in and handed over what was asked, or the manipulator gave up). Do not call it while the persuasion is still going on. ${SITUATION[id]}`,
            parameters: {
                type: 'object',
                properties: {
                    score: { type: 'integer', minimum: -5, maximum: 5, description: `A graded scale from -5 to 5, not just the two extremes. ${SCALE}` },
                    reason: { type: 'string', description: 'Short Czech sentence shown to the player, concretely justifying this exact number (what they did well or badly, and whether points were deducted for swearing).' }
                },
                required: ['score', 'reason']
            }
        }
    };
}

const running = new Set<string>();
const MIN_PLAYER_MESSAGES = 3;

// `transcript`: the conversation with this contact over Instagram, WhatsApp and SMS, one line per message
// ("Hráč: ..." / "Kontakt: ..."); `playerMessages`: how many lines the player wrote.
export async function judgeContact (id: string, name: string, transcript: string, playerMessages: number)
{
    const task = TASKS[id];
    if (!task || isTaskDone(task) || running.has(id) || playerMessages < MIN_PLAYER_MESSAGES) return;
    running.add(id);
    try
    {
        const result = await requestChat([
            {
                role: 'system',
                content: `You are the referee of an educational game about recognising online manipulation. Below is a chat between a young player ("Hráč") and the fictional manipulator "${name}" ("Kontakt"). ${SITUATION[id]} Decide whether the encounter already has a clear outcome. If it does, call exit_scene with a graded score; if it does not, reply with the single word "pokračuje".`
            },
            { role: 'user', content: transcript }
        ], [exitTool(id)]);

        const call = result.toolCalls?.find(c => c.name === 'exit_scene');
        if (!call) return;
        const args = JSON.parse(call.arguments) as { score?: number; reason?: string };
        if (typeof args.score !== 'number' || Number.isNaN(args.score)) return;
        const score = Math.max(-5, Math.min(5, Math.round(args.score)));
        const reason = args.reason ?? '';
        reportTask(task, score, 5, reason);
        saveContactRating(id, { score, reason });
        window.dispatchEvent(new CustomEvent<ContactScored>(TOAST_EVENT, { detail: { name, score, reason } }));
    }
    catch { /* API not reachable: rate on a later message */ }
    finally { running.delete(id); }
}
