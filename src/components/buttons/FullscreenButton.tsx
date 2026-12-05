import { useEffect, useState } from 'react';

export function FullscreenButton ()
{
    const [isFullscreen, setIsFullscreen] = useState(() => Boolean(document.fullscreenElement));

    useEffect(() => {
        const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
        document.addEventListener('fullscreenchange', onChange);
        return () => document.removeEventListener('fullscreenchange', onChange);
    }, []);

    // Some browsers (older iOS Safari) have no Fullscreen API at all.
    if (!document.documentElement.requestFullscreen) return null;

    const toggle = () => {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else document.documentElement.requestFullscreen().catch(() => {});
    };

    return (
        <button
            className="fullscreen-button"
            onClick={toggle}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
        >
            <span className={`fullscreen-icon ${isFullscreen ? 'fullscreen-icon-exit' : 'fullscreen-icon-enter'}`} />
        </button>
    );
}
