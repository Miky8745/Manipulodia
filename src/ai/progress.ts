// Live progress for the teacher's overview: every finished task is stored locally and pushed to the server
// (PATCH /api/players/:id/progress), which the teacher's page polls. Only students that joined a class report.
import { apiFetch } from '../apiFetch';
import { PLAYER_ID_KEY } from '../trida';

const KEY = 'manipulodia-tasks-v1';

// Must match TOTAL_TASKS on the server.
export type TaskId = 'park' | 'trida' | 'snap-eliska' | 'snap-marek' | 'odkaz';

function load (): Record<string, number>
{
    try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; }
}

export function reportTask (id: TaskId, points: number)
{
    try
    {
        const tasks = load();
        tasks[id] = Math.max(points, tasks[id] ?? points);
        localStorage.setItem(KEY, JSON.stringify(tasks));

        const playerId = localStorage.getItem(PLAYER_ID_KEY);
        if (!playerId) return;

        const completedTasks = Object.keys(tasks).length;
        const score = Object.values(tasks).reduce((a, b) => a + b, 0);
        apiFetch(`/api/players/${encodeURIComponent(playerId)}/progress`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ completedTasks, score }),
            keepalive: true
        }).catch(() => { /* offline: the next finished task sends the full state again */ });
    }
    catch { /* storage blocked */ }
}
