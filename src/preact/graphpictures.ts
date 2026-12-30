// The pictures in a graph's boxes (moonglass-418, decision 0223). Each still one is painted once, by the scene's painter,
// into a small canvas of its own and laid down from there; at most a few new ones a frame. One thing only ever plays: the
// chosen one, once, a moment after it is chosen, painted again each frame into one more canvas. The rules of playing are
// `played` in `src/core/scene.ts`.

import type { GraphNode } from '../core/graph.ts';
import type { Box, PictureSize } from '../core/graphboxes.ts';
import { pictured, stillKey, stillsOver } from '../core/graphboxes.ts';
import { changes, picture, played, type Pose, type Step } from '../core/scene.ts';
import { lookOf, type SimLook } from '../core/simstage.ts';
import { paintScene } from './scenepaint.ts';

/** How long a choice stands before its picture plays, so that going past a thing starts nothing. */
const STANDS_MS = 150;
/** How many still pictures are painted anew in one frame, besides the chosen thing's. */
const AT_ONCE = 6;

/** What a frame's pictures go by. */
export interface PictureFrame {
  /** The frame's time, as the app's frames give it. */
  time: number;
  /** The stage's size in CSS pixels, and the pixel ratio it is drawn at. */
  width: number;
  height: number;
  ratio: number;
  /** The look's tokens and the least size of words, read where the graph stands. */
  read: (name: string) => string;
  least: number;
  chosen: string | null;
  /** Whether the view has gone where it was sent. */
  arrived: boolean;
  /** Whether motion is asked for: not reduced, calm or flat. */
  moving: boolean;
  /** The chosen thing, where it is in the source. */
  node: GraphNode | undefined;
}

export class GraphPictures {
  /** By what they show and at what size, the least lately used first. */
  private stills = new Map<string, { canvas: HTMLCanvasElement; frame: number; size: PictureSize }>();
  /** The pixels those hold, in CSS pixels. */
  private held = 0;
  private shows = new WeakMap<readonly Step[], string>();
  private stage: HTMLCanvasElement | undefined;
  private looks = '';
  private look: SimLook | undefined;
  private frame: PictureFrame | undefined;
  private frames = 0;
  private painted = 0;
  private owed = false;
  private seen = false;
  private wait: { id: string; since: number } | null = null;
  private play: { id: string; began: number | null } | null = null;

  /** A thing chosen, or none: what played stands still at once. `again`: the one chosen already, which plays at once. */
  choose(id: string | null, again = false): void {
    this.play = null;
    this.wait = id === null ? null : { id, since: again ? -Infinity : performance.now() };
  }

  /** The page was hidden: nothing plays or waits to. */
  stop(): void {
    this.play = this.wait = null;
  }

  /** The source changed: what each picture shows is read anew. */
  changed(): void {
    this.shows = new WeakMap();
  }

  /** Lets go of every canvas; what was chosen is kept, for a stage made again for a new source. */
  clear(): void {
    this.emptied();
    if (this.stage) this.stage.width = this.stage.height = 0;
    this.stage = undefined;
    this.looks = '';
  }

  /** Whether another frame is wanted: something plays or is about to, or a picture is still to be painted. */
  going(): boolean {
    const now = this.frame;
    return this.owed || this.play !== null || (this.wait !== null && now !== undefined && this.wait.id === now.chosen && now.arrived);
  }

  begin(frame: PictureFrame): void {
    this.frame = frame;
    this.frames += 1;
    this.painted = 0;
    this.owed = false;
    this.seen = false;
    this.look = undefined;
    if (this.play && (this.play.id !== frame.chosen || !frame.moving)) this.play = null;
    const wait = this.wait;
    if (!wait) return;
    // A thing with nothing to play is not waited for, nor one that is not in the source once the view is a person's.
    const there = frame.node?.id === wait.id;
    const holds = there ? frame.node!.picture : undefined;
    const missing = wait.id === frame.chosen && frame.arrived && !there;
    if (!frame.moving || missing || (there && (!pictured(holds) || holds!.steps.length < 2))) this.wait = null;
    else if (wait.id === frame.chosen && frame.arrived && holds && performance.now() - wait.since >= STANDS_MS) {
      this.play = { id: wait.id, began: null };
      this.wait = null;
    }
  }

  /** What is laid down in a box's picture room this frame; null where it is out of sight or not painted yet. */
  of(node: GraphNode, box: Box & { picture?: PictureSize }): HTMLCanvasElement | null {
    const now = this.frame!;
    const steps = node.picture?.steps;
    const size = box.picture;
    if (!steps || !size) return null;
    const left = box.x - size.width / 2;
    const top = box.y - box.height / 2;
    const inSight = left < now.width && left + size.width > 0 && top < now.height && top + size.height > 0;
    if (this.play?.id === node.id) {
      this.seen = true;
      if (!inSight) this.play = null;
      else {
        this.play.began ??= now.time;
        const { poses, done } = played(steps, now.time - this.play.began);
        if (!done) return this.paint((this.stage ??= document.createElement('canvas')), poses, size);
        this.play = null;
      }
    }
    return inSight ? this.still(steps, size, node.id === now.chosen) : null;
  }

  end(): void {
    // Filtered away, or a dot: it stops.
    if (this.play && !this.seen) this.play = null;
    // More than are kept only where more are in sight at once.
    for (const key of stillsOver(this.stills, this.frames, this.held)) {
      const one = this.stills.get(key)!;
      this.held -= one.size.width * one.size.height;
      one.canvas.width = one.canvas.height = 0;
      this.stills.delete(key);
    }
  }

  private emptied(): void {
    for (const one of this.stills.values()) one.canvas.width = one.canvas.height = 0;
    this.stills.clear();
    this.held = 0;
  }

  private looked(): SimLook {
    if (this.look) return this.look;
    const now = this.frame!;
    this.look = lookOf(now.read);
    const looks = JSON.stringify([this.look, now.least, now.ratio]);
    if (looks !== this.looks) {
      this.emptied();
      this.looks = looks;
    }
    return this.look;
  }

  private paint(canvas: HTMLCanvasElement, poses: readonly Pose[], size: PictureSize): HTMLCanvasElement {
    const look = this.looked();
    const { ratio, least } = this.frame!;
    const width = Math.round(size.width * ratio);
    const height = Math.round(size.height * ratio);
    if (canvas.width !== width || canvas.height !== height) [canvas.width, canvas.height] = [width, height];
    paintScene(canvas.getContext('2d')!, poses, look, least, ratio);
    return canvas;
  }

  private still(steps: readonly Step[], size: PictureSize, first: boolean): HTMLCanvasElement | null {
    this.looked();
    let shows = this.shows.get(steps);
    if (shows === undefined) this.shows.set(steps, (shows = JSON.stringify(steps.at(-1)?.marks ?? [])));
    const key = stillKey(shows, size);
    let one = this.stills.get(key);
    if (one) this.stills.delete(key);
    else {
      if (!first && this.painted >= AT_ONCE) {
        this.owed = true;
        return null;
      }
      if (!first) this.painted += 1;
      one = { canvas: this.paint(document.createElement('canvas'), picture(changes([], steps.at(-1)?.marks ?? []), 1), size), frame: 0, size };
      this.held += size.width * size.height;
    }
    one.frame = this.frames;
    this.stills.set(key, one);
    return one.canvas;
  }
}
