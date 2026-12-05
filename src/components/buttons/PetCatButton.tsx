import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { EventBus } from '../../game/EventBus';
import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';

interface CatZoneState
{
    visible: boolean;
    // Anchor point (top centre of the player) in game/stage pixels.
    x: number;
    y: number;
}

// Same HUD look as the "online world" button, small and following the player.
export function PetCatButton ()
{
    const [visible, setVisible] = useState(false);
    const anchorRef = useRef<HTMLDivElement | null>(null);
    const lastPos = useRef({ x: 0, y: 0 });

    const place = () => {
        const el = anchorRef.current;
        if (el)
        {
            el.style.left = `${lastPos.current.x}px`;
            el.style.top = `${lastPos.current.y}px`;
        }
    };

    useEffect(() => {
        const onCatZone = (state: CatZoneState) => {
            lastPos.current = { x: state.x, y: state.y };
            place();
            setVisible(state.visible);
        };
        EventBus.on('cat-zone', onCatZone);
        return () => { EventBus.off('cat-zone', onCatZone); };
    }, []);

    // Position right away when the element first mounts.
    useLayoutEffect(() => { if (visible) place(); }, [visible]);

    if (!visible) return null;

    return (
        <div className="cat-button-anchor" ref={anchorRef}>
            <div className="cat-button-frame">
                <button className="cat-button" onClick={() => EventBus.emit('cat-pet-request')}>
                    Pohladit
                </button>
            </div>
        </div>
    );
}
