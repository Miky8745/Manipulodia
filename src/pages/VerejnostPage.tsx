import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-ext-400.css';
import '@fontsource/vt323/latin-400.css';
import { useCallback, useState } from 'react';
import { rememberRole, resetGameState } from '../lib/session';
import { withBase } from '../lib/basePath';
import { apiFetch } from '../lib/apiFetch';
import { normalizeTrida, TRIDA_KEY, PLAYER_ID_KEY } from '../lib/trida';
import TridaScanner, { canScanQr } from '../components/TridaScanner';
import { WelcomeBackButton } from '../components/buttons/WelcomeBackButton';

function VerejnostPage({ basePath = '/verejnost' }: { basePath?: string })
{
    const [prezdivka, setPrezdivka] = useState('');
    const [chyba, setChyba] = useState<string | null>(null);
    const jeZak = basePath === '/zaci';
    const [trida, setTrida] = useState(() =>
        normalizeTrida(new URLSearchParams(window.location.search).get('trida') ?? localStorage.getItem(TRIDA_KEY) ?? ''));
    const [skenuji, setSkenuji] = useState(false);
    const [odesilam, setOdesilam] = useState(false);
    // Students first enter the class PIN, then (once the class is verified) their nickname.
    const [pinOk, setPinOk] = useState(false);

    const overPin = async (kod: string = trida) => {
        if (kod === '')
        {
            setChyba('Zadej kód třídy nebo naskenuj QR kód.');
            return;
        }

        setOdesilam(true);
        try
        {
            const res = await apiFetch(`/api/classes/${encodeURIComponent(kod)}`);
            if (res.status === 404)
            {
                setChyba('Třída s tímto kódem neexistuje.');
                return;
            }
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            setTrida(kod);
            setChyba(null);
            setPinOk(true);
        }
        catch
        {
            setChyba('Nepodařilo se ověřit třídu. Zkus to prosím znovu.');
        }
        finally
        {
            setOdesilam(false);
        }
    };

    const naskenovano = useCallback((kod: string) => {
        setTrida(kod);
        setSkenuji(false);
        setChyba(null);
        overPin(kod);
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
                if (res.status === 409)
                {
                    setChyba('Tuhle přezdívku už ve třídě někdo používá. Vymysli jinou.');
                    setOdesilam(false);
                    return;
                }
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

    const zadavamPin = jeZak && !pinOk;

    return (
        <div id="app" className="ucitel-bg">
            <div className="ucitel-panel ucitel-panel-wide">
                <WelcomeBackButton />
                <h1 className="ucitel-title">Manipulodia - {jeZak ? 'žáci' : 'veřejnost'}</h1>

                {zadavamPin ? (
                    <>
                        <label className="ucitel-label" htmlFor="zaci-trida">Kód třídy (PIN)</label>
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
                                if (e.key === 'Enter') overPin();
                            }}
                        />
                        {canScanQr && !skenuji && (
                            <button type="button" className="button trida-scan-btn" onClick={() => setSkenuji(true)}>
                                Skenovat QR kód
                            </button>
                        )}
                        {skenuji && <TridaScanner onCode={naskenovano} onClose={() => setSkenuji(false)} />}
                    </>
                ) : (
                    <>
                        {jeZak && <p className="ucitel-label">Třída: {trida}</p>}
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
                    </>
                )}

                {chyba && <p className="ucitel-chyba">{chyba}</p>}

                <button
                    type="button"
                    className="button ucitel-start"
                    onClick={zadavamPin ? () => overPin() : start}
                    disabled={odesilam}
                >
                    Pokračovat
                </button>
            </div>
        </div>
    );
}

export default VerejnostPage;
