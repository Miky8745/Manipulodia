import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-ext-400.css';
import '@fontsource/vt323/latin-400.css';
import { useState } from 'react';

type Mode = 'pribehovka' | 'volna';

const MODES: [Mode, string][] = [
    ['pribehovka', 'Příběhovka'],
    ['volna', 'Volná hra']
];

// Window after the manual: the player picks the game mode. "Do hry" is enabled once one is chosen (it does nothing yet).
function GamemodePage ()
{
    const [mode, setMode] = useState<Mode | null>(null);

    const doHry = () => {
        // Not implemented yet.
    };

    return (
        <div id="app" className="ucitel-bg">
            <div className="ucitel-panel">
                <h1 className="ucitel-title">Gamemode</h1>

                <div className="ucitel-kategorie">
                    {MODES.map(([id, label]) => (
                        <button
                            key={id}
                            type="button"
                            className={`ucitel-kategorie-btn ${mode === id ? 'ucitel-kategorie-btn-active' : ''}`}
                            onClick={() => setMode(id)}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                <button type="button" className="button ucitel-start" disabled={!mode} onClick={doHry}>
                    Do hry
                </button>
            </div>
        </div>
    );
}

export default GamemodePage;
