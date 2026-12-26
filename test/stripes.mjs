// Read the browser's actual row colours in each look, composited on both possible grounds.
import { THEMES } from '../src/core/tiers.ts';

export async function checkStripes(page, selector, said) {
  const results = await page.evaluate(({ themes, selector }) => {
    const root = document.documentElement;
    const theme = root.dataset.theme;
    const motion = root.dataset.motion;
    root.dataset.motion = 'calm';
    const light = root.dataset.light;
    const rows = document.querySelectorAll(selector);
    const plain = rows[2], stripe = rows[3];
    const context = document.createElement('canvas').getContext('2d');
    function pixel(...layers) {
      context.clearRect(0, 0, 1, 1);
      for (const layer of layers) {
        context.fillStyle = layer;
        context.fillRect(0, 0, 1, 1);
      }
      return [...context.getImageData(0, 0, 1, 1).data];
    }
    function luminance(rgb) {
      return [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
        const v = rgb[i] / 255;
        return sum + weight * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      }, 0);
    }
    const out = [];
    for (const name of themes) for (const day of [false, true]) {
      root.dataset.theme = name;
      if (day) root.dataset.light = 'true';
      else delete root.dataset.light;
      const style = getComputedStyle(stripe);
      const ink = luminance(pixel(style.color));
      let difference = Infinity, contrast = Infinity;
      for (const ground of ['--mg-bg', '--mg-panel-solid']) {
        const base = style.getPropertyValue(ground);
        const a = pixel(base, getComputedStyle(plain).backgroundColor);
        const b = pixel(base, style.backgroundColor);
        difference = Math.min(difference, ...b.slice(0, 3).map((v, i) => Math.abs(v - a[i])));
        for (const row of [a, b]) {
          const value = luminance(row);
          contrast = Math.min(contrast, (Math.max(ink, value) + 0.05) / (Math.min(ink, value) + 0.05));
        }
      }
      out.push({ name, day, difference, contrast });
    }
    root.dataset.theme = theme;
    if (light === undefined) delete root.dataset.light;
    else root.dataset.light = light;
    const tokens = window.moonglassDemo.app.tokens;
    const before = tokens.get('table-stripe');
    tokens.apply({ 'table-stripe': 0 });
    const off = pixel(getComputedStyle(stripe).backgroundColor)[3] === 0;
    tokens.apply({ 'table-stripe': 0.1 });
    const stronger = pixel(getComputedStyle(stripe).backgroundColor)[3] >= 25;
    tokens.apply({ 'table-stripe': before });
    if (motion === undefined) delete root.dataset.motion;
    else root.dataset.motion = motion;
    return { out, off, stronger };
  }, { themes: THEMES, selector });
  for (const { name, day, difference, contrast } of results.out) {
    said(difference >= 4 && contrast >= 4.5, `${name} ${day ? 'light' : 'dark'} rows differ by at least ${difference} per channel, text contrast ${contrast.toFixed(2)} to 1`);
  }
  said(results.off && results.stronger, 'table-stripe turns stripes off and adjusts their strength');
}
