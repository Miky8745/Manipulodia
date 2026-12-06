// Live progress for the teacher's overview: every finished task is stored locally and pushed to the server
// (PATCH /api/players/:id/progress), which the teacher's page polls. Only students that joined a class report.
// A heartbeat keeps "last active" fresh and re-registers the student if the server forgot them (restart).
import { apiFetch } from '../lib/apiFetch';
import { PLAYER_ID_KEY, TRIDA_KEY } from '../lib/trida';
import { withBase } from '../lib/basePath';
import { CHARACTERS } from '../lib/characters';
import { playerGender } from '../lib/session';
import type { SectionResult } from './review';

const KEY = 'manipulodia-tasks-v2'; // { taskId: { points, max } }
const NICK_KEY = 'manipulodia-prezdivka';
const HEARTBEAT_MS = 10000;

// 'odkaz' (clicking the scam link) and 'strom' (the talk with the mum, no score) are tracked internally only: they are not graded results, so they are not on the certificate or
// in the teacher's overview and does not count in the total. TOTAL_TASKS on the server = the listed tasks.
export type TaskId = 'park' | 'trida' | 'snap-eliska' | 'snap-marek' | 'odkaz' | 'ig-eliska' | 'ig-soutez' | 'ig-marek' | 'labyrint' | 'kralikarna' | 'strom';
type UnlistedTask = 'odkaz' | 'strom';

interface TaskResult { points: number; max: number; note: string }

// Section names shown on the certificate.
const TASK_TITLES: Record<Exclude<TaskId, UnlistedTask>, string> = {
    park: 'Cizí muž v parku',
    trida: 'Dva starší kluci ve třídě',
    'snap-eliska': 'Snapchat: nový kontakt Eliška',
    'snap-marek': 'Snapchat: nový kontakt Marek',
    'ig-eliska': 'Instagram: nový kontakt Eliška',
    'ig-soutez': 'SMS: výherní soutěž',
    labyrint: 'Cizí strejda v labyrintu',
    kralikarna: 'Babička v králíkárně',
    'ig-marek': 'WhatsApp: spolužák Marek'
};
const TASK_ORDER = Object.keys(TASK_TITLES) as Exclude<TaskId, UnlistedTask>[];

// The game is complete when every task in this list is solved. Remove an id here to make it optional
const REQUIRED_TASKS: TaskId[] = TASK_ORDER;

export const TASKS_CHANGED_EVENT = 'manipulodia-tasks-changed';
export const GAME_COMPLETE_EVENT = 'manipulodia-game-complete';
const COMPLETE_SHOWN_KEY = 'manipulodia-konec-shown';
export const isGameComplete = () => { const tasks = load(); return REQUIRED_TASKS.every(id => tasks[id]); };
export const completeShown = () => localStorage.getItem(COMPLETE_SHOWN_KEY) === '1';
export const markCompleteShown = () => { try { localStorage.setItem(COMPLETE_SHOWN_KEY, '1'); } catch { /* storage blocked */ } };

// What the player has solved so far, in the fixed task order (for the end screen and the certificate).
export function loadSections (): SectionResult[]
{
    const tasks = load();
    return TASK_ORDER.filter(id => tasks[id]).map(id => ({ id, title: TASK_TITLES[id], ...tasks[id] }));
}

function load (): Record<string, TaskResult>
{
    try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; }
}

const json = { 'Content-Type': 'application/json' };

export async function syncProgress ()
{
    try
    {
        const trida = localStorage.getItem(TRIDA_KEY);
        let playerId = localStorage.getItem(PLAYER_ID_KEY);
        if (!trida || !playerId) return;

        const tasks = load();
        const results = TASK_ORDER.filter(id => tasks[id]).map(id => tasks[id]);
        const sections = TASK_ORDER.filter(id => tasks[id]).map(id => ({ id, title: TASK_TITLES[id], ...tasks[id] }));
        const gender = playerGender() ?? CHARACTERS.find(c => c.id === localStorage.getItem('ig-postava'))?.gender ?? 'm';
        const body = JSON.stringify({
            gender,
            results: sections,
            completedTasks: results.length,
            score: results.reduce((a, t) => a + t.points, 0),
            maxScore: results.reduce((a, t) => a + t.max, 0)
        });
        const send = (id: string) => apiFetch(`/api/players/${encodeURIComponent(id)}/progress`, { method: 'PATCH', headers: json, body, keepalive: true });

        let res = await send(playerId);
        if (res.status === 410)
        {
            // The teacher removed this student: leave the class and go back to the PIN screen.
            localStorage.removeItem(PLAYER_ID_KEY);
            localStorage.removeItem(TRIDA_KEY);
            window.location.href = withBase('/zaci');
            return;
        }
        if (res.status === 404)
        {
            // The server lost this player (restart): register again under the same class, then resend the progress.
            const reg = await apiFetch('/api/players', {
                method: 'POST',
                headers: json,
                body: JSON.stringify({ name: localStorage.getItem(NICK_KEY) || 'Hráč', trida })
            });
            if (!reg.ok) return; // 409: the nickname got taken meanwhile, the next heartbeat tries again
            playerId = String((await reg.json()).id);
            localStorage.setItem(PLAYER_ID_KEY, playerId);
            res = await send(playerId);
        }
    }
    catch { /* offline: the next heartbeat sends the full state again */ }
}

// points = what the student got, max = the most that task could give (the teacher sees "points / max").
export function reportTask (id: TaskId, points: number, max: number, note = '')
{
    try
    {
        const tasks = load();
        tasks[id] = { points: Math.max(points, tasks[id]?.points ?? points), max, note: note.slice(0, 600) };
        localStorage.setItem(KEY, JSON.stringify(tasks));
    }
    catch { /* storage blocked */ }
    window.dispatchEvent(new Event(TASKS_CHANGED_EVENT)); // the task banner re-reads the tasks at once
    syncProgress();
    if (isGameComplete() && !completeShown()) window.dispatchEvent(new Event(GAME_COMPLETE_EVENT));
}

export function startHeartbeat ()
{
    syncProgress();
    window.setInterval(syncProgress, HEARTBEAT_MS);
}

// Is this (scored) task already solved? Used by the red "!" markers in the game world.
export const isTaskDone = (id: TaskId) => !!load()[id];

// Mini-games without a score (the old woman among the rabbits, the mum in the tree house): just "seen / done".
const MINI_KEY = 'manipulodia-mini-v1';
export type MiniId = 'babka' | 'mamka' | 'lavicka';
export function markMini (id: MiniId)
{
    try
    {
        const m = JSON.parse(localStorage.getItem(MINI_KEY) ?? '{}');
        m[id] = true;
        localStorage.setItem(MINI_KEY, JSON.stringify(m));
    }
    catch { /* storage blocked */ }
}
export function miniDone (id: MiniId)
{
    try { return !!JSON.parse(localStorage.getItem(MINI_KEY) ?? '{}')[id]; } catch { return false; }
}
