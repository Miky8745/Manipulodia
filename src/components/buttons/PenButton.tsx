import { useEffect, useState } from 'react';
import { EventBus } from '../../game/EventBus';
import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';

// Shown while the player stands in the pen entry area; pressing it (or Enter) enters the pen.
// Same look as the tree house button (the .computer-button class also lets the Enter key find it).
export function PenButton ()
{
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const onPenZone = (atPen: boolean) => setVisible(atPen);
        EventBus.on('pen-zone', onPenZone);
        return () => { EventBus.off('pen-zone', onPenZone); };
    }, []);

    if (!visible) return null;

    return (
        <div className="computer-button-frame computer-button-frame-low">
            <button className="computer-button pen-button" onClick={() => EventBus.emit('enter-pen-request')}>
                Vstoupit do ohrady
            </button>
        </div>
    );
}
