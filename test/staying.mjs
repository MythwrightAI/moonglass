// How long something said for a moment stays (moonglass-442), timed in the page itself, so that a slow machine between the
// page and the check adds nothing: a notice in the corner (`test/menus.mjs`), the line at a template's foot
// (`test/templates.mjs`).

/**
 * Watches for `selector` saying `text`, asked for before it is said: how many milliseconds after it was first there it began
 * to leave or said something else (`left`), and was out of the page (`gone`). Null for what had not come to be in 12 s.
 */
export function stayed(page, selector, text) {
  return page.evaluate(
    ({ selector, text }) =>
      new Promise((done) => {
        const begun = performance.now();
        const at = { left: null, gone: null };
        let first = null;
        const look = () => {
          const now = performance.now();
          const one = [...document.querySelectorAll(selector)].find((each) => each.textContent.trim() === text);
          if (one) first ??= now;
          if (first !== null) {
            if (!one || one.closest('[data-presence="leaving"]')) at.left ??= Math.round(now - first);
            if (!one) at.gone = Math.round(now - first);
          }
          if (at.gone !== null || now - begun > 12000) done(at);
          else requestAnimationFrame(look);
        };
        look();
      }),
    { selector, text },
  );
}
