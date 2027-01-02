// Shift+Tab and then Tab, pressed more times than a window has stops, asking after each where the keyboard is
// (moonglass-461).

/**
 * `out` says each press that left `within`, and `seen` what was reached, by tag and first class. The presses begin where
 * the keyboard is, so a window just opened is left by Shift+Tab from itself first.
 */
export async function tabRound(page, within, presses = 24) {
  const out = [];
  const seen = new Set();
  for (const key of ['Shift+Tab', 'Tab']) {
    for (let i = 1; i <= presses; i++) {
      await page.keyboard.press(key);
      const at = await page.evaluate((within) => {
        const one = document.activeElement;
        return { inside: Boolean(document.querySelector(within)?.contains(one)), what: `${one.tagName.toLowerCase()}.${one.classList[0] ?? ''}` };
      }, within);
      if (at.inside) seen.add(at.what);
      else out.push(`${key} ${i}: ${at.what}`);
    }
  }
  return { out, seen: [...seen], left: out.length ? `${out.length} presses left it, first ${out[0]}` : 'none left it' };
}
