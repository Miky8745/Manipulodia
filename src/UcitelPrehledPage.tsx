import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-ext-400.css';
import '@fontsource/vt323/latin-400.css';
import { useEffect, useState } from 'react';
import { apiFetch } from './apiFetch';
import { normalizeTrida } from './trida';
import TridaQr from './TridaQr';

interface Player
{
    id: string;
    name: string;
    skola: string;
    kategorie: string;
    completedTasks: number;
    score: number;
    lastSeen: number;
}

const POLL_MS = 3000;

function formatSeen (ts: number): string
{
    const sec = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (sec < 60) return `před ${sec} s`;
    const min = Math.round(sec / 60);
    return min < 60 ? `před ${min} min` : new Date(ts).toLocaleTimeString('cs-CZ');
}

function UcitelPrehledPage()
{
    const params = new URLSearchParams(window.location.search);
    const skola = params.get('skola') ?? '';
    const kategorie = params.get('kategorie') ?? '';
    const trida = normalizeTrida(params.get('trida') ?? '');

    const [players, setPlayers] = useState<Player[]>([]);
    const [total, setTotal] = useState(10);
    const [chyba, setChyba] = useState<string | null>(null);

    useEffect(() => {
        let alive = true;

        const load = async () => {
            try
            {
                const query = new URLSearchParams({ skola, kategorie, trida });
                const res = await apiFetch(`/api/players?${query.toString()}`);
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const data = await res.json();
                if (!alive) return;
                setPlayers(data.players);
                setTotal(data.totalTasks);
                setChyba(null);
            }
            catch
            {
                if (alive) setChyba('Nepodařilo se načíst data ze serveru.');
            }
        };

        load();
        const timer = setInterval(load, POLL_MS);
        return () => {
            alive = false;
            clearInterval(timer);
        };
    }, [skola, kategorie, trida]);

    return (
        <div id="app" className="prehled-bg">
            <div className="prehled">
                <div className="prehled-top">
                <div className="prehled-head">
                    <h1>Přehled hráčů</h1>
                    <span className="prehled-meta">{skola} · kategorie {kategorie}</span>
                </div>
                {trida && <TridaQr trida={trida} />}
                </div>

                {chyba && <p className="ucitel-chyba">{chyba}</p>}

                <table className="prehled-table">
                    <thead>
                        <tr>
                            <th>Hráč</th>
                            <th>Postup</th>
                            <th>Úkoly</th>
                            <th>Skóre</th>
                            <th>Naposledy aktivní</th>
                        </tr>
                    </thead>
                    <tbody>
                        {players.length === 0 && (
                            <tr>
                                <td colSpan={5} className="prehled-empty">Zatím se nikdo nepřipojil.</td>
                            </tr>
                        )}
                        {players.map((p) => (
                            <tr key={p.id}>
                                <td>{p.name}</td>
                                <td>
                                    <div className="prehled-bar">
                                        <div
                                            className="prehled-bar-fill"
                                            style={{ width: `${(p.completedTasks / total) * 100}%` }}
                                        />
                                    </div>
                                </td>
                                <td>{p.completedTasks} / {total}</td>
                                <td>{p.score}</td>
                                <td>{formatSeen(p.lastSeen)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export default UcitelPrehledPage;
