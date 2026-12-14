// A loading screen (gap 147), as Mythwright's client has one: a quiet screen in the page before any script runs, the
// app's mark in the faint ink on its ground, coming only once loading has taken a moment and going as a slight fade once
// the first view is drawn whole (`booted`, `src/preact/booting.ts`). Under the mark, lines said one at a time where the
// page has them, shown in turn by a style sheet worked out here for as many as there are, since nothing of the app runs
// for them. Pure: the times and the sheet, with their cases (`test/booting.test.ts`).

/** How long loading goes on before the screen begins to come, in milliseconds: the style sheet's delay too. */
export const BOOTING_WAITS = 400;
/** How long the screen takes to go: a slight fade, easing out. */
export const BOOTING_GOES = 300;
/** How long it takes where less movement is asked for: shorter, but still a fade and not a cut. */
export const BOOTING_GOES_STILL = 120;
/** How long each line under the mark is shown, and how long it takes to come and to go within that. */
export const BOOTING_LINE_MS = 2400;
export const BOOTING_LINE_FADE_MS = 300;

/** How long a screen at `opacity` takes to go: the share of the fade left of it, one that had come a little way going in as little. */
export function goesIn(opacity: number, still: boolean): number {
  const whole = still ? BOOTING_GOES_STILL : BOOTING_GOES;
  return Math.round(whole * Math.min(1, Math.max(0, opacity)));
}

/**
 * The style that shows `count` lines under the mark in turn, as it goes in a `<style>` of the page: each a `<span>` of
 * `.mg-booting-lines` that says its place as `--n`, faded in and out within its time, the round as long as they all take;
 * one line is shown and stays, none says nothing.
 */
export function bootingLinesSheet(count: number, every = BOOTING_LINE_MS, fade = BOOTING_LINE_FADE_MS): string {
  if (count <= 0) return '';
  if (count === 1) return '.mg-booting-lines>span{opacity:1}';
  const round = every * count;
  const share = (ms: number) => ((ms * 100) / round).toFixed(3);
  return (
    `.mg-booting-lines>span{animation:mg-booting-line ${round}ms linear infinite;animation-delay:calc(var(--n) * ${every}ms)}` +
    `@keyframes mg-booting-line{0%{opacity:0}${share(fade)}%{opacity:1}${share(every - fade)}%{opacity:1}${share(every)}%,100%{opacity:0}}`
  );
}
