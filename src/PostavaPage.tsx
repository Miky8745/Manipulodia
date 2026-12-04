import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-ext-400.css';
import '@fontsource/vt323/latin-400.css';
import { useState } from 'react';
import { CHARACTERS, CharacterId } from './characters';

function PostavaPage()
{
    const prezdivka = new URLSearchParams(window.location.search).get('prezdivka') ?? '';
    const [postava, setPostava] = useState<CharacterId>(CHARACTERS[0].id);

    const doHry = () => {
        const params = new URLSearchParams({ postava });
        if (prezdivka) params.set('prezdivka', prezdivka);
        window.location.href = `/play?${params.toString()}`;
    };

    return (
        <div id="app" className="ucitel-bg">
            <div className="ucitel-panel postava-panel">
                <h1 className="ucitel-title">Vyber postavu</h1>
                {prezdivka && <p className="postava-nick">{prezdivka}</p>}

                <div className="postava-list">
                    {CHARACTERS.map((c) => (
                        <button
                            key={c.id}
                            type="button"
                            className={`postava-card ${postava === c.id ? 'postava-card-active' : ''}`}
                            onClick={() => setPostava(c.id)}
                        >
                            <div
                                className="postava-preview"
                                style={{
                                    backgroundImage: `url(${c.sheetUrl})`,
                                    aspectRatio: `${c.aspect}`
                                }}
                            />
                            <span>{c.label}</span>
                        </button>
                    ))}
                </div>

                <button type="button" className="button ucitel-start" onClick={doHry}>
                    Do hry
                </button>
            </div>
        </div>
    );
}

export default PostavaPage;
