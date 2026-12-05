import { useEffect } from 'react';

// Phone-app screens (Instagram, SMS, WhatsApp, ...) size themselves exactly to
// the visible viewport and scroll internally. But html/body are still the
// native scrollable document underneath them: on mobile, dragging anywhere
// without an overflow:auto ancestor under your finger rubber-bands the whole
// page instead, revealing body's background below the fixed message bar.
// Locking html/body while such a screen is mounted removes that native
// scroll/bounce entirely, so only the app's own scroll containers can move.
export function useLockScroll ()
{
    useEffect(() => {
        document.documentElement.classList.add('scroll-locked');
        return () => document.documentElement.classList.remove('scroll-locked');
    }, []);
}
