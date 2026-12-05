// Phone-app screens (Instagram, SMS, WhatsApp, Snapchat, ...) size themselves to
// "the whole screen" with 100vh. On mobile that's the layout viewport, which does
// NOT shrink when the on-screen keyboard opens - so a fixed-height chat column
// keeps its full height, the browser scrolls the page to keep the focused input
// visible, and everything above it (the message thread) gets pushed off-screen.
//
// window.visualViewport.height does shrink when the keyboard opens, even on iOS
// Safari. Mirroring it into a CSS variable lets the layout actually shrink to fit,
// so the thread resizes instead of scrolling away.
const VAR_NAME = '--app-100vh';

export function startViewportHeightTracking ()
{
    const root = document.documentElement;
    const set = () =>
    {
        const height = window.visualViewport?.height ?? window.innerHeight;
        root.style.setProperty(VAR_NAME, `${height}px`);
    };

    set();
    if (window.visualViewport)
    {
        window.visualViewport.addEventListener('resize', set);
        window.visualViewport.addEventListener('scroll', set);
    }
    else
    {
        window.addEventListener('resize', set);
    }
}
