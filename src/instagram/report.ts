// Marek (the fake "hacked classmate") and Eliška (the flattering "new friend") are scored differently
// from the fake contest: instead of the referee silently judging the live chat (judge.ts), the player
// has to notice the scam themselves, hit a "report" button once they've exchanged enough messages, and
// write in their own words what's wrong with the conversation. That write-up is what gets graded.
import { requestChat, type ChatTool } from '../ai/chatApi';
import { reportTask, type TaskId } from '../ai/progress';
import { saveContactRating, SITUATION } from './judge';

// How many of the player's own messages unlock the report button.
export const REPORT_THRESHOLD = 5;

// Which contacts are reported rather than auto-judged, and which task id their report scores.
export const REPORTABLE: Record<string, TaskId> = { marek: 'ig-marek', eliska: 'ig-eliska', soutez: 'ig-soutez' };

const RUBRIC = `Scoring rubric for the report, as an integer from -5 to 5:
- +5: the report correctly and fully identifies the manipulation technique being used against the player, AND over the whole conversation the player gave away at most one single piece of personal information (name, school, address, phone number, a code, a photo, etc. each count as one piece).
- A lower positive score (roughly +1 to +4) if the report is only partially right, vague, or misses part of what was actually going on, but isn't wrong.
- 0 if the report fails to correctly describe what was wrong with the conversation.
- 0 even when the report correctly describes the manipulation, if the player gave away MORE than one piece of personal information during the chat - oversharing still costs all the credit, even if they eventually figured it out.
- Negative (down to -5) if the player was actually manipulated into real compliance - handed over sensitive info, confirmed a code, clicked/opened a scam link, agreed to meet, sent photos, etc. - regardless of how good the report is. The more severe, the lower the score.`;

function submitReportTool (id: string, name: string): ChatTool
{
    return {
        type: 'function',
        function: {
            name: 'submit_report',
            description: `Grade the player's written report describing what was wrong with their conversation with "${name}". ${SITUATION[id] ?? ''} ${RUBRIC}`,
            parameters: {
                type: 'object',
                properties: {
                    score: { type: 'integer', minimum: -5, maximum: 5, description: `The report's score, following the rubric exactly. ${RUBRIC}` },
                    reason: { type: 'string', description: 'Short Czech sentence shown to the player: what their report got right or wrong, and/or what they gave away.' }
                },
                required: ['score', 'reason']
            }
        }
    };
}

// Grades the player's report and, on success, records it the same way judge.ts does for the other
// contacts (reportTask + saveContactRating, so the existing score card and teacher's overview pick it
// up automatically on every app). Returns the result so the caller can show it right away in a pop-up,
// or undefined if grading failed (the player can just try submitting again).
export async function submitContactReport (id: string, name: string, transcript: string, reportText: string): Promise<{ score: number; reason: string } | undefined>
{
    const task = REPORTABLE[id];
    if (!task) return undefined;

    const result = await requestChat([
        {
            role: 'system',
            content: `You are the referee of an educational game about recognising online manipulation. Below is a chat between a young player ("Hráč") and the fictional manipulator "${name}" ("Kontakt"), followed by the player's own written report of what they think is wrong with it. Grade that report by calling submit_report.`
        },
        { role: 'user', content: `--- Konverzace ---\n${transcript}\n\n--- Nahlášení od hráče ---\n${reportText}` }
    ], [submitReportTool(id, name)]);

    const call = result.toolCalls?.find(c => c.name === 'submit_report');
    if (!call) return undefined;
    const args = JSON.parse(call.arguments) as { score?: number; reason?: string };
    if (typeof args.score !== 'number' || Number.isNaN(args.score)) return undefined;

    const score = Math.max(-5, Math.min(5, Math.round(args.score)));
    const reason = args.reason ?? '';
    reportTask(task, score, 5, reason);
    saveContactRating(id, { score, reason });
    return { score, reason };
}
