// A surface whose code is loaded only when its view is first shown (a three.js scene, a heavy renderer): the dock
// mounts it at once, hidden tabs included, and it begins loading the first time it is shown or given a size while
// not hidden; then it forwards its size and showing to the real surface. Taken down before it loaded, the real one
// is never made.

import type { Surface } from './app.ts';

export function lazySurface(load: () => Promise<(into: HTMLElement) => Surface>, waiting?: (into: HTMLElement) => void): (into: HTMLElement) => Surface {
  return (into) => {
    let real: Surface | null = null;
    let gone = false;
    let begun = false;
    let size: [number, number, number] | null = null;
    /** Whether it is shown, once the host has said; `null` before. */
    let shown: boolean | null = null;
    waiting?.(into);
    const begin = () => {
      if (begun || gone) return;
      begun = true;
      void load().then((mount) => {
        if (gone) return;
        into.replaceChildren();
        real = mount(into);
        if (size) real.resize(...size);
        real.shown(shown ?? true);
      });
    };
    return {
      resize(width, height, ratio) {
        size = [width, height, ratio];
        if (shown !== false) begin();
        real?.resize(width, height, ratio);
      },
      shown(now) {
        shown = now;
        if (now) begin();
        real?.shown(now);
      },
      dispose() {
        gone = true;
        real?.dispose();
      },
    };
  };
}
