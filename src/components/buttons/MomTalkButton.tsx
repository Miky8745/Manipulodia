import { useEffect, useState } from 'react';
import { EventBus } from '../../game/EventBus';
import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';

// Shown in the tree house while the player stands near Eliška's mum; pressing it (or Enter) starts the conversation.
// Same look as the other entry buttons (the .computer-button class also lets the Enter key find it).
export function MomTalkButton ()
{
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const onZone = (inZone: boolean) => setVisible(inZone);
        EventBus.on('tree-talk-zone', onZone);
        return () => { EventBus.off('tree-talk-zone', onZone); };
    }, []);

    if (!visible) return null;

    return (
        <div className="computer-button-frame">
            <button className="computer-button mom-talk-button" onClick={() => EventBus.emit('tree-talk-request')}>
                Konverzovat s mamkou Elišky
            </button>
        </div>
    );
}
