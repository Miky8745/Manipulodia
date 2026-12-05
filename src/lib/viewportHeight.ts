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
        // visualViewport.height alone is measured from the visual viewport's own top, which drifts
        // down by visualViewport.offsetTop whenever the browser collapses its address bar (e.g. right
        // before the keyboard opens). Document-flow elements like <body> are still anchored to the
        // layout viewport's top, so sizing them to height alone left a gap - exactly offsetTop tall -
        // between the app content and the keyboard, showing body's dark background through it.
        const viewport = window.visualViewport;
        const height = viewport ? viewport.height + viewport.offsetTop : window.innerHeight;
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
