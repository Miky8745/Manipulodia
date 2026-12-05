import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-ext-400.css';
import '@fontsource/vt323/latin-400.css';
import { useState } from 'react';
import { loadSections } from '../ai/progress';
import { reviewStudent } from '../ai/review';
import { CERT_THRESHOLD, certificateFilename, downloadCertificates, downloadDiplomas } from '../lib/certificate';
import { playerNick } from '../ai/nick';
import { playerCharacter } from '../apps/player';
import { restartPlatform } from '../lib/session';
import { withBase } from '../lib/basePath';

// "Game completed": how the player did (chart per section), the certificate when more than 55 % of the points were
// earned, and the AI summary as a PDF.
function KonecPage()
{
    const name = playerNick() || 'Hráč';
    const sections = loadSections();
    const got = sections.reduce((a, s) => a + s.points, 0);
    const max = sections.reduce((a, s) => a + s.max, 0);
    const percent = max > 0 ? Math.round((got / max) * 100) : 0;
    const mamCert = max > 0 && got / max > CERT_THRESHOLD;
    const [pise, setPise] = useState(false);

    const shrnuti = async () => {
        setPise(true);
        try
        {
            const review = await reviewStudent(name, playerCharacter().gender, sections);
            await downloadCertificates('', [{ name, kind: 'shrnuti', sections, review }], certificateFilename(name, 'shrnuti'));
        }
        finally
        {
            setPise(false);
        }
    };

    const zpet = () => { window.location.href = withBase(`/play?postava=${playerCharacter().id}`); };

    return (
        <div id="app" className="ucitel-bg nv-bg">
            <div className="ucitel-panel konec-panel">
                <h1 className="ucitel-title">Hra dokončena</h1>
                <p className="konec-lead">{name}, prošel/a jsi všechny situace. Tady je, jak ti to šlo.</p>

                <div className="konec-total">
                    <b>{got} / {max}</b> bodů <span>({percent} %)</span>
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

                {mamCert
                    ? <p className="konec-ok">✔ Máš víc než {Math.round(CERT_THRESHOLD * 100)} % bodů, certifikát je tvůj.</p>
                    : <p className="konec-no">✖ Na certifikát je potřeba víc než {Math.round(CERT_THRESHOLD * 100)} % bodů. Zkus hru projít znovu.</p>}

                <div className="konec-buttons">
                    <button type="button" className="button" disabled={!mamCert} onClick={() => downloadDiplomas([name], certificateFilename(name, 'certifikat'))}>
                        Stáhnout certifikát
                    </button>
                    <button type="button" className="button" disabled={pise} onClick={shrnuti}>
                        {pise ? 'Píšu shrnutí…' : 'Stáhnout shrnutí (PDF)'}
                    </button>
                    <button type="button" className="button" onClick={zpet}>Zpět do hry</button>
                    <button type="button" className="button" onClick={restartPlatform}>Hrát znovu</button>
                </div>
            </div>
        </div>
    );
}

export default KonecPage;
