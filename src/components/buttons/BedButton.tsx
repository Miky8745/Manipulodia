import { useEffect, useState } from 'react';
import { EventBus } from '../../game/EventBus';

// The visible "Otevřít Snapchat" button is drawn inside the Phaser scene (so the avatar can stand in front of it).
// This invisible DOM twin only exists so the Enter key (PlayPage's hud-enter) can find and press it.
export function BedButton ()
{
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const onBedZone = (atBed: boolean) => setVisible(atBed);
        EventBus.on('bed-zone', onBedZone);
        return () => { EventBus.off('bed-zone', onBedZone); };
    }, []);

    if (!visible) return null;

    return (
        <button className="bed-button" style={{ display: 'none' }} onClick={() => EventBus.emit('open-snapchat-request')} />
    );
}
