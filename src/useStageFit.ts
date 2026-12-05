import { useLayoutEffect } from 'react';

/**
 * Keeps `--stage-scale` on the document root equal to the largest factor
 * that fits a `stageWidth` x `stageHeight` box into the current viewport,
 * capped at 1 so desktop screens larger than the stage still render it at
 * its native size. `.game-stage` reads the variable via `transform: scale()`.
 *
 * On a coarse-pointer portrait phone, `.play-app` is itself rotated 90deg
 * by CSS to fill more of the screen (see the `@media (pointer: coarse) and
 * (orientation: portrait)` rule in style.css) — its on-screen box has vh as
 * its width and vw as its height, so the fit calculation below swaps them
 * to match, same as the CSS media query it mirrors.
 */
export function useStageFit (stageWidth: number, stageHeight: number)
{
    useLayoutEffect(() => {
        const root = document.documentElement;
        const rotatedQuery = window.matchMedia('(pointer: coarse) and (orientation: portrait)');

        const update = () => {
            const viewport = window.visualViewport;
            let vw = viewport?.width ?? window.innerWidth;
            let vh = viewport?.height ?? window.innerHeight;
            if (rotatedQuery.matches) [vw, vh] = [vh, vw];
            const scale = Math.min(vw / stageWidth, vh / stageHeight, 1);
            root.style.setProperty('--stage-scale', scale.toString());
        };

        update();
        window.addEventListener('resize', update);
        window.addEventListener('orientationchange', update);
        window.visualViewport?.addEventListener('resize', update);
        rotatedQuery.addEventListener('change', update);

        return () => {
            window.removeEventListener('resize', update);
            window.removeEventListener('orientationchange', update);
            window.visualViewport?.removeEventListener('resize', update);
            rotatedQuery.removeEventListener('change', update);
            root.style.removeProperty('--stage-scale');
        };
    }, [stageWidth, stageHeight]);
}
