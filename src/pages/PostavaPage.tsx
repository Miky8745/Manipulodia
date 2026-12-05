import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-ext-400.css';
import '@fontsource/vt323/latin-400.css';
import { useState } from 'react';
import { CHARACTERS, CharacterId } from '../lib/characters';
import { currentNick } from '../lib/session';
import { routePath, withBase } from '../lib/basePath';
import { WelcomeBackButton } from '../components/buttons/WelcomeBackButton';
import { NAVOD_SEEN_KEY } from './NavodPage';

function PostavaPage()
{
    const prezdivka = currentNick();
    // /zaci/postava and /verejnost/postava are reached from the nickname page of the same role.
    const back = routePath().startsWith('/zaci') ? '/zaci' : '/verejnost';
    const [postava, setPostava] = useState<CharacterId>(CHARACTERS[0].id);

    const doHry = () => {
        const params = new URLSearchParams({ postava });
        if (prezdivka) params.set('prezdivka', prezdivka);
        // The first time ever: a short manual with a practice room before the game itself.
        const firstTime = localStorage.getItem(NAVOD_SEEN_KEY) !== '1';
        window.location.href = withBase(`/${firstTime ? 'navod' : 'play'}?${params.toString()}`);
    };

    return (
        <div id="app" className="ucitel-bg">
            <div className="ucitel-panel postava-panel">
                <WelcomeBackButton to={back} />
                <h1 className="ucitel-title">Vyber postavu</h1>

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
