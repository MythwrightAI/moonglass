// What a run is drawn from, its rules pure (decision 0085): steps each in a state, the row of boxes and its keys, and
// a graph laid out left to right in the order it ran, a layered layout beside the graph's force layout. A step's
// columns are what it needs where the app says (each one past the furthest it needs), else the run's own times: one
// begun before the column before it had all ended ran beside it. The run is the app's; nothing here asks for one.

/** How a step stands. `not-run` is a step the run never came to; `waiting` one it has yet to. */
export type StepState = 'waiting' | 'running' | 'done' | 'failed' | 'skipped' | 'cancelled' | 'not-run';

/** A step of a run, as the app gives it. */
export interface RunStep {
  id: string;
  /** What it is called; its id where none is given. */
  name?: string;
  state: StepState;
  /** What it did, in a word or a call (`shell`, `card.move`): drawn monospace under its name. */
  action?: string;
  /** When it began and ended (milliseconds); a step running has no end yet. */
  started?: number | null;
  ended?: number | null;
}

/** That one step needs another to have run first: an edge from what is needed to what needs it. */
export interface StepNeed {
  from: string;
  to: string;
}

/** What a state is called, said to a person and to a screen reader. */
export function stateSaid(state: StepState): string {
  const said: Record<StepState, string> = { waiting: 'Waiting', running: 'Running', done: 'Done', failed: 'Failed', skipped: 'Skipped', cancelled: 'Cancelled', 'not-run': 'Not run' };
  return said[state];
}

/** Whether a state is quiet, drawn faint and dashed: what never ran or was let be. */
export const isQuiet = (state: StepState): boolean => state === 'skipped' || state === 'cancelled' || state === 'not-run';

/** The step the keys go to along a row (or a list) of `count` from `at`, or null where it stays. */
export function stepAlong(count: number, at: number | null, key: string): number | null {
  if (!count) return null;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  const way = key === 'ArrowRight' || key === 'ArrowDown' || key === 'j' || key === 'l' ? 1 : key === 'ArrowLeft' || key === 'ArrowUp' || key === 'k' || key === 'h' ? -1 : 0;
  if (!way) return null;
  if (at === null) return way === 1 ? 0 : count - 1;
  const to = at + way;
  return to < 0 || to >= count ? null : to;
}

/** How long a step took, from its beginning to its end (to `now` while it runs); null where it never began. */
export function tookOf(step: Pick<RunStep, 'started' | 'ended'>, now: number): number | null {
  if (step.started == null) return null;
  return Math.max(0, (step.ended ?? now) - step.started);
}

