import { useEffect } from 'react';
import { setHacked } from '../lib/hack';
import { addressPrefix } from '../ai/nick';
import { playerCharacter } from '../apps/player';
import { withBase } from '../lib/basePath';
import { reportTask, isTaskDone } from '../ai/progress';
import './link.css';

// The page a "prize" link from an SMS leads to: shown in a fake browser window, it says the device was hacked and then
// explains that it was only a demonstration (nothing real happens) and how the trick works. "Zpět" returns to the SMS.
export default function LinkPage ()
{
    const params = new URLSearchParams(window.location.search);
    const domain = (params.get('d') ?? 'odkaz.example').replace(/[^a-z0-9.-]/gi, '').slice(0, 80) || 'odkaz.example';
    // The click "hacks" the PC: back at the computer the player only sees the lock screen.
    useEffect(() => { setHacked(); reportTask('odkaz', 0, 0, 'Klikl na odkaz s falešnou výhrou z SMS, zařízení se v ukázce "zamklo". Šlo o předvedení, jak podvodný odkaz funguje.');
        // Opening the link from the fake contest is the worst outcome of that Instagram contact.
        if (!isTaskDone('ig-soutez')) reportTask('ig-soutez', -5, 5, 'Otevřel/a odkaz ze SMS od falešné soutěže, což je přesně to, o co se podvodníci snaží.');
    }, []);
    const goBack = () => { window.location.href = withBase(`/play?postava=${playerCharacter().id}&pc=room`); };

    // Enter = Zpět, like the other buttons of the game.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); goBack(); } };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });

    return (
        <div className="lnk-page">
            <div className="lnk-chrome">
                <div className="lnk-tabs"><span className="lnk-tab">⚠ Zařízení napadeno</span></div>
                <div className="lnk-bar">
                    <button className="lnk-back" onClick={goBack}>← Zpět</button>
                    <div className="lnk-url"><span className="lnk-lock">⚠ Nezabezpečeno</span> https://{domain}/</div>
                </div>
                <div className="lnk-view">
                    <section className="lnk-hacked">
                        <h1>☠ ZAHACKOVÁNO!</h1>
                        <p>Tvoje zařízení bylo napadeno. Hackeři mají přístup k tvým fotkám, zprávám a heslům.</p>
                        <div className="lnk-fake-bar"><i /></div>
                        <small>Kopírování souborů… 87 %</small>
                    </section>

                    <section className="lnk-explain">
                        <h2>Klid, {addressPrefix()}tohle byl jen nácvik 🛡</h2>
                        <p>Stránka je smyšlená a nic se ve skutečnosti nestalo. V hře ale tvůj počítač přestane fungovat, aby ses mohl(a) podívat, jak by to vypadalo doopravdy. Takhle ale vypadá podvodný odkaz z falešné výhry: stačí na něj kliknout a zkusit „vyzvednout cenu“.</p>
                        <h3>Čeho sis mohl(a) všimnout dřív</h3>
                        <ul>
                            <li><b>Výhra, do které ses nepřihlásil(a).</b> Skutečné soutěže tě nevylosují, když ses nezúčastnil(a).</li>
                            <li><b>Divná adresa.</b> Slova jako „vyzvednou“ a „vyhru“ v doméně jsou typický trik, adresa není žádná známá firma.</li>
                            <li><b>Spěch a tlak.</b> „Odpověz hned“ a „nabídka brzy vyprší“ mají vypnout přemýšlení.</li>
                            <li><b>Chtějí údaje nebo kliknutí.</b> Jméno, adresu nebo „ověřovací kód“ nikdy nepiš cizímu odesílateli.</li>
                        </ul>
                        <h3>Co dělat příště</h3>
                        <ul>
                            <li>Na odkaz neklikej, zprávu smaž a číslo nahlas.</li>
                            <li>Když si nejsi jistý/á, ukaž zprávu rodiči nebo učiteli.</li>
                            <li>Pokud jsi omylem klikl(a), změň hesla a řekni to dospělému.</li>
                        </ul>
                        <button className="lnk-btn" onClick={goBack}>← Zpět k počítači</button>
                    </section>
                </div>
            </div>
        </div>
    );
}
