import { useEffect, useState } from 'react';
import { EventBus } from '../../game/EventBus';

// There's no player sprite to move while inside the online-world (PC) screen,
// so the button hides there (same gating LeaveRoomButton uses).
export function UnstuckButton ()
{
    const [inOnlineWorld, setInOnlineWorld] = useState(false);

    useEffect(() => {
        const onOnlineWorldState = (value: boolean) => setInOnlineWorld(value);
        EventBus.on('online-world-state', onOnlineWorldState);
        return () => { EventBus.off('online-world-state', onOnlineWorldState); };
    }, []);

    if (inOnlineWorld) return null;

    return (
        <button
            className="unstuck-button"
            onClick={() => EventBus.emit('unstuck-request')}
            aria-label="Teleportovat se na výchozí místo"
            title="Zasekl ses? Teleportuj se na výchozí místo"
        >
            <span className="unstuck-icon" />
        </button>
    );
}
