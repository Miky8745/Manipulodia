import { useEffect, useState } from 'react';
import { EventBus } from './game/EventBus';
import './InstagramPage.css';

// Camera-glyph icon shown in the online world; opens the /instagram side page.
export function InstagramButton ()
{
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const onState = (inOnlineWorld: boolean) => setVisible(inOnlineWorld);
        EventBus.on('online-world-state', onState);
        return () => { EventBus.off('online-world-state', onState); };
    }, []);

    if (!visible) return null;

    return (
        <a className="ig-open-button" href="/instagram" aria-label="Instagram">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" />
            </svg>
        </a>
    );
}
