import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-ext-400.css';
import '@fontsource/vt323/latin-400.css';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../lib/apiFetch';
import { generateTridaId } from '../lib/trida';
import { reviewStudent } from '../ai/review';
import { certificateFilename, downloadCertificates, downloadDiplomas, type CertificateInput, type DocumentKind } from '../lib/certificate';
import { WORKSHEET_FORMATS, WORKSHEET_LEVELS, downloadWorksheet, generateWorksheet, levelForCategory, type WorksheetFormat } from '../lib/worksheet';
import TridaQr from '../components/TridaQr';

interface Player
{
    id: string;
    name: string;
    skola: string;
    kategorie: string;
    completedTasks: number;
    score: number;
    maxScore: number;
    gender?: 'm' | 'f';
    results?: { id: string; title: string; points: number; max: number; note: string }[];
    lastSeen: number;
}

type SortKey = 'joined' | 'name' | 'progress' | 'score';

const POLL_MS = 3000;
const CERT_THRESHOLD = 0.55;
const ONLINE_MS = 25000; // the students' heartbeat is 10 s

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
    // Every load (also a refresh) opens a brand-new class with a new code; students of the old one are not carried over.
    const [trida, setTrida] = useState(() => generateTridaId());
    const [certId, setCertId] = useState<string | null>(null);

    const [players, setPlayers] = useState<Player[]>([]);
    const [total, setTotal] = useState(5);
    const [chyba, setChyba] = useState<string | null>(null);
    const [hledat, setHledat] = useState('');
    const [razeni, setRazeni] = useState<SortKey>('joined');
    const [, setTick] = useState(0);

    const load = useCallback(async () => {
        try
        {
            // Idempotent: creates the class on the first poll and re-creates it if the server restarted (409 = it exists).
            const created = await apiFetch('/api/classes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: trida, skola, kategorie })
            });
            if (!created.ok && created.status !== 409) throw new Error(`HTTP ${created.status}`);
            const query = new URLSearchParams({ skola, kategorie, trida });
            const res = await apiFetch(`/api/players?${query.toString()}`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            setPlayers(data.players);
            setTotal(data.totalTasks);
            setChyba(null);
        }
        catch
        {
            setChyba('Nepodařilo se načíst data ze serveru.');
        }
    }, [skola, kategorie, trida]);

    useEffect(() => {
        load();
        const timer = setInterval(() => { load(); setTick(t => t + 1); }, POLL_MS);
        return () => clearInterval(timer);
    }, [load]);

    // The certificate is available once the student has more than 55 % of the points possible for the tasks solved so far.
    const obhajil = (p: Player) => (p.maxScore ?? 0) > 0 && p.score / p.maxScore > CERT_THRESHOLD;

    // One document (summary or certificate) of one student.
    const stahnoutJednoho = async (p: Player, kind: DocumentKind) => {
        if (!p.results?.length) return;
        if (kind === 'certifikat') { await downloadDiplomas([p.name], certificateFilename(p.name, kind)); return; }
        setCertId(`${p.id}-${kind}`);
        try
        {
            const review = await reviewStudent(p.name, p.gender ?? 'm', p.results);
            await downloadCertificates(skola, [{ name: p.name, kind, sections: p.results, review }], certificateFilename(p.name, kind));
        }
        finally
        {
            setCertId(null);
        }
    };

    const odebrat = async (p: Player) => {
        if (!window.confirm(`Odebrat hráče „${p.name}“ ze třídy?`)) return;
        await apiFetch(`/api/players/${encodeURIComponent(p.id)}`, { method: 'DELETE' }).catch(() => undefined);
        setPlayers(list => list.filter(x => x.id !== p.id));
    };

    const odebratVsechny = async () => {
        if (!window.confirm('Odebrat všechny hráče ze třídy?')) return;
        await apiFetch(`/api/players?trida=${encodeURIComponent(trida)}`, { method: 'DELETE' }).catch(() => undefined);
        setPlayers([]);
    };

    // New game: the old class is closed (its students are removed) and a fresh class with a new code and QR opens.
    const resetovat = async () => {
        if (!window.confirm('Resetovat třídu? Všichni hráči budou odebráni a vznikne nová třída s novým kódem.')) return;
        await apiFetch(`/api/players?trida=${encodeURIComponent(trida)}`, { method: 'DELETE' }).catch(() => undefined);
        setPlayers([]);
        setHledat('');
        setTrida(generateTridaId());
    };

    // All summaries (everyone who solved something) or all certificates (only those who defended) in one PDF, one page per
    // student; the AI reviews run 3 at a time.
    const [diplomy, setDiplomy] = useState<DocumentKind | null>(null);
    const [pokrok, setPokrok] = useState('');
    const stahnoutVse = async (kind: DocumentKind) => {
        const hraci = players.filter(p => p.results?.length && (kind === 'shrnuti' || obhajil(p)));
        if (hraci.length === 0) { window.alert(kind === 'shrnuti' ? 'Zatím nikdo nic nevyřešil.' : 'Zatím nikdo nemá víc než 55 % bodů, není komu vydat certifikát.'); return; }
        if (kind === 'certifikat')
        {
            await downloadDiplomas(hraci.map(p => p.name), `certifikaty-${trida}.pdf`);
            return;
        }
        setDiplomy(kind);
        const items: CertificateInput[] = [];
        let hotovo = 0;
        setPokrok(`0 / ${hraci.length}`);
        try
        {
            for (let k = 0; k < hraci.length; k += 3)
            {
                const dalsi = await Promise.all(hraci.slice(k, k + 3).map(async (p) => {
                    const gender = p.gender ?? 'm';
                    const sections = p.results!;
                    const review = await reviewStudent(p.name, gender, sections);
                    setPokrok(`${++hotovo} / ${hraci.length}`);
                    return { name: p.name, kind, sections, review };
                }));
                items.push(...dalsi);
            }
            await downloadCertificates(skola, items, `shrnuti-${trida}.pdf`);
        }
        finally
        {
            setDiplomy(null);
        }
    };

    // Worksheet written by the AI for the chosen age group, saved in the chosen format.
    // The version follows the class category (10-12 = lighter, 13-15 = harder); the button only asks for the format.
    const verze = levelForCategory(kategorie);
    const [nabidka, setNabidka] = useState(false);
    const [generuji, setGeneruji] = useState(false);
    const zavritNabidku = () => setNabidka(false);
    const pracovniList = async (format: WorksheetFormat) => {
        zavritNabidku();
        setGeneruji(true);
        try
        {
            const list = await generateWorksheet(kategorie, verze);
            await downloadWorksheet(list, skola, verze, format);
        }
        catch
        {
            window.alert('Pracovní list se nepodařilo vytvořit. Zkus to prosím znovu.');
        }
        finally
        {
            setGeneruji(false);
        }
    };

    const zobrazeni = useMemo(() => {
        const q = hledat.trim().toLowerCase();
        const list = players.filter(p => !q || p.name.toLowerCase().includes(q));
        const by: Record<SortKey, (a: Player, b: Player) => number> = {
            joined: () => 0,
            name: (a, b) => a.name.localeCompare(b.name, 'cs'),
            progress: (a, b) => b.completedTasks - a.completedTasks,
            score: (a, b) => b.score - a.score
        };
        return [...list].sort(by[razeni]);
    }, [players, hledat, razeni]);

    const now = Date.now();
    const online = players.filter(p => now - p.lastSeen < ONLINE_MS).length;
    const hotovo = players.filter(p => p.completedTasks >= total).length;
    const prumer = players.length ? Math.round(players.reduce((a, p) => a + p.completedTasks, 0) / players.length / total * 100) : 0;

    return (
        <div id="app" className="prehled-bg">
            <div className="prehled">
                <div className="prehled-top">
                    <div className="prehled-head">
                        <h1>Přehled hráčů</h1>
                        <span className="prehled-meta">{skola} · kategorie {kategorie}</span>

                        <div className="prehled-stats">
                            <div><b>{players.length}</b><span>připojeno</span></div>
                            <div><b>{online}</b><span>online</span></div>
                            <div><b>{prumer} %</b><span>průměrný postup</span></div>
                            <div><b>{hotovo}</b><span>dokončilo vše</span></div>
                        </div>
                    </div>
                    {trida && <TridaQr trida={trida} />}
                </div>

                <div className="prehled-tools">
                    <input
                        className="ucitel-input prehled-search"
                        type="text"
                        placeholder="Hledat hráče"
                        value={hledat}
                        onChange={(e) => setHledat(e.target.value)}
                    />
                    <select className="ucitel-input prehled-sort" value={razeni} onChange={(e) => setRazeni(e.target.value as SortKey)}>
                        <option value="joined">Řadit: pořadí připojení</option>
                        <option value="name">Řadit: jméno</option>
                        <option value="progress">Řadit: postup</option>
                        <option value="score">Řadit: skóre</option>
                    </select>
                    <button type="button" className="button" onClick={() => stahnoutVse('shrnuti')} disabled={players.length === 0 || diplomy !== null}>
                        {diplomy === 'shrnuti' ? `Píšu shrnutí ${pokrok}` : 'Stáhnout shrnutí (PDF)'}
                    </button>
                    <button type="button" className="button" onClick={() => stahnoutVse('certifikat')} disabled={!players.some(obhajil) || diplomy !== null}>
                        {diplomy === 'certifikat' ? `Píšu certifikáty ${pokrok}` : 'Stáhnout certifikáty (PDF)'}
                    </button>
                    <div className="prehled-menu">
                        <button type="button" className="button" onClick={() => (nabidka ? zavritNabidku() : setNabidka(true))} disabled={generuji}>
                            {generuji ? 'Píšu pracovní list…' : 'Pracovní list'}
                        </button>
                        {nabidka && (
                            <>
                                <div className="prehled-menu-backdrop" onClick={zavritNabidku} />
                                <div className="prehled-menu-list">
                                    <div className="prehled-menu-title">{WORKSHEET_LEVELS.find(l => l.id === verze)?.label} – stáhnout jako:</div>
                                    {WORKSHEET_FORMATS.map(f => (
                                        <button key={f.id} type="button" className="button" onClick={() => pracovniList(f.id)}>{f.label}</button>
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                    <button type="button" className="button" onClick={resetovat}>Resetovat</button>
                    <button type="button" className="button" onClick={odebratVsechny} disabled={players.length === 0}>Odebrat všechny</button>
                </div>

                {chyba && <p className="ucitel-chyba">{chyba}</p>}

                <table className="prehled-table">
                    <thead>
                        <tr>
                            <th>Hráč</th>
                            <th>Postup</th>
                            <th>Vyřešené úlohy</th>
                            <th>Body</th>
                            <th>Naposledy aktivní</th>
                            <th className="prehled-cert-col">Cert.</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {zobrazeni.length === 0 && (
                            <tr>
                                <td colSpan={7} className="prehled-empty">
                                    {players.length === 0 ? 'Zatím se nikdo nepřipojil.' : 'Nikdo neodpovídá hledání.'}
                                </td>
                            </tr>
                        )}
                        {zobrazeni.map((p) => (
                            <tr key={p.id}>
                                <td>
                                    <span className={`prehled-dot ${now - p.lastSeen < ONLINE_MS ? 'prehled-dot-on' : ''}`} />
                                    {p.name}
                                </td>
                                <td>
                                    <div className="prehled-bar">
                                        <div
                                            className="prehled-bar-fill"
                                            style={{ width: `${Math.min(100, (p.completedTasks / total) * 100)}%` }}
                                        />
                                    </div>
                                </td>
                                <td className="prehled-num">{p.completedTasks} / {total}</td>
                                <td className="prehled-num">{p.score} / {p.maxScore ?? 0}</td>
                                <td>{formatSeen(p.lastSeen)}</td>
                                <td className="prehled-cert-col">
                                    {obhajil(p)
                                        ? <span className="prehled-cert-ok" title="Má víc než 55 % bodů, může dostat certifikát">✔</span>
                                        : <span className="prehled-cert-no" title="Zatím nemá víc než 55 % bodů">✖</span>}
                                </td>
                                <td>
                                    <button
                                        type="button"
                                        className="button prehled-remove"
                                        onClick={() => stahnoutJednoho(p, 'shrnuti')}
                                        disabled={!p.results?.length || certId !== null}
                                        title={p.results?.length ? 'Stáhnout shrnutí (PDF)' : 'Žák zatím nic nevyřešil'}
                                    >
                                        {certId === `${p.id}-shrnuti` ? 'Píšu…' : 'Shrnutí'}
                                    </button>
                                    <button
                                        type="button"
                                        className="button prehled-remove"
                                        onClick={() => stahnoutJednoho(p, 'certifikat')}
                                        disabled={!obhajil(p) || certId !== null}
                                        title={obhajil(p) ? 'Stáhnout certifikát (PDF)' : 'Certifikát jde vytisknout, až bude mít hráč víc než 55 % bodů'}
                                    >
                                        {certId === `${p.id}-certifikat` ? 'Píšu…' : 'Certifikát'}
                                    </button>
                                    <button type="button" className="button prehled-remove" onClick={() => odebrat(p)}>Odebrat</button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export default UcitelPrehledPage;
