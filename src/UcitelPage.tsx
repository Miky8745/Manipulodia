import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-ext-400.css';
import '@fontsource/vt323/latin-400.css';
import { useState } from 'react';
import { withBase } from './basePath';
import { apiFetch } from './apiFetch';
import { generateTridaId } from './trida';
import { WelcomeBackButton } from './WelcomeBackButton';

export type Kategorie = '10-12' | '13-15';

const KATEGORIE: Kategorie[] = ['10-12', '13-15'];

function UcitelPage()
{
    const [kategorie, setKategorie] = useState<Kategorie | null>(null);
    const [skola, setSkola] = useState('');
    const [chyba, setChyba] = useState<string | null>(null);
    const [odesilam, setOdesilam] = useState(false);

    const start = async () => {
        if (!kategorie)
        {
            setChyba('Vyber prosím kategorii.');
            return;
        }

        if (skola.trim() === '')
        {
            setChyba('Zadej prosím název školy.');
            return;
        }

        // Every press is a new game, so it always gets a brand-new class code.
        const trida = generateTridaId();
        setOdesilam(true);
        try
        {
            const res = await apiFetch('/api/classes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: trida, skola: skola.trim(), kategorie })
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
        }
        catch
        {
            setChyba('Třídu se nepodařilo vytvořit na serveru. Zkus to prosím znovu.');
            setOdesilam(false);
            return;
        }

        const params = new URLSearchParams({
            kategorie,
            skola: skola.trim(),
            trida
        });
        window.location.href = withBase(`/ucitel/prehled?${params.toString()}`);
    };

    return (
        <div id="app" className="ucitel-bg">
            <div className="ucitel-panel ucitel-panel-wide">
                <WelcomeBackButton />
                <h1 className="ucitel-title">Manipulodia - učitelé</h1>

                <label className="ucitel-label">Kategorie</label>
                <div className="ucitel-kategorie">
                    {KATEGORIE.map((k) => (
                        <button
                            key={k}
                            type="button"
                            className={`ucitel-kategorie-btn ${kategorie === k ? 'ucitel-kategorie-btn-active' : ''}`}
                            onClick={() => {
                                setKategorie(k);
                                setChyba(null);
                            }}
                        >
                            {k}
                        </button>
                    ))}
                </div>

                <label className="ucitel-label" htmlFor="ucitel-skola">Škola</label>
                <input
                    id="ucitel-skola"
                    className="ucitel-input"
                    type="text"
                    placeholder="Zadej název školy"
                    value={skola}
                    onChange={(e) => {
                        setSkola(e.target.value);
                        setChyba(null);
                    }}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') start();
                    }}
                />

                {chyba && <p className="ucitel-chyba">{chyba}</p>}

                <button type="button" className="button ucitel-start" onClick={start} disabled={odesilam}>
                    Do třídy
                </button>
            </div>
        </div>
    );
}

export default UcitelPage;
