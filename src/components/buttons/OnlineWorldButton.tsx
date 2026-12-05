import { useEffect, useState } from 'react';
import { EventBus } from '../../game/EventBus';
import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';

export function OnlineWorldButton ()
{
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const onOnlineWorldState = (inOnlineWorld: boolean) => setVisible(inOnlineWorld);
        EventBus.on('online-world-state', onOnlineWorldState);
        return () => { EventBus.off('online-world-state', onOnlineWorldState); };
    }, []);

    if (!visible) return null;

    return (
        <button className="online-world-leave-button" onClick={() => EventBus.emit('leave-online-world-request')}>
            Vypnout PC
        </button>
    );
}
