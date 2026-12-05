import { useLayoutEffect } from 'react';

/**
 * Keeps `--stage-scale` on the document root equal to the largest factor
 * that fits a `stageWidth` x `stageHeight` box into the current viewport,
 * capped at 1 so desktop screens larger than the stage still render it at
 * its native size. `.game-stage` reads the variable via `transform: scale()`.
 */
export function useStageFit (stageWidth: number, stageHeight: number)
{
    useLayoutEffect(() => {
        const root = document.documentElement;

        const update = () => {
            const viewport = window.visualViewport;
            const vw = viewport?.width ?? window.innerWidth;
            const vh = viewport?.height ?? window.innerHeight;
            const scale = Math.min(vw / stageWidth, vh / stageHeight, 1);
            root.style.setProperty('--stage-scale', scale.toString());
        };

        update();
        window.addEventListener('resize', update);
        window.addEventListener('orientationchange', update);
        window.visualViewport?.addEventListener('resize', update);

        return () => {
            window.removeEventListener('resize', update);
            window.removeEventListener('orientationchange', update);
            window.visualViewport?.removeEventListener('resize', update);
            root.style.removeProperty('--stage-scale');
        };
    }, [stageWidth, stageHeight]);
}
