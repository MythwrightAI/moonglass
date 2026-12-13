// The places a backdrop keeps clear, as they change (decision 0019), pure: a new set of places is never jumped to, it
// is morphed towards over about a third of a second, eased, from wherever the places are drawn now; a change during a
// morph (a slide's crossfade reporting its boxes many times) starts from where the morph has got to, so many quick
// changes come to one smooth move. A place that appears grows from its own middle; one that goes shrinks into it.
//
// The flow goes round each place's sweep, from where it is drawn to where it will be (`obstacles`), so no bubble is
// carried into where the content is going; a bubble is evicted from where they will be (`target`), so it never chases them.

import type { Rect } from './flow.ts';

/** How long a change of places takes to morph, in seconds of the page's time. */
export const MORPH_SECONDS = 0.35;

const same = (a: readonly Rect[], b: readonly Rect[]) =>
  a.length === b.length && a.every((one, i) => {
    const other = b[i]!;
    return one.x === other.x && one.y === other.y && one.width === other.width && one.height === other.height && (one.radius ?? 0) === (other.radius ?? 0);
  });

/** A place shrunk to nothing at its own middle: where an appearing one grows from and a going one shrinks to. */
const point = (rect: Rect): Rect => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, width: 0, height: 0, radius: 0 });

const mix = (a: Rect, b: Rect, k: number): Rect => ({
  x: a.x + (b.x - a.x) * k,
  y: a.y + (b.y - a.y) * k,
  width: a.width + (b.width - a.width) * k,
  height: a.height + (b.height - a.height) * k,
  radius: (a.radius ?? 0) + ((b.radius ?? 0) - (a.radius ?? 0)) * k,
});

export class Regions {
  /** Where the places are drawn now, part way through a morph. */
  current: Rect[] = [];
  /** Where they are going: the last set read. */
  target: Rect[] = [];
  private from: Rect[] = [];
  private to: Rect[] = [];
  private progress = 1;

  /** A new set of places; the first is taken at once, and so is any when `instant`. The same set again is no change. */
  set(next: readonly Rect[], instant = false): void {
    if (same(next, this.target) && !instant) return;
    const first = !this.target.length && !this.current.length;
    this.target = next.map((one) => ({ ...one }));
    if (first || instant) {
      this.current = this.target.map((one) => ({ ...one }));
      this.from = this.current;
      this.to = this.current;
      this.progress = 1;
      return;
    }
    // From where they are drawn now, matched by order: a new one from its middle, a gone one to its middle.
    const count = Math.max(this.current.length, this.target.length);
    this.from = Array.from({ length: count }, (_, i) => this.current[i] ?? point(this.target[i]!));
    this.to = Array.from({ length: count }, (_, i) => this.target[i] ?? point(this.current[i]!));
    this.current = this.from.map((one) => ({ ...one }));
    this.progress = 0;
  }

  /** Moves the morph on by `dt` seconds of the page's time. */
  step(dt: number): void {
    if (this.progress >= 1) return;
    this.progress = Math.min(1, this.progress + dt / MORPH_SECONDS);
    const k = this.progress * this.progress * (3 - 2 * this.progress);
    this.current = this.from.map((one, i) => mix(one, this.to[i]!, k));
    if (this.progress >= 1) this.current = this.target.map((one) => ({ ...one }));
  }

  /** Whether a morph is under way. */
  get moving(): boolean {
    return this.progress < 1;
  }

  /**
   * What the flow goes round: each place's sweep, from where it is drawn to where it will be (the box round both), so
   * no bubble is carried into where the content is going. One box a place, never the two apart: two places that
   * overlap make a softer, larger field between them (the smooth minimum), which would shrink back with a jolt as the
   * morph ended. The sweep shrinks to the place itself as the morph ends.
   */
  get obstacles(): Rect[] {
    if (!this.moving) return this.current;
    return this.current.map((now, i) => {
      const then = this.to[i] ?? now;
      const x = Math.min(now.x, then.x);
      const y = Math.min(now.y, then.y);
      return {
        x,
        y,
        width: Math.max(now.x + now.width, then.x + then.width) - x,
        height: Math.max(now.y + now.height, then.y + then.height) - y,
        radius: Math.max(now.radius ?? 0, then.radius ?? 0),
      };
    });
  }
}
