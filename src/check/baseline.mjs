// Shots held to their baselines (decisions 0024, 0026): every shot a check takes is compared with the one committed for it
// in `docs/shots/baseline/`, as a person sees them (`compareImages`: anti-aliasing forgiven, a real change counted),
// and the check fails on a real change, writing the new shot and a picture of the differences beside each other under
// `test/out/`. What moves by itself is hidden for the shot, the page's still ground compared in its place: a backdrop's
// layers (the scene and the inspector's display), every other canvas (a viewport, a meter) unless the check keeps
// them, and whatever the check names. `--accept` writes the new shots as the baselines,
// after a person has looked at them; `--shots` still writes the plain shots into `docs/shots/` for people.
//
//   const pictures = baselines('templates', said);
//   await pictures.look(page, 'template-video-editor', { mask: ['.vp-tc'] });

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compareImages } from './imagediff.mjs';
import { readPng, writePng } from './png.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const BASELINES = join(root, 'docs/shots/baseline');
export const SHOTS = join(root, 'docs/shots');
export const OUT = join(root, 'test/out');

/** How many pixels may differ, beyond anti-aliasing, before a shot has changed: a ten-thousandth of it, at least 24. */
export function allowedOf(width, height) {
  return Math.max(24, Math.round(width * height * 0.0001));
}

/**
 * A check's pictures. `said(ok, sentence)` is the check's reporter. With `--accept` in the arguments a shot becomes its
 * baseline; with `--shots` the plain shot is written to `docs/shots/` as well.
 */
export function baselines(check, said, args = process.argv.slice(2)) {
  const accepting = args.includes('--accept');
  const shooting = args.includes('--shots') || accepting;
  return {
    accepting,
    shooting,
    /**
     * Takes the shot `name` of `page` (or of `clip`), and holds it to its baseline. `mask`: selectors hidden for the
     * shot besides every canvas (`canvases: false` keeps the canvases, for a picture that is the same each time).
     * `plain`: whether to write the plain shot for people (with `--shots`; true unless said). Whether it matched.
     */
    async look(page, name, { clip, mask = [], canvases = true, plain = true } = {}) {
      // What moves by itself is hidden for the shot (a stylesheet's !important, over a layer's own inline visibility,
      // which it sets as it draws): what lies behind it, the page's own still ground, is compared in its place. Hiding,
      // not painting over, so nothing drawn above it (a dialog over a viewport) is lost.
      const hide = ['canvas.mg-backdrop-layer', 'canvas.mg-backdrop-hud', ...(canvases ? ['canvas'] : []), ...mask].join(', ');
      const hiding = (on) =>
        page.evaluate(
          ([on, hide]) => {
            document.getElementById('mg-shot-hide')?.remove();
            if (on) document.head.append(Object.assign(document.createElement('style'), { id: 'mg-shot-hide', textContent: `${hide} { visibility: hidden !important; }` }));
          },
          [on, hide],
        );
      // At rest: the fonts in, two frames drawn, no caret, transitions and animations at their end, and nothing still
      // scrolling (a row of tabs scrolls smoothly to the one chosen, which a loaded machine draws late: three copies at
      // once caught one part of the way, a tab strip 8 px off, 2026-12-13).
      await page.evaluate(() => document.fonts?.ready.then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))));
      await page.evaluate(async () => {
        const scrolled = () => [...document.querySelectorAll('*')].filter((one) => one.scrollLeft || one.scrollTop).map((one) => `${one.scrollLeft},${one.scrollTop}`).join(' ');
        const frame = () => new Promise((done) => requestAnimationFrame(done));
        let was = scrolled();
        for (let still = 0, frames = 0; still < 3 && frames < 120; frames += 1) {
          await frame();
          const now = scrolled();
          still = now === was ? still + 1 : 0;
          was = now;
        }
      });
      // And nothing still coming or going: a palette leaving, its scrim fading, a tab's mark gliding. Finished at once by the
      // shot, they were drawn as layers of their own, and the words under them in grey with no colour at their edges: the
      // shot inbox-side differed by 3093 px so, twice on a loaded machine, 2026-12-16. Those that never end are not waited for.
      await page.evaluate(async () => {
        const moving = () => document.getAnimations().filter((one) => one.playState === 'running' && Number.isFinite(Number(one.effect?.getComputedTiming().endTime)));
        for (let frames = 0; moving().length && frames < 120; frames += 1) await new Promise((done) => requestAnimationFrame(done));
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      });
      if (shooting && plain) await page.screenshot({ path: join(SHOTS, `${name}.png`), clip, caret: 'hide' });
      await hiding(true);
      const png = await page.screenshot({ clip, caret: 'hide', animations: 'disabled' }).finally(() => hiding(false));
      const at = join(BASELINES, `${name}.png`);
      if (accepting) {
        mkdirSync(BASELINES, { recursive: true });
        writeFileSync(at, png);
        takeAway(name);
        said(true, `${check}: ${name} accepted as its baseline`);
        return true;
      }
      if (!existsSync(at)) {
        writeOut(name, png, null);
        said(false, `${check}: ${name} has no baseline; look at the shot, then run the check with --accept to keep it (docs/shots/baseline/)`);
        return false;
      }
      const now = readPng(png);
      const was = readPng(readFileSync(at));
      if (now.width !== was.width || now.height !== was.height) {
        writeOut(name, png, null);
        said(false, `${check}: ${name} is ${now.width}×${now.height}, its baseline ${was.width}×${was.height}; the new shot is in test/out/ (--accept keeps it once looked at)`);
        return false;
      }
      const { differ, antialiasing, diff } = compareImages(was, now);
      const allowed = allowedOf(now.width, now.height);
      const ok = differ <= allowed;
      if (ok) takeAway(name);
      else writeOut(name, png, diff);
      said(ok, ok ? `${check}: ${name} matches its baseline (${differ} px differ, ${antialiasing} anti-aliased)` : `${check}: ${name} has changed: ${differ} px differ (${allowed} allowed); see test/out/${name}.diff.png and .new.png, and run with --accept if the change is meant`);
      return ok;
    },
  };
}

/** What an earlier run left of a shot that matches again. */
function takeAway(name) {
  for (const kind of ['new', 'diff']) rmSync(join(OUT, `${name}.${kind}.png`), { force: true });
}

function writeOut(name, png, diff) {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `${name}.new.png`), png);
  if (diff) writeFileSync(join(OUT, `${name}.diff.png`), writePng(diff));
}
