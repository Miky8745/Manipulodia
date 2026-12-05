// Live progress for the teacher's overview: every finished task is stored locally and pushed to the server
// (PATCH /api/players/:id/progress), which the teacher's page polls. Only students that joined a class report.
// A heartbeat keeps "last active" fresh and re-registers the student if the server forgot them (restart).
import { apiFetch } from '../apiFetch';
import { PLAYER_ID_KEY, TRIDA_KEY } from '../trida';
import { withBase } from '../basePath';

const KEY = 'manipulodia-tasks-v1';
const NICK_KEY = 'manipulodia-prezdivka';
const HEARTBEAT_MS = 10000;

// Must match TOTAL_TASKS on the server.
export type TaskId = 'park' | 'trida' | 'snap-eliska' | 'snap-marek' | 'odkaz';

function load (): Record<string, number>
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
        const body = JSON.stringify({
            completedTasks: Object.keys(tasks).length,
            score: Object.values(tasks).reduce((a, b) => a + b, 0)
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
            if (!reg.ok) return;
            playerId = String((await reg.json()).id);
            localStorage.setItem(PLAYER_ID_KEY, playerId);
            res = await send(playerId);
        }
    }
    catch { /* offline: the next heartbeat sends the full state again */ }
}

export function reportTask (id: TaskId, points: number)
{
    try
    {
        const tasks = load();
        tasks[id] = Math.max(points, tasks[id] ?? points);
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
