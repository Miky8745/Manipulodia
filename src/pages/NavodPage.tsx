import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-ext-400.css';
import '@fontsource/vt323/latin-400.css';
import { useEffect, useRef, useState } from 'react';
import { CHARACTERS, isCharacterId } from '../lib/characters';
import { currentNick, rememberedRole } from '../lib/session';
import { withBase } from '../lib/basePath';

export const NAVOD_SEEN_KEY = 'manipulodia-navod-v1';

import mainMapUrl from '../sprites/environments/main.jpg';

const MAP_W = 1920;
const MAP_H = 1280;
// Start of the player on the map (image coordinates, same as the spawn point in the game).
const START = { x: 773 + 21, y: 567 };
// Character height on screen (the same as in the game). Map is shown un-scaled (1:1).
const CHAR_H = Math.round(56 * 1.8);
const SPEED = 3;

const clampTo = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

const MOVE_KEYS: Record<string, [number, number]> = {
    w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0]
};

function NavodPage ()
{
    const params = new URLSearchParams(window.location.search);
    const wanted = params.get('postava');
    const postava = CHARACTERS.find(c => c.id === (isCharacterId(wanted) ? wanted : null)) ?? CHARACTERS[0];
    const prezdivka = currentNick();
    const charW = Math.round(CHAR_H * postava.aspect);
    const CHAR_W = charW;
    const cx0 = () => Math.max(0, Math.min(Math.max(0, MAP_W - viewSize.current.w), START.x - viewSize.current.w / 2));
    const cy0 = () => Math.max(0, Math.min(Math.max(0, MAP_H - viewSize.current.h), START.y - viewSize.current.h / 2));

    const viewRef = useRef<HTMLDivElement>(null);
    const [view, setView] = useState({ w: 600, h: 500 });
    const [pos, setPos] = useState(START);   // feet position in map coordinates
    const keys = useRef(new Set<string>());
    const posRef = useRef(pos);
    const viewSize = useRef(view);
    viewSize.current = view;
    // Same sprite logic as in the game: rows down / up / left (right = left mirrored), 8 fps walk cycle.
    const [anim, setAnim] = useState({ facing: 'down' as 'down' | 'up' | 'left', flip: false, moving: false });
    const back = `/${rememberedRole() ?? 'zaci'}/postava`;

    useEffect(() => {
        const el = viewRef.current;
        if (!el) return;
        const measure = () => setView({ w: el.clientWidth, h: el.clientHeight });
        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    useEffect(() => {
        const down = (e: KeyboardEvent) => {
            const key = e.key.toLowerCase();
            if (key in MOVE_KEYS) { keys.current.add(key); e.preventDefault(); }
        };
        const up = (e: KeyboardEvent) => { keys.current.delete(e.key.toLowerCase()); };
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);

        let raf = 0;
        const tick = () => {
            let dx = 0, dy = 0;
            for (const k of keys.current) { dx += MOVE_KEYS[k][0]; dy += MOVE_KEYS[k][1]; }
            if (dx || dy)
            {
                const facing = dx !== 0 ? 'left' : dy < 0 ? 'up' : 'down';
                const flip = dx !== 0 && dx < 0;
                setAnim(a => (a.facing === facing && a.flip === flip && a.moving ? a : { facing, flip, moving: true }));
                const len = Math.hypot(dx, dy);
                const p = posRef.current;
                const next = {
                    x: clampTo(p.x + (dx / len) * SPEED, cx0() + CHAR_W / 2, cx0() + viewSize.current.w - CHAR_W / 2),
                    y: clampTo(p.y + (dy / len) * SPEED, cy0() + CHAR_H, cy0() + viewSize.current.h)
                };
                posRef.current = next;
                setPos(next);
            }
            else setAnim(a => (a.moving ? { ...a, moving: false } : a));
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

    // Static camera: a fixed cut-out of the un-scaled map around the start point; the player moves, not the map.
    const camX = Math.max(0, Math.min(Math.max(0, MAP_W - view.w), START.x - view.w / 2));
    const camY = Math.max(0, Math.min(Math.max(0, MAP_H - view.h), START.y - view.h / 2));

    const row = anim.facing === 'down' ? 0 : anim.facing === 'up' ? 1 : 2;
    const col = anim.moving ? Math.floor(performance.now() / 125) % 4 : 0;

    return (
        <div id="app" className="ucitel-bg nv-bg">
            <div className="ucitel-panel nv-window">
                <div className="nv-split">
                    <div className="nv-map" ref={viewRef}>
                        <div
                            className="nv-map-img"
                            style={{ width: MAP_W, height: MAP_H, backgroundImage: `url(${mainMapUrl})`, transform: `translate(${-camX}px, ${-camY}px)` }}
                        >
                            <div
                                className="nv-player"
                                style={{
                                    left: pos.x - charW / 2, top: pos.y - CHAR_H, width: charW, height: CHAR_H,
                                    backgroundImage: `url(${postava.sheetUrl})`,
                                    backgroundPosition: `${(col / 3) * 100}% ${(row / 3) * 100}%`,
                                    transform: anim.flip ? 'scaleX(-1)' : undefined
                                }}
                            />
                        </div>
                    </div>

                    <div className="nv-side">
                        <div className="nv-head">
                            <h1 className="ucitel-title">Jak se hraje</h1>
                            <a className="welcome-back-button nv-back" href={withBase(back)}>← Výběr postavy</a>
                        </div>
                        <div className="nv-legend">
                            <h2>Pohyb postavy</h2>
                            <ul>
                                <li><b>W</b> – nahoru</li>
                                <li><b>A</b> – doleva</li>
                                <li><b>S</b> – dolů</li>
                                <li><b>D</b> – doprava</li>
                            </ul>
                            <p className="nv-hint">Vyzkoušej si to na mapce vlevo. Postavou pohybuješ klávesami W A S D.</p>
                            <p className="nv-hint">Na tlačítka ve hře se klikne myší (na telefonu klepnutím).</p>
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

                        <button type="button" className="button ucitel-start" onClick={doHry}>Do hry</button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default NavodPage;
