import { useEffect, useState } from 'react';
import { EventBus } from './game/EventBus';
import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';

// Appears when the avatar stands next to the bed: opens the Snapchat mini task (/snapchat).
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
        <div className="computer-button-frame bed-button-frame">
            <button className="computer-button bed-button" onClick={() => EventBus.emit('open-snapchat-request')}>
                Otevřít Snapchat
            </button>
        </div>
    );
}
