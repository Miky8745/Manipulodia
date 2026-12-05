import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-ext-400.css';
import '@fontsource/vt323/latin-400.css';
import { useState } from 'react';
import { rememberRole, resetGameState } from './session';
import { withBase } from './basePath';

function VerejnostPage({ basePath = '/verejnost' }: { basePath?: string })
{
    const [prezdivka, setPrezdivka] = useState('');
    const [chyba, setChyba] = useState<string | null>(null);

    const start = () => {
        if (prezdivka.trim() === '')
        {
            setChyba('Zadej prosím přezdívku.');
            return;
        }

        resetGameState(); // a new player means a new game: no chats from the previous one
        rememberRole(basePath === '/zaci' ? 'zaci' : 'verejnost', prezdivka.trim());

        const params = new URLSearchParams({ prezdivka: prezdivka.trim() });
        window.location.href = withBase(`${basePath}/postava?${params.toString()}`);
    };

    return (
        <div id="app" className="ucitel-bg">
            <div className="ucitel-panel ucitel-panel-wide">
                <h1 className="ucitel-title">Manipulodia - {basePath === '/zaci' ? 'žáci' : 'veřejnost'}</h1>

                <label className="ucitel-label" htmlFor="verejnost-prezdivka">Přezdívka</label>
                <input
                    id="verejnost-prezdivka"
                    className="ucitel-input"
                    type="text"
                    placeholder="Zadej svou přezdívku"
                    maxLength={30}
                    value={prezdivka}
                    onChange={(e) => {
                        setPrezdivka(e.target.value);
                        setChyba(null);
                    }}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') start();
                    }}
                />

                {chyba && <p className="ucitel-chyba">{chyba}</p>}

                <button type="button" className="button ucitel-start" onClick={start}>
                    Pokračovat
                </button>
            </div>
        </div>
    );
}

export default VerejnostPage;
