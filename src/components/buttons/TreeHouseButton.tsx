import { useEffect, useState } from 'react';
import { EventBus } from '../../game/EventBus';
import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';

// Shown while the player stands in the tree house entry area; pressing it (or Enter) enters the tree house.
// Same look as the "Vstup do online světa" button (the .computer-button class also lets the Enter key find it).
export function TreeHouseButton ()
{
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const onTreeZone = (atTree: boolean) => setVisible(atTree);
        EventBus.on('tree-zone', onTreeZone);
        return () => { EventBus.off('tree-zone', onTreeZone); };
    }, []);

    if (!visible) return null;

    return (
        <div className="computer-button-frame computer-button-frame-low">
            <button className="computer-button tree-button" onClick={() => EventBus.emit('enter-tree-request')}>
                Jít do stromového domu
            </button>
        </div>
    );
}
