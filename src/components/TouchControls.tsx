import { useEffect, useRef, useState } from 'react';
import { EventBus } from '../game/EventBus';
import { narratorLocked } from '../lib/narratorLock';

const DEADZONE = 0.15;

/**
 * On-screen movement joystick + interact button for touch devices, shown
 * only when the pointer is coarse (CSS `@media (pointer: coarse)`). Emits
 * the same events PlayDemo's keyboard handling feeds into, so it works as
 * a drop-in alternative to WASD / Enter rather than a parallel input path.
 * Hidden on the online-world (PC) screen and while a story dialog is open:
 * there's nothing to walk around in either case.
 */
export function TouchControls ()
{
    const baseRef = useRef<HTMLDivElement | null>(null);
    const stickRef = useRef<HTMLDivElement | null>(null);
    const pointerId = useRef<number | null>(null);
    const center = useRef({ x: 0, y: 0 });
    const [inOnlineWorld, setInOnlineWorld] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);

    useEffect(() => {
        const onOnlineWorldState = (value: boolean) => setInOnlineWorld(value);
        const onDialogState = (state: { open: boolean }) => setDialogOpen(state.open);
        EventBus.on('online-world-state', onOnlineWorldState);
        EventBus.on('story-dialog-state', onDialogState);
        return () => {
            EventBus.off('online-world-state', onOnlineWorldState);
            EventBus.off('story-dialog-state', onDialogState);
        };
    }, []);

    const setStick = (dx: number, dy: number) => {
        const stick = stickRef.current;
        if (stick) stick.style.transform = `translate(${dx * 28}px, ${dy * 28}px)`;
    };

    const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
        const base = baseRef.current;
        if (!base || pointerId.current !== null) return;

        pointerId.current = event.pointerId;
        base.setPointerCapture(event.pointerId);
        base.classList.add('active');

        const rect = base.getBoundingClientRect();
        center.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        onPointerMove(event);
    };

    const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
        if (pointerId.current !== event.pointerId) return;

        const dx = event.clientX - center.current.x;
        const dy = event.clientY - center.current.y;
        const radius = (baseRef.current?.getBoundingClientRect().width ?? 128) / 2;
        const length = Math.sqrt(dx * dx + dy * dy);
        const clamped = Math.min(length, radius);
        const nx = length > 0 ? (dx / length) * (clamped / radius) : 0;
        const ny = length > 0 ? (dy / length) * (clamped / radius) : 0;

        // nx/ny are real on-screen directions, but the stick (and the whole
        // game world) sits inside #app, which is itself rotated 90deg CW on
        // a coarse-pointer portrait phone (see the play-app media query in
        // style.css). A CSS `translate` on the stick is applied in its own
        // local, pre-rotation space, so it gets rotated again by that
        // ancestor — meaning on-screen nx/ny has to be un-rotated (the
        // inverse of the CSS's 90deg CW) before use, both for the visual
        // translate and for the movement vector sent to the game, or the
        // stick/character end up moving perpendicular to the thumb.
        const rotated = window.matchMedia('(pointer: coarse) and (orientation: portrait)').matches;
        const [lx, ly] = rotated ? [ny, -nx] : [nx, ny];

        setStick(lx, ly);
        const magnitude = Math.sqrt(nx * nx + ny * ny);
        if (magnitude < DEADZONE) {
            EventBus.emit('touch-move', { x: 0, y: 0 });
            return;
        }
        EventBus.emit('touch-move', { x: lx, y: ly });
    };

    const release = (event: React.PointerEvent<HTMLDivElement>) => {
        if (pointerId.current !== event.pointerId) return;
        pointerId.current = null;
        baseRef.current?.classList.remove('active');
        setStick(0, 0);
        EventBus.emit('touch-move', { x: 0, y: 0 });
    };

    const hidden = inOnlineWorld || dialogOpen;

    // Unmounting mid-drag (a dialog popping open, say) would skip the pointer-up
    // handler above and leave the player stuck walking in whatever direction the
    // stick was last pointed.
    useEffect(() => {
        if (hidden && pointerId.current !== null) {
            pointerId.current = null;
            EventBus.emit('touch-move', { x: 0, y: 0 });
        }
    }, [hidden]);

    if (hidden) return null;

    return (
        <div className="touch-controls">
            <div
                ref={baseRef}
                className="touch-joystick-base"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={release}
                onPointerCancel={release}
            >
                <div ref={stickRef} className="touch-joystick-stick" />
            </div>
            <button
                className="touch-interact-button"
                onPointerDown={() => { if (!narratorLocked()) EventBus.emit('hud-enter'); }}
            >
                OK
            </button>
        </div>
    );
}