/** A while in words, as a run says it: `840 ms`, `12.4 s`, `3 m 05 s`, `1 h 02 m`. */
export function tookSaid(ms: number | null): string {
  if (ms === null) return '';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s`;
  const seconds = Math.round(ms / 1000);
  if (seconds < 3600) return `${Math.floor(seconds / 60)} m ${String(seconds % 60).padStart(2, '0')} s`;
  return `${Math.floor(seconds / 3600)} h ${String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')} m`;
}

/** A step laid out: its column (left to right) and its row in that column (top to bottom). */
export interface Placed {
  id: string;
  column: number;
  row: number;
}

/** A run's graph laid out: each step's place, the edges to draw, and how many columns and rows it takes. */
export interface RunLayout {
  placed: Placed[];
  edges: StepNeed[];
  columns: number;
  rows: number;
}

/**
 * Lays a run's steps out left to right in the order they ran. Where `needs` says what each needs, a step stands one
 * column past the furthest it needs; where it says nothing, the run's own times decide: a step begun before every step
 * of the column before it had ended ran beside them, and one begun after starts the next column. A step that never
 * began stands beside the next that did, or in a column of its own at the end. In a column, what ran first is on top.
 */
export function layOutRun(steps: readonly RunStep[], needs: readonly StepNeed[], now: number): RunLayout {
  const ids = new Set(steps.map((one) => one.id));
  const said = needs.filter((one) => ids.has(one.from) && ids.has(one.to) && one.from !== one.to);
  const column = new Map<string, number>();
  if (said.length) {
    // Longest path from what needs nothing, a pass for each step at most, so a loop in what is said cannot hang it.
    for (let pass = 0; pass < steps.length; pass += 1) {
      let moved = false;
      for (const step of steps) {
        const at = Math.max(0, ...said.filter((one) => one.to === step.id).map((one) => (column.get(one.from) ?? 0) + 1));
        if (column.get(step.id) !== at) {
          column.set(step.id, Math.min(at, steps.length - 1));
          moved = true;
        }
      }
      if (!moved) break;
    }
  } else {
    let at = -1;
    let ended = -Infinity;
    let pending: string[] = [];
    for (const step of steps) {
      if (step.started == null) {
        pending.push(step.id);
        continue;
      }
      const end = step.ended ?? now;
      if (at >= 0 && step.started < ended && pending.length === 0) ended = Math.max(ended, end);
      else {
        at += 1;
        ended = end;
      }
      column.set(step.id, at);
      for (const one of pending) column.set(one, at);
      pending = [];
    }
    for (const one of pending) column.set(one, ++at);
  }
  const columns = steps.reduce((most, one) => Math.max(most, (column.get(one.id) ?? 0) + 1), 0);
  const counts = new Array<number>(columns).fill(0);
  const row = new Map<string, number>();
  const began = [...steps.filter((one) => one.started != null)].sort((a, b) => a.started! - b.started!);
  for (const step of [...began, ...steps.filter((one) => one.started == null)]) row.set(step.id, counts[column.get(step.id) ?? 0]!++);
  const placed = steps.map((one) => ({ id: one.id, column: column.get(one.id) ?? 0, row: row.get(one.id) ?? 0 }));
  const edges = said.length ? said.map(({ from, to }) => ({ from, to })) : placed.flatMap((to) => placed.filter((from) => from.column === to.column - 1).map((from) => ({ from: from.id, to: to.id })));
  return { placed, edges, columns, rows: Math.max(0, ...counts) };
}

/** A node's size and the room between them, in the graph's own units. */
export interface NodeSize {
  width: number;
  height: number;
  across: number;
  down: number;
}

export const NODE_SIZE: NodeSize = { width: 190, height: 60, across: 52, down: 16 };

/** Where a placed step's node stands, its top left: columns left to right, a column's nodes about the graph's middle. */
export function nodeAt(placed: Pick<Placed, 'column' | 'row'>, inColumn: number, rows: number, size: NodeSize = NODE_SIZE): { x: number; y: number } {
  const tall = rows * size.height + (rows - 1) * size.down;
  const mine = inColumn * size.height + (inColumn - 1) * size.down;
  return { x: placed.column * (size.width + size.across), y: (tall - mine) / 2 + placed.row * (size.height + size.down) };
}

/** How big a laid out run is, in the graph's own units. */
export function runExtent(layout: Pick<RunLayout, 'columns' | 'rows'>, size: NodeSize = NODE_SIZE): { width: number; height: number } {
  return { width: Math.max(0, layout.columns * size.width + (layout.columns - 1) * size.across), height: Math.max(0, layout.rows * size.height + (layout.rows - 1) * size.down) };
}

/** An edge's path from the right of one node to the left of another, bending halfway. */
export function edgePath(from: { x: number; y: number }, to: { x: number; y: number }, size: NodeSize = NODE_SIZE): string {
  const [x1, y1, x2, y2] = [from.x + size.width, from.y + size.height / 2, to.x, to.y + size.height / 2];
  const bend = (x2 - x1) / 2;
  return `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`;
}

/** Words cut to `most` letters with an ellipsis, for a node's fixed room. */
export const clipWords = (text: string, most: number): string => ([...text].length > most ? `${[...text].slice(0, most - 1).join('')}…` : text);
