import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-ext-400.css';
import '@fontsource/vt323/latin-400.css';
import { useEffect, useRef, useState } from 'react';
import { CHARACTERS, isCharacterId } from '../lib/characters';
import { currentNick } from '../lib/session';
import { withBase } from '../lib/basePath';

export const NAVOD_SEEN_KEY = 'manipulodia-navod-v1';

const ARENA_W = 640;
const ARENA_H = 340;
const SIZE = 48;
const SPEED = 3;
const DESK = { x: 470, y: 40, w: 120, h: 70 };

type Krok = 'pohyb' | 'pocitac' | 'dialog' | 'bublina' | 'hotovo';
const KROKY: { id: Krok; nazev: string }[] = [
    { id: 'pohyb', nazev: 'Pohyb' },
    { id: 'pocitac', nazev: 'Tlačítko u počítače' },
    { id: 'dialog', nazev: 'Dialog a Esc' },
    { id: 'bublina', nazev: 'Bublina se zprávou' }
];

const DIALOG = [
    'Stařík: Ahoj! Tohle je ukázkový dialog. Posuneš ho klávesou Esc, Enter nebo mezerníkem.',
    'Stařík: Takhle se v dialozích hry odpovídá a posouvá dál. Ještě jednou a je to.'
];

const MOVE_KEYS: Record<string, [number, number]> = {
    w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0]
};

