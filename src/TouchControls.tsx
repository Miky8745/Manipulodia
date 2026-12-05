import { useRef } from 'react';
import { EventBus } from './game/EventBus';

const DEADZONE = 0.15;

/**
 * On-screen movement joystick + interact button for touch devices, shown
 * only when the pointer is coarse (CSS `@media (pointer: coarse)`). Emits
 * the same events PlayDemo's keyboard handling feeds into, so it works as
 * a drop-in alternative to WASD / Enter rather than a parallel input path.
 */
export function TouchControls ()
{
    const baseRef = useRef<HTMLDivElement | null>(null);
    const stickRef = useRef<HTMLDivElement | null>(null);
    const pointerId = useRef<number | null>(null);
    const center = useRef({ x: 0, y: 0 });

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

        setStick(nx, ny);
        const magnitude = Math.sqrt(nx * nx + ny * ny);
        EventBus.emit('touch-move', magnitude < DEADZONE ? { x: 0, y: 0 } : { x: nx, y: ny });
    };

    const release = (event: React.PointerEvent<HTMLDivElement>) => {
        if (pointerId.current !== event.pointerId) return;
        pointerId.current = null;
        baseRef.current?.classList.remove('active');
        setStick(0, 0);
        EventBus.emit('touch-move', { x: 0, y: 0 });
    };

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
                onPointerDown={() => EventBus.emit('hud-enter')}
            >
                OK
            </button>
        </div>
    );
}
