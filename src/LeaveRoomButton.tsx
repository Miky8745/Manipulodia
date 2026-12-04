import { useEffect, useState } from 'react';
import { EventBus } from './game/EventBus';
import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';

export function LeaveRoomButton ()
{
    const [inRoom, setInRoom] = useState(false);
    const [inOnlineWorld, setInOnlineWorld] = useState(false);
    const [inStory, setInStory] = useState(false);

    useEffect(() => {
        const onRoomState = (value: boolean) => setInRoom(value);
        const onOnlineWorldState = (value: boolean) => setInOnlineWorld(value);
        const onStoryState = (value: boolean) => setInStory(value);
        EventBus.on('room-state', onRoomState);
        EventBus.on('online-world-state', onOnlineWorldState);
        EventBus.on('story-state', onStoryState);
        return () => {
            EventBus.off('room-state', onRoomState);
            EventBus.off('online-world-state', onOnlineWorldState);
            EventBus.off('story-state', onStoryState);
        };
    }, []);

    const visible = inStory || (inRoom && !inOnlineWorld);

    if (!visible) return null;

    return (
        <button className="leave-room-button" onClick={() => EventBus.emit(inStory ? 'leave-story-request' : 'leave-room-request')}>
            Odejít
        </button>
    );
}
