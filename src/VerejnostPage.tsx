import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-ext-400.css';
import '@fontsource/vt323/latin-400.css';
import { useCallback, useState } from 'react';
import { rememberRole, resetGameState } from './session';
import { withBase } from './basePath';
import { apiFetch } from './apiFetch';
import { normalizeTrida, TRIDA_KEY, PLAYER_ID_KEY } from './trida';
import TridaScanner, { canScanQr } from './TridaScanner';

function VerejnostPage({ basePath = '/verejnost' }: { basePath?: string })
{
    const [prezdivka, setPrezdivka] = useState('');
    const [chyba, setChyba] = useState<string | null>(null);
    const jeZak = basePath === '/zaci';
    const [trida, setTrida] = useState(() =>
        normalizeTrida(new URLSearchParams(window.location.search).get('trida') ?? localStorage.getItem(TRIDA_KEY) ?? ''));
    const [skenuji, setSkenuji] = useState(false);
    const [odesilam, setOdesilam] = useState(false);

    const naskenovano = useCallback((kod: string) => {
        setTrida(kod);
        setSkenuji(false);
        setChyba(null);
    }, []);

    const start = async () => {
        if (prezdivka.trim() === '')
        {
            setChyba('Zadej prosím přezdívku.');
            return;
        }

        let playerId: string | null = null;
        if (jeZak)
        {
            if (trida === '')
            {
                setChyba('Zadej kód třídy nebo naskenuj QR kód.');
                return;
            }

            setOdesilam(true);
            try
            {
                const res = await apiFetch('/api/players', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: prezdivka.trim(), trida })
                });
                if (res.status === 404)
                {
                    setChyba('Třída s tímto kódem neexistuje.');
                    setOdesilam(false);
                    return;
                }
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                playerId = String((await res.json()).id);
            }
            catch
            {
                setChyba('Nepodařilo se připojit ke třídě. Zkus to prosím znovu.');
                setOdesilam(false);
                return;
            }
        }

        resetGameState(); // a new player means a new game: no chats from the previous one
        rememberRole(jeZak ? 'zaci' : 'verejnost', prezdivka.trim());
        if (jeZak && playerId)
        {
            localStorage.setItem(TRIDA_KEY, trida);
            localStorage.setItem(PLAYER_ID_KEY, playerId);
        }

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

                {jeZak && (
                    <>
                        <label className="ucitel-label" htmlFor="zaci-trida">Kód třídy</label>
                        <input
                            id="zaci-trida"
                            className="ucitel-input"
                            type="text"
                            placeholder="Kód od učitele"
                            maxLength={12}
                            autoCapitalize="characters"
                            value={trida}
                            onChange={(e) => {
                                setTrida(normalizeTrida(e.target.value));
                                setChyba(null);
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') start();
                            }}
                        />
                        {canScanQr && !skenuji && (
                            <button type="button" className="button trida-scan-btn" onClick={() => setSkenuji(true)}>
                                Skenovat QR kód
                            </button>
                        )}
                        {skenuji && <TridaScanner onCode={naskenovano} onClose={() => setSkenuji(false)} />}
                    </>
                )}

                {chyba && <p className="ucitel-chyba">{chyba}</p>}

                <button type="button" className="button ucitel-start" onClick={start} disabled={odesilam}>
                    Pokračovat
                </button>
            </div>
        </div>
    );
}

export default VerejnostPage;
