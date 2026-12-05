import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-ext-400.css';
import '@fontsource/vt323/latin-400.css';
import { useEffect, useRef, useState } from 'react';
import { CHARACTERS, isCharacterId } from '../lib/characters';
import { currentNick, rememberedRole } from '../lib/session';
import { withBase } from '../lib/basePath';

export const NAVOD_SEEN_KEY = 'manipulodia-navod-v1';

import navodBordersText from '../bounding_boxes/navod_borders.txt?raw';
import { parseBorders } from '../game/scenes/playdemo/borders';
import navodTargetText from '../bounding_boxes/navod_target.txt?raw';
import { FullscreenButton } from '../components/buttons/FullscreenButton';
import mainMapUrl from '../sprites/environments/main.jpg';
import { GAMEMODE_KEY } from '../ai/sections';

const MAP_W = 1920;
const MAP_H = 1280;
// Start of the player on the map (image coordinates, same as the spawn point in the game).
const START = { x: 773 + 21, y: 567 };
// Character height on screen (the same as in the game). Map is shown un-scaled (1:1).
const CHAR_H = Math.round(56 * 1.8);
const SPEED = 3;

const toBoxes = (text: string): Box[] => parseBorders(text).map(b => ({ x: b.x, y: b.y, w: b.width, h: b.height }));
const LOADED_BOXES: Box[] = toBoxes(navodBordersText);
const LOADED_TARGET: Box[] = toBoxes(navodTargetText);

interface Box { x: number, y: number, w: number, h: number }

