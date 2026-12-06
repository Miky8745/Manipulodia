import type { Game } from 'phaser';

/* On a coarse-pointer portrait phone, style.css rotates the whole #app.play-app
 * tree 90deg (the "force landscape" trick, see the matching comment there) so the
 * stage renders bigger. Phaser's own pointer mapping (ScaleManager.transformX/Y)
 * scales pageX/pageY independently per axis against the canvas's on-screen
 * bounding box - a model that has no way to represent a 90deg rotation, where the
 * screen's X axis actually corresponds to the stage's local Y axis and vice versa.
 * Left alone, every tap on the canvas lands on the wrong spot (e.g. tapping an app
 * tile in the online world opens a different tile, usually the one below it).
 *
 * This patches touch/mouse events *before* Phaser's own canvas listeners see them
 * (a capturing listener on window always runs before a bubbling one on a
 * descendant), rewriting pageX/pageY to whatever value makes Phaser's per-axis
 * formula reconstruct the correct canvas-local point, using Phaser's own
 * (otherwise "wrong", but self-consistent) canvasBounds/displayScale - so the fix
 * stays correct even while those are momentarily stale during a resize.
 */
export function installRotatedTouchFix (game: Game)
{
    const rotatedQuery = window.matchMedia('(pointer: coarse) and (orientation: portrait)');

    const fixPoint = (pageX: number, pageY: number) => {
        const scale = game.scale;
        const bounds = scale.canvasBounds;
        // Pure 90deg rotation: the on-screen box's width/height are the stage's
        // height/width swapped, so either ratio gives the same net scale factor.
        const s = bounds.height / scale.baseSize.width;

        // Inverse of the CSS rotate(90deg): canvas-local (0,0) renders at the
        // bounding box's top-right corner; local x grows downward on screen,
        // local y grows leftward on screen.
        const localX = (pageY - bounds.top) / s;
        const localY = (bounds.left + bounds.width - pageX) / s;

        // Feed back through Phaser's own formula so it reconstructs exactly
        // (localX, localY) once it applies its (axis-swapped) bounds/scale.
        return {
            pageX: bounds.left + localX / scale.displayScale.x,
            pageY: bounds.top + localY / scale.displayScale.y
        };
    };

    const patchPoint = (point: Touch | MouseEvent) => {
        const { pageX, pageY } = fixPoint(point.pageX, point.pageY);
        try
        {
            Object.defineProperty(point, 'pageX', { value: pageX, configurable: true });
            Object.defineProperty(point, 'pageY', { value: pageY, configurable: true });
            Object.defineProperty(point, 'clientX', { value: pageX - window.pageXOffset, configurable: true });
            Object.defineProperty(point, 'clientY', { value: pageY - window.pageYOffset, configurable: true });
        }
        catch { /* a browser that keeps these non-configurable just keeps the old (wrong) behaviour */ }
    };

    const onTouch = (event: TouchEvent) => {
        if (!rotatedQuery.matches) return;
        for (const touch of Array.from(event.touches)) patchPoint(touch);
        for (const touch of Array.from(event.changedTouches)) patchPoint(touch);
    };

    const onMouse = (event: MouseEvent) => {
        if (!rotatedQuery.matches) return;
        patchPoint(event);
    };

    // capture: true makes these run before Phaser's bubble-phase listeners on the canvas itself.
    const options: AddEventListenerOptions = { capture: true };
    window.addEventListener('touchstart', onTouch, options);
    window.addEventListener('touchmove', onTouch, options);
    window.addEventListener('touchend', onTouch, options);
    window.addEventListener('touchcancel', onTouch, options);
    window.addEventListener('mousedown', onMouse, options);
    window.addEventListener('mousemove', onMouse, options);
    window.addEventListener('mouseup', onMouse, options);

    return () => {
        window.removeEventListener('touchstart', onTouch, options);
        window.removeEventListener('touchmove', onTouch, options);
        window.removeEventListener('touchend', onTouch, options);
        window.removeEventListener('touchcancel', onTouch, options);
        window.removeEventListener('mousedown', onMouse, options);
        window.removeEventListener('mousemove', onMouse, options);
        window.removeEventListener('mouseup', onMouse, options);
    };
}
