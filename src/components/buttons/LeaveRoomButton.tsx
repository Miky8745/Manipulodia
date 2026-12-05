import { useEffect, useState } from 'react';
import { EventBus } from '../../game/EventBus';
import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';

export function LeaveRoomButton ()
{
    const [inRoom, setInRoom] = useState(false);
    const [inOnlineWorld, setInOnlineWorld] = useState(false);

    useEffect(() => {
        const onRoomState = (value: boolean) => setInRoom(value);
        const onOnlineWorldState = (value: boolean) => setInOnlineWorld(value);
        EventBus.on('room-state', onRoomState);
        EventBus.on('online-world-state', onOnlineWorldState);
        return () => {
            EventBus.off('room-state', onRoomState);
            EventBus.off('online-world-state', onOnlineWorldState);
        };
    }, []);

    const visible = inRoom && !inOnlineWorld;

    if (!visible) return null;

    return (
        <button className="leave-room-button" onClick={() => EventBus.emit('leave-room-request')}>
            Opustit dům
        </button>
    );
}