function NavodPage ()
{
    const params = new URLSearchParams(window.location.search);
    const wanted = params.get('postava');
    const postava = CHARACTERS.find(c => c.id === (isCharacterId(wanted) ? wanted : null)) ?? CHARACTERS[0];
    const prezdivka = currentNick();

    const [pos, setPos] = useState({ x: 80, y: 220 });
    const [kroky, setKroky] = useState<Record<Krok, boolean>>({ pohyb: false, pocitac: false, dialog: false, bublina: false, hotovo: false });
    const [dialogIdx, setDialogIdx] = useState<number | null>(null);
    const [bublina, setBublina] = useState(false);
    const [rHint, setRHint] = useState(false);
    const keys = useRef(new Set<string>());
    const moved = useRef(0);
    const posRef = useRef(pos);
    const state = useRef({ kroky, dialogIdx, atDesk: false });

    const atDesk = pos.x + SIZE > DESK.x - 20 && pos.x < DESK.x + DESK.w + 20 && pos.y < DESK.y + DESK.h + 30;
    state.current = { kroky, dialogIdx, atDesk };

    const hotovoKrok = (id: Krok) => setKroky(k => (k[id] ? k : { ...k, [id]: true }));

    const pocitac = () => {
        if (!state.current.atDesk || state.current.dialogIdx !== null) return;
        hotovoKrok('pocitac');
        setDialogIdx(0);
    };

    const dalsiDialog = () => {
        const idx = state.current.dialogIdx;
        if (idx === null) return;
        if (idx + 1 < DIALOG.length) setDialogIdx(idx + 1);
        else { setDialogIdx(null); hotovoKrok('dialog'); setBublina(true); }
    };

    useEffect(() => {
        const down = (e: KeyboardEvent) => {
            const key = e.key.toLowerCase();
            if (key in MOVE_KEYS) { keys.current.add(key); e.preventDefault(); return; }
            if (e.repeat) return;
            if (key === 'enter' || key === ' ' || key === 'escape')
            {
                if (state.current.dialogIdx !== null) { e.preventDefault(); dalsiDialog(); }
                else if (key === 'enter' && state.current.atDesk) { e.preventDefault(); pocitac(); }
            }
            else if (key === 'r') setRHint(true);
        };
        const up = (e: KeyboardEvent) => { keys.current.delete(e.key.toLowerCase()); };
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);

        let raf = 0;
        const tick = () => {
            let dx = 0, dy = 0;
            if (state.current.dialogIdx === null) for (const k of keys.current) { dx += MOVE_KEYS[k][0]; dy += MOVE_KEYS[k][1]; }
            if (dx || dy)
            {
                const len = Math.hypot(dx, dy);
                const p = posRef.current;
                const next = {
                    x: Math.max(0, Math.min(ARENA_W - SIZE, p.x + (dx / len) * SPEED)),
                    y: Math.max(0, Math.min(ARENA_H - SIZE, p.y + (dy / len) * SPEED))
                };
                moved.current += Math.hypot(next.x - p.x, next.y - p.y);
                posRef.current = next;
                setPos(next);
                if (moved.current > 250) hotovoKrok('pohyb');
            }
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);

        return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
            cancelAnimationFrame(raf);
        };
    }, []);

    const hold = (key: string, on: boolean) => { if (on) keys.current.add(key); else keys.current.delete(key); };

    const doHry = () => {
        try { localStorage.setItem(NAVOD_SEEN_KEY, '1'); } catch { /* storage blocked */ }
        const q = new URLSearchParams({ postava: postava.id });
        if (prezdivka) q.set('prezdivka', prezdivka);
        window.location.href = withBase(`/play?${q.toString()}`);
    };

    const splneno = KROKY.every(k => kroky[k.id]);
    const aktualni = KROKY.find(k => !kroky[k.id])?.id ?? 'hotovo';
    const napoveda: Record<Krok, string> = {
        pohyb: 'Pohybuj postavou klávesami W A S D nebo šipkami (na dotykové obrazovce tlačítky pod hrou). Projdi se po místnosti.',
        pocitac: 'Dojdi k zářícímu počítači vpravo nahoře. Objeví se tlačítko. Zmáčkni Enter nebo na něj klikni.',
        dialog: 'Postupuj dialogem klávesou Esc, Enter nebo mezerníkem.',
        bublina: 'Přišla zpráva! Bublina se otevře jen kliknutím na ni (Enter ji neotevře). Zkus to.',
        hotovo: 'Máš splněno. Můžeš jít do hry.'
    };

    return (
        <div id="app" className="ucitel-bg nv-bg">
            <div className="ucitel-panel nv-panel">
                <h1 className="ucitel-title">Jak se hraje</h1>

                <ol className="nv-steps">
                    {KROKY.map(k => (
                        <li key={k.id} className={kroky[k.id] ? 'nv-done' : aktualni === k.id ? 'nv-current' : ''}>
                            {kroky[k.id] ? '✔' : '○'} {k.nazev}
                        </li>
                    ))}
                </ol>
                <p className="nv-hint">{napoveda[aktualni]}</p>

                <div className="nv-arena" style={{ width: ARENA_W, height: ARENA_H }}>
                    <div className={`nv-desk ${atDesk ? 'nv-desk-glow' : ''}`} style={{ left: DESK.x, top: DESK.y, width: DESK.w, height: DESK.h }}>💻</div>
                    <div
                        className="nv-player"
                        style={{
                            left: pos.x, top: pos.y, width: SIZE, height: Math.round(SIZE / postava.aspect),
                            backgroundImage: `url(${postava.sheetUrl})`
                        }}
                    />
                    {atDesk && dialogIdx === null && (
                        <button type="button" className="computer-button nv-pc-btn" onClick={pocitac}>Vstup do online světa</button>
                    )}
                    {dialogIdx !== null && (
                        <div className="nv-dialog" onClick={dalsiDialog}>
                            <p>{DIALOG[dialogIdx]}</p>
                            <small>Esc / Enter / mezerník ▸</small>
                        </div>
                    )}
                    {bublina && !kroky.bublina && (
                        <button type="button" className="nv-notice" onClick={() => { setBublina(false); hotovoKrok('bublina'); }}>
                            <span>💬</span>
                            <span><b>Kamarád</b><br />Ahoj, máš chvilku?</span>
                            <small>WhatsApp · teď</small>
                        </button>
                    )}
                </div>

                <div className="nv-pad">
                    {([['w', '▲'], ['a', '◀'], ['s', '▼'], ['d', '▶']] as const).map(([k, label]) => (
                        <button
                            key={k}
                            type="button"
                            className="button nv-pad-btn"
                            onPointerDown={() => hold(k, true)}
                            onPointerUp={() => hold(k, false)}
                            onPointerLeave={() => hold(k, false)}
                            onPointerCancel={() => hold(k, false)}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                <div className="nv-legend">
                    <h2>Ovládání a tlačítka ve hře</h2>
                    <ul>
                        <li><b>W A S D / šipky</b> – pohyb postavy (na telefonu joystick vlevo dole).</li>
                        <li><b>Enter</b> – stiskne tlačítko, které je právě na obrazovce (na telefonu tlačítko vpravo dole).</li>
                        <li><b>Esc / Enter / mezerník</b> – posune dialog dál.</li>
                        <li><b>Vstup do online světa</b> – objeví se u počítače v pokoji. Online svět je místo, kde ti píšou cizí lidé.</li>
                        <li><b>Vypnout PC</b> – vrátí tě z online světa zpět do pokoje.</li>
                        <li><b>Opustit dům</b> – vyjdeš z domu ven.</li>
                        <li><b>Pohladit</b> – u kočky.</li>
                        <li><b>Bublina se zprávou</b> – nová zpráva. Otevře se jen kliknutím na ni.</li>
                        <li><b>Celá obrazovka</b> – tlačítko v rohu hry.</li>
                        <li className={rHint ? 'nv-warn' : ''}><b>R</b> – restart hry od začátku (smaže rozehraný postup). Nemačkej ji omylem!</li>
                    </ul>
                </div>

                <button type="button" className="button ucitel-start" onClick={doHry}>
                    {splneno ? 'Do hry' : 'Přeskočit a jít do hry'}
                </button>
            </div>
        </div>
    );
}

export default NavodPage;
