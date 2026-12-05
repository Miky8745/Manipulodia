import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-ext-400.css';
import '@fontsource/vt323/latin-400.css';
import { useState } from 'react';
import { CHARACTERS, CharacterId } from '../lib/characters';
import { currentNick, setPlayerGender, type Gender } from '../lib/session';
import { routePath, withBase } from '../lib/basePath';
import { WelcomeBackButton } from '../components/buttons/WelcomeBackButton';

function PostavaPage()
{
    const prezdivka = currentNick();
    // /zaci/postava and /verejnost/postava are reached from the nickname page of the same role.
    const back = routePath().startsWith('/zaci') ? '/zaci' : '/verejnost';
    const [postava, setPostava] = useState<CharacterId>(CHARACTERS[0].id);
    // Girl / boy: the AI chats use it for the Czech endings. Picking a character preselects its gender, the buttons can override it.
    const [pohlavi, setPohlavi] = useState<Gender>(CHARACTERS[0].gender);

    const doHry = () => {
        setPlayerGender(pohlavi);
        const params = new URLSearchParams({ postava });
        if (prezdivka) params.set('prezdivka', prezdivka);
        // Always through the short manual first.
        window.location.href = withBase('/navod?' + params.toString());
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
                            onClick={() => { setPostava(c.id); setPohlavi(c.gender); }}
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

                <label className="ucitel-label">Hraju za</label>
                <div className="ucitel-kategorie">
                    {([['f', 'Holku'], ['m', 'Kluka']] as const).map(([id, label]) => (
                        <button
                            key={id}
                            type="button"
                            className={`ucitel-kategorie-btn ${pohlavi === id ? 'ucitel-kategorie-btn-active' : ''}`}
                            onClick={() => setPohlavi(id)}
                        >
                            {label}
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
