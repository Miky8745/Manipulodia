import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-ext-400.css';
import '@fontsource/vt323/latin-400.css';
import { useEffect, useState } from 'react';
import { loadSections } from '../ai/progress';
import { reviewStudent, type CertificateReview } from '../ai/review';
import { CERT_THRESHOLD, certificateFilename, downloadCertificates, downloadDiplomas } from '../lib/certificate';
import { playerNick } from '../ai/nick';
import { playerCharacter } from '../apps/player';
import { restartPlatform } from '../lib/session';
import { downloadWorksheet, loadWorksheet, WORKSHEET_LEVELS, type WorksheetLevel } from '../lib/worksheet';
import { withBase } from '../lib/basePath';

// The end page (pupil and public): how the player did (total ring + a bar per section), the summary, the certificate when more
// than 50 % of the points were earned, the summary as a PDF and the worksheet.
function KonecPage()
{
    const name = playerNick() || 'Hráč';
    const sections = loadSections();
    const got = sections.reduce((a, s) => a + s.points, 0);
    const max = sections.reduce((a, s) => a + s.max, 0);
    const percent = max > 0 ? Math.round((got / max) * 100) : 0;
    const mamCert = max > 0 && got / max >= CERT_THRESHOLD;
    const girl = playerCharacter().gender === 'f';
    const [pise, setPise] = useState(false);
    const [review, setReview] = useState<CertificateReview | null>(null);
    const [list, setList] = useState<WorksheetLevel | null>(null);

    // The written summary is shown on the page too (the AI writes it; without a model the notes of the game are used).
    useEffect(() => {
        let alive = true;
        reviewStudent(name, playerCharacter().gender, sections).then(r => { if (alive) setReview(r); });
        return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const pracovniList = async (level: WorksheetLevel) => {
        setList(level);
        try { await downloadWorksheet(await loadWorksheet(level), '', level); }
        catch { window.alert('Pracovní list se nepodařilo vytvořit. Zkus to prosím znovu.'); }
        finally { setList(null); }
    };

    const shrnuti = async () => {
        setPise(true);
        try
        {
            const done = review ?? await reviewStudent(name, playerCharacter().gender, sections);
            await downloadCertificates('', [{ name, gender: playerCharacter().gender, kind: 'shrnuti', sections, review: done }], certificateFilename(name, 'shrnuti'));
        }
        finally
        {
            setPise(false);
        }
    };

    const zpet = () => { window.location.href = withBase(`/play?postava=${playerCharacter().id}`); };

    return (
        <div id="app" className="ucitel-bg nv-bg konec-page">
            <div className="ucitel-panel konec-panel">
                <h1 className="ucitel-title">Hra dokončena</h1>
                <p className="konec-lead">{name}, {girl ? 'dohrála' : 'dohrál'} jsi hru. Tady je, jak ti to šlo.</p>

                <div className="konec-total">
                    <svg className="konec-ring" viewBox="0 0 120 120" role="img" aria-label={`Celkem ${percent} % bodů`}>
                        <circle cx="60" cy="60" r="50" fill="none" stroke="#1c2038" strokeWidth="14" />
                        <circle cx="60" cy="60" r="50" fill="none" stroke={mamCert ? '#3ddc84' : '#0ec3c9'} strokeWidth="14" strokeDasharray={`${(Math.max(0, Math.min(100, percent)) / 100) * 314} 314`} transform="rotate(-90 60 60)" />
                        <text x="60" y="68" textAnchor="middle" fontSize="24" fill="#f2f2f2" fontFamily="'Press Start 2P', monospace">{percent}%</text>
                    </svg>
                    <div><b>{got} / {max}</b> bodů <span>({percent} %)</span></div>
                </div>

                <div className="konec-chart" role="img" aria-label="Graf bodů za jednotlivé situace">
                    {sections.map(s => (
                        <div key={s.id} className="konec-row">
                            <div className="konec-label">{s.title}</div>
                            <div className="konec-bar">
                                <div className="konec-bar-fill" style={{ width: s.max > 0 ? `${Math.max(0, Math.min(100, (s.points / s.max) * 100))}%` : '0%' }} />
                            </div>
                            <div className="konec-value">{s.max > 0 ? `${s.points} / ${s.max}` : 'bez bodů'}</div>
                        </div>
                    ))}
                </div>

                <div className="konec-summary">
                    <h2>Shrnutí</h2>
                    <p>{review ? review.summary : 'Píšu shrnutí…'}</p>
                </div>

                {mamCert
                    ? <p className="konec-ok">✔ Máš aspoň {Math.round(CERT_THRESHOLD * 100)} % bodů, certifikát je tvůj.</p>
                    : <p className="konec-no">✖ Na certifikát je potřeba aspoň {Math.round(CERT_THRESHOLD * 100)} % bodů. Zkus hru projít znovu.</p>}

                <div className="konec-buttons">
                    <button type="button" className="button" disabled={!mamCert} onClick={() => downloadDiplomas([name], certificateFilename(name, 'certifikat'))}>
                        Stáhnout certifikát
                    </button>
                    <button type="button" className="button" disabled={pise} onClick={shrnuti}>
                        {pise ? 'Píšu shrnutí…' : 'Stáhnout shrnutí (PDF)'}
                    </button>
                    {WORKSHEET_LEVELS.map(l => (
                        <button key={l.id} type="button" className="button" disabled={list !== null} onClick={() => pracovniList(l.id)} title={l.hint}>
                            {list === l.id ? 'Připravuji PDF…' : `Pracovní list: ${l.id === 'lehci' ? '10–12 let' : '13–15 let'}`}
                        </button>
                    ))}
                    <button type="button" className="button" onClick={zpet}>Zpět do hry</button>
                    <button type="button" className="button" onClick={restartPlatform}>Hrát znovu</button>
                </div>
            </div>
        </div>
    );
}

export default KonecPage;
