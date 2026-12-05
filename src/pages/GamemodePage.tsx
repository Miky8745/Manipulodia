import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-ext-400.css';
import '@fontsource/vt323/latin-400.css';
import { useState } from 'react';
import { withBase } from '../lib/basePath';
import { GAMEMODE_KEY } from '../ai/sections';

// The chosen mode; story-only features (narrator intro, task banner...) check it. Free play stays without them.
export { GAMEMODE_KEY };
type Mode = 'pribehovka' | 'volna';

const MODES: [Mode, string][] = [
    ['pribehovka', 'Příběhovka'],
    ['volna', 'Volná hra']
];

// Window after the manual: the player picks the game mode. "Do hry" is enabled once one is chosen and starts the game; only the story mode shows the narrator intro.
function GamemodePage ()
{
    const [mode, setMode] = useState<Mode | null>(null);

    const doHry = () => {
        // The narrator's intro (picture + welcome) belongs to the story mode only.
        try
        {
            localStorage.setItem(GAMEMODE_KEY, mode ?? 'volna');
            if (mode === 'pribehovka') localStorage.setItem('manipulodia-chalet-pending', '1');
            else localStorage.removeItem('manipulodia-chalet-pending');
        }
        catch { /* storage blocked */ }
        // postava / prezdivka come from the manual's query string.
        window.location.href = withBase('/play' + window.location.search);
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
