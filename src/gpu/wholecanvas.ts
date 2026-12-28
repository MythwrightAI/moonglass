// Where Chromium draws WebGL2 without a graphics card, it leaves undrawn what lies under anything opaque, mirrored top to
// bottom: a strip at the head for a bar at the foot (moonglass-396, 398), a patch for a box that scrolls (moonglass-390)
// or a GPU picture (moonglass-268). A canvas that is not quite upright has nothing left out. This lean moves no pixel: a
// millionth of the width, under a hundredth of a pixel on any screen.

/**
 * Keeps a canvas in the page whole where WebGL2 draws it, under whatever solid thing lies over the page: it sets the
 * canvas's `transform`, over any it had, or takes it away where another rung draws it. A transformed canvas is painted
 * over neighbours that have no position of their own.
 */
export function keepWhole(canvas: HTMLCanvasElement, byWebGl2: boolean): void {
  canvas.style.transform = byWebGl2 ? 'matrix(1, 0.000001, 0, 1, 0, 0)' : '';
}