const clampTo = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// Pulls each box `factor` of the way from `anchor` toward itself (0 = at the anchor, 1 = unchanged), keeping its size.
const moveCloser = (boxes: Box[], anchor: { x: number, y: number }, factor: number): Box[] =>
    boxes.map(b => ({ x: anchor.x + (b.x - anchor.x) * factor, y: anchor.y + (b.y - anchor.y) * factor, w: b.w, h: b.h }));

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
    // Mobile (the forced-rotation layout) has a much smaller camera window, too small to also
    // show the waiting character at its real spot. Instead of zooming the whole map out, just
    // move the character (and the area that reveals "Kliknout") closer to the spawn point.
    const [isMobile, setIsMobile] = useState(() => window.matchMedia('(pointer: coarse) and (orientation: portrait)').matches);
    useEffect(() => {
        const mq = window.matchMedia('(pointer: coarse) and (orientation: portrait)');
        const update = () => setIsMobile(mq.matches);
        mq.addEventListener('change', update);
        return () => mq.removeEventListener('change', update);
    }, []);
    const targetBoxes = isMobile ? moveCloser(LOADED_TARGET, START, 0.35) : LOADED_TARGET;

    const viewRef = useRef<HTMLDivElement>(null);
    const [view, setView] = useState({ w: 600, h: 500 });
    const [pos, setPos] = useState(START);   // feet position in map coordinates
    const keys = useRef(new Set<string>());
    const posRef = useRef(pos);
    const canMove = useRef(false);   // walking is locked until the instruction about W A S D is shown
    const stickRef = useRef({ x: 0, y: 0 });   // joystick direction, -1..1
    const joyBase = useRef<HTMLDivElement>(null);
    const joyKnob = useRef<HTMLDivElement>(null);
    const joyPointer = useRef<number | null>(null);
    const boxesRef = useRef<Box[]>(LOADED_BOXES);
    const viewSize = useRef(view);
    viewSize.current = view;
    // Same sprite logic as in the game: rows down / up / left (right = left mirrored), 8 fps walk cycle.
    const [anim, setAnim] = useState({ facing: 'down' as 'down' | 'up' | 'left', flip: false, moving: false });
    // Box editor (same as in the game): B toggles, drag = new box, right click = delete, Z = undo, X = export txt.
    // Luďa waits for a girl, Nicol for a boy; they stand in the bottom corner of the target area.
    const npc = CHARACTERS.find(c => c.id === (postava.gender === 'f' ? 'luda' : 'nicol')) ?? CHARACTERS[0];
    const npcW = Math.round(CHAR_H * npc.aspect);
    const t0 = targetBoxes[0];
    const npcSpot = t0 ? { x: t0.x + t0.w - npcW / 2, y: t0.y + t0.h } : null;
    const [vyzkouseno, setVyzkouseno] = useState(false);
    const [editing, setEditing] = useState(false);
    const [boxes, setBoxes] = useState<Box[]>(LOADED_BOXES);
    boxesRef.current = boxes;
    // Second, separate layer: the area (navod_target.txt) that reveals the "Kliknout" button. T switches the edited layer.
    const [targets, setTargets] = useState<Box[]>(targetBoxes);
    const [layer, setLayer] = useState<'borders' | 'target'>('borders');
    const active = layer === 'borders' ? boxes : targets;
    const setActive = layer === 'borders' ? setBoxes : setTargets;
    const [drag, setDrag] = useState<{ x0: number, y0: number, x1: number, y1: number } | null>(null);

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
            if (!canMove.current) { setAnim(a => (a.moving ? { ...a, moving: false } : a)); raf = requestAnimationFrame(tick); return; }
            // W A S D has priority over the arrow keys.
            const held = [...keys.current];
            const wasdHeld = held.filter(k => k.length === 1);
            for (const k of (wasdHeld.length ? wasdHeld : held)) { dx += MOVE_KEYS[k][0]; dy += MOVE_KEYS[k][1]; }
            // The on-screen joystick (touch devices) overrides the keys while it is held; its strength sets the speed.
            const st = stickRef.current;
            const stickOn = Math.hypot(st.x, st.y) > 0.15;
            if (stickOn) { dx = st.x; dy = st.y; }
            if (dx || dy)
            {
                const horizontal = stickOn ? Math.abs(dx) > Math.abs(dy) : dx !== 0;
                const facing = horizontal ? 'left' : dy < 0 ? 'up' : 'down';
                const flip = horizontal && dx < 0;
                setAnim(a => (a.facing === facing && a.flip === flip && a.moving ? a : { facing, flip, moving: true }));
                const len = Math.hypot(dx, dy);
                const speed = stickOn ? SPEED * Math.min(1, len) : SPEED;
                const p = posRef.current;
                // The feet point (like in the game) must not enter any bounding box; axes are tried separately so the player slides along walls.
                const blocked = (x: number, y: number) => boxesRef.current.some(bx => x >= bx.x && x <= bx.x + bx.w && y >= bx.y && y <= bx.y + bx.h);
                const nx = clampTo(p.x + (dx / len) * speed, cx0() + CHAR_W / 2, cx0() + viewSize.current.w - CHAR_W / 2);
                const ny = clampTo(p.y + (dy / len) * speed, cy0() + CHAR_H, cy0() + viewSize.current.h);
                const next = { x: blocked(nx, p.y) ? p.x : nx, y: p.y };
                next.y = blocked(next.x, ny) ? p.y : ny;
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

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const key = e.key.toLowerCase();
            if (key === 'b') { setEditing(v => !v); setDrag(null); }
            else if (editing && key === 't') { setLayer(l => (l === 'borders' ? 'target' : 'borders')); setDrag(null); }
            else if (editing && key === 'z') setActive(bs => bs.slice(0, -1));
            else if (editing && key === 'x')
            {
                const text = active.map(bx => `${bx.x},${bx.y},${bx.w},${bx.h}`).join('\n');
                const link = document.createElement('a');
                link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
                link.download = layer === 'borders' ? 'navod_borders.txt' : 'navod_target.txt';
                link.click();
                URL.revokeObjectURL(link.href);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [editing, active, layer]);

    const mapPoint = (e: React.MouseEvent) => {
        const el = viewRef.current!;
        const r = el.getBoundingClientRect();
        return { x: Math.round(e.clientX - r.left - el.clientLeft + cx0()), y: Math.round(e.clientY - r.top - el.clientTop + cy0()) };
    };
    const onDown = (e: React.MouseEvent) => {
        if (!editing) return;
        const pt = mapPoint(e);
        if (e.button === 2)
        {
            setActive(bs => { for (let i = bs.length - 1; i >= 0; i--) { const bx = bs[i]; if (pt.x >= bx.x && pt.x <= bx.x + bx.w && pt.y >= bx.y && pt.y <= bx.y + bx.h) return bs.filter((_, j) => j !== i); } return bs; });
            return;
        }
        setDrag({ x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y });
    };
    const onMove = (e: React.MouseEvent) => { if (editing && drag) { const pt = mapPoint(e); setDrag({ ...drag, x1: pt.x, y1: pt.y }); } };
    const onUp = () => {
        if (!editing || !drag) return;
        const bx = { x: Math.min(drag.x0, drag.x1), y: Math.min(drag.y0, drag.y1), w: Math.abs(drag.x1 - drag.x0), h: Math.abs(drag.y1 - drag.y0) };
        if (bx.w >= 4 && bx.h >= 4) setActive(bs => [...bs, bx]);
        setDrag(null);
    };

    const joyMove = (e: React.PointerEvent) => {
        const base = joyBase.current;
        if (!base || joyPointer.current !== e.pointerId) return;
        const r = base.getBoundingClientRect();
        const radius = r.width / 2;
        const dx = e.clientX - (r.left + radius);
        const dy = e.clientY - (r.top + radius);
        const len = Math.hypot(dx, dy);
        const k = len > 0 ? Math.min(len, radius) / radius : 0;
        const nx = len > 0 ? (dx / len) * k : 0;
        const ny = len > 0 ? (dy / len) * k : 0;
        stickRef.current = { x: nx, y: ny };
        if (joyKnob.current) joyKnob.current.style.transform = `translate(${nx * 28}px, ${ny * 28}px)`;
    };
    const joyDown = (e: React.PointerEvent) => {
        if (joyPointer.current !== null) return;
        joyPointer.current = e.pointerId;
        joyBase.current?.setPointerCapture(e.pointerId);
        joyBase.current?.classList.add('active');
        joyMove(e);
    };
    const joyUp = (e: React.PointerEvent) => {
        if (joyPointer.current !== e.pointerId) return;
        joyPointer.current = null;
        joyBase.current?.classList.remove('active');
        stickRef.current = { x: 0, y: 0 };
        if (joyKnob.current) joyKnob.current.style.transform = '';
    };

    const doHry = () => {
        try { localStorage.setItem(NAVOD_SEEN_KEY, '1'); } catch { /* storage blocked */ }
        const q = new URLSearchParams({ postava: postava.id });
        if (prezdivka) q.set('prezdivka', prezdivka);
        // Students (/zaci) go straight into the story mode; everybody else picks the game mode first.
        if (rememberedRole() === 'zaci')
        {
            // Exactly what "Příběhovka" + "Do hry" in the Gamemode window does.
            try
            {
                localStorage.setItem(GAMEMODE_KEY, 'pribehovka');
                localStorage.setItem('manipulodia-chalet-pending', '1');
            }
            catch { /* storage blocked */ }
            window.location.href = withBase(`/play?${q.toString()}`);
            return;
        }
        window.location.href = withBase(`/gamemode?${q.toString()}`);
    };

    // Static camera: a fixed cut-out of the un-scaled map around the start point; the player moves, not the map.
    const camX = cx0();
    const camY = cy0();

    // The feet are inside the target area. Without any target defined the button is always there, so the guide can't dead-end.
    const atTarget = targets.length === 0 || targets.some(bx => pos.x >= bx.x && pos.x <= bx.x + bx.w && pos.y >= bx.y && pos.y <= bx.y + bx.h);

    // Instruction stages: 1 = move + find the character, 2 = the button has appeared (stays once reached), 3 = clicked.
    // "Do hry" can be clicked 5 s after it appears; the remaining seconds are shown in brackets.
    const [hryWait, setHryWait] = useState(5);
    useEffect(() => {
        if (!vyzkouseno) return;
        const id = window.setInterval(() => setHryWait(w => (w > 1 ? w - 1 : (window.clearInterval(id), 0))), 1000);
        return () => window.clearInterval(id);
    }, [vyzkouseno]);
    const [dosahl, setDosahl] = useState(false);
    // Stage 0: a note about the fullscreen button; it goes away only with the "Dále" button.
    const [uvod, setUvod] = useState(true);
    canMove.current = !uvod;
    useEffect(() => { if (atTarget) setDosahl(true); }, [atTarget]);

    const row = anim.facing === 'down' ? 0 : anim.facing === 'up' ? 1 : 2;
    const col = anim.moving ? Math.floor(performance.now() / 125) % 4 : 0;

    // Points from the player's head toward the waiting character, so it's easy to find on the map.
    const arrowFrom = { x: pos.x, y: pos.y - CHAR_H * 0.6 };
    const arrowAngle = npcSpot ? Math.atan2(npcSpot.y - arrowFrom.y, npcSpot.x - arrowFrom.x) * 180 / Math.PI : 0;
    const ARROW_DIST = 60;

    return (
        <div id="app" className="ucitel-bg nv-bg">
            <div className="ucitel-panel nv-window">
                <div className="nv-split">
                    <div
                        className={`nv-map ${editing ? 'nv-map-edit' : ''}`}
                        ref={viewRef}
                        onMouseDown={onDown}
                        onMouseMove={onMove}
                        onMouseUp={onUp}
                        onMouseLeave={onUp}
                        onContextMenu={e => { if (editing) e.preventDefault(); }}
                    >
                        <div
                            className="nv-map-img"
                            style={{ width: MAP_W, height: MAP_H, backgroundImage: `url(${mainMapUrl})`, transform: `translate(${-camX}px, ${-camY}px)` }}
                        >
                            {npcSpot && (
                                <div
                                    className="nv-player"
                                    style={{
                                        left: npcSpot.x - Math.round(CHAR_H * npc.aspect) / 2, top: npcSpot.y - CHAR_H, width: Math.round(CHAR_H * npc.aspect), height: CHAR_H,
                                        backgroundImage: `url(${npc.sheetUrl})`, zIndex: npcSpot.y < pos.y ? 0 : 2
                                    }}
                                />
                            )}
                            <div
                                className="nv-player"
                                style={{
                                    left: pos.x - charW / 2, top: pos.y - CHAR_H, width: charW, height: CHAR_H,
                                    backgroundImage: `url(${postava.sheetUrl})`,
                                    backgroundPosition: `${(col / 3) * 100}% ${(row / 3) * 100}%`,
                                    zIndex: 1,
                                    transform: anim.flip ? 'scaleX(-1)' : undefined
                                }}
                            />
                            {npcSpot && !dosahl && (
                                <div
                                    className="nv-arrow"
                                    style={{
                                        left: arrowFrom.x + Math.cos(arrowAngle * Math.PI / 180) * ARROW_DIST,
                                        top: arrowFrom.y + Math.sin(arrowAngle * Math.PI / 180) * ARROW_DIST,
                                        transform: `translate(-50%, -50%) rotate(${arrowAngle}deg)`
                                    }}
                                />
                            )}
                            {editing && boxes.map((bx, i) => <div key={i} className={`nv-box ${layer === 'borders' ? '' : 'nv-box-dim'}`} style={{ left: bx.x, top: bx.y, width: bx.w, height: bx.h }} />)}
                            {editing && targets.map((bx, i) => <div key={`t${i}`} className={`nv-box nv-box-target ${layer === 'target' ? '' : 'nv-box-dim'}`} style={{ left: bx.x, top: bx.y, width: bx.w, height: bx.h }} />)}
                            {editing && drag && (
                                <div className="nv-box nv-box-drag" style={{ left: Math.min(drag.x0, drag.x1), top: Math.min(drag.y0, drag.y1), width: Math.abs(drag.x1 - drag.x0), height: Math.abs(drag.y1 - drag.y0) }} />
                            )}
                        </div>
                        <FullscreenButton />
                        {!vyzkouseno && !editing && dosahl && (
                            <button type="button" className="button nv-click-btn" onClick={() => setVyzkouseno(true)}>Kliknout</button>
                        )}
                        {editing && <div className="nv-edit-label">EDITOR ({layer === 'borders' ? 'kolize' : 'cíl'}) — tažením nový box, pravé tlačítko smaže, Z zpět, X export, T přepnout vrstvu, B konec</div>}
                    </div>

                    <div className="nv-side">
                        <div className="nv-head">
                            <h1 className="ucitel-title">Jak se hraje</h1>
                        </div>
                        <div className="nv-legend">
                            {uvod && !dosahl && !vyzkouseno && (
                                <>
                                    <p className="nv-hint">Pro lepší herní zážitek si zapni režim celé obrazovky pomocí fn + f11 nebo na mobilním zařízení pomocí tlačítka v pravém horním rohu v mapě.</p>
                                    <p className="nv-hint nv-task">Prosíme, během hry nepoužívejte v prohlížeči tlačítko zpět ani nerestartujte stránku!</p>
                                    <button type="button" className="button ucitel-start nv-try" onClick={() => setUvod(false)}>Dále</button>
                                </>
                            )}
                            {!uvod && !dosahl && !vyzkouseno && (
                                <>
                                    <p className="nv-hint">Postavou pohybuješ na počítači pomocí kláves W A S D nebo šipek.</p>
                                    <p className="nv-hint nv-task">Na mobilu pomocí joysticku.</p>
                                    <p className="nv-hint nv-task">Zajdi za postavou vpravo.</p>
                                </>
                            )}
                            {(dosahl || vyzkouseno) && <p className="nv-hint">Na tlačítka ve hře se klikne myší (na telefonu klepnutím).</p>}
                            {vyzkouseno && <p className="nv-hint">Do budov vstoupíš příchodem ke dveřím.</p>}
                        </div>

                        {/* Touch devices only (.touch-controls is hidden for a fine pointer) */}
                        <div className="touch-controls">
                            <div ref={joyBase} className="touch-joystick-base" onPointerDown={joyDown} onPointerMove={joyMove} onPointerUp={joyUp} onPointerCancel={joyUp}>
                                <div ref={joyKnob} className="touch-joystick-stick" />
                            </div>
                        </div>
                        {vyzkouseno && (
                            <button type="button" className={`button ucitel-start ${hryWait === 0 ? "nv-ready" : ""}`} disabled={hryWait > 0} onClick={doHry}>
                                Do hry{hryWait > 0 ? ` (${hryWait})` : ''}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default NavodPage;
