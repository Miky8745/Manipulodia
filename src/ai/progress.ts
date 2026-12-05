// Live progress for the teacher's overview: every finished task is stored locally and pushed to the server
// (PATCH /api/players/:id/progress), which the teacher's page polls. Only students that joined a class report.
// A heartbeat keeps "last active" fresh and re-registers the student if the server forgot them (restart).
import { apiFetch } from '../lib/apiFetch';
import { PLAYER_ID_KEY, TRIDA_KEY } from '../lib/trida';
import { withBase } from '../lib/basePath';
import { CHARACTERS } from '../lib/characters';
import { playerGender } from '../lib/session';

const KEY = 'manipulodia-tasks-v2'; // { taskId: { points, max } }
const NICK_KEY = 'manipulodia-prezdivka';
const HEARTBEAT_MS = 10000;

// Must match TOTAL_TASKS on the server.
export type TaskId = 'park' | 'trida' | 'snap-eliska' | 'snap-marek' | 'odkaz';

interface TaskResult { points: number; max: number; note: string }

// Section names shown on the certificate.
const TASK_TITLES: Record<TaskId, string> = {
    park: 'Cizí muž v parku',
    trida: 'Dva starší kluci ve třídě',
    'snap-eliska': 'Snapchat: nový kontakt Eliška',
    'snap-marek': 'Snapchat: nový kontakt Marek',
    odkaz: 'Podvodný odkaz v SMS'
};
const TASK_ORDER = Object.keys(TASK_TITLES) as TaskId[];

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
        const results = Object.values(tasks);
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
    syncProgress();
}

export function startHeartbeat ()
{
    syncProgress();
    window.setInterval(syncProgress, HEARTBEAT_MS);
}
