import { useEffect, useState } from 'react';
import { EventBus } from './game/EventBus';
import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';

export function LeaveRoomButton ()
{
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const onRoomState = (inRoom: boolean) => setVisible(inRoom);
        EventBus.on('room-state', onRoomState);
        return () => { EventBus.off('room-state', onRoomState); };
    }, []);

    if (!visible) return null;

    return (
        <button className="leave-room-button" onClick={() => EventBus.emit('leave-room-request')}>
            Odejít
        </button>
    );
}
