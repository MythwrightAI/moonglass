// Undo and redo as plain data: the states an editor went through, each with what it was called ("Split", "Brush"),
// and where it is among them. An editor whose state is a value (a timeline, a sheet's cells) pushes each new one; undo
// and redo hand back the one to show. Making a change after undoing drops what could have been redone, as editors do.

type Heard = () => void;

export interface Step<T> {
  label: string;
  state: T;
}

/**
 * Undo and redo: every state there was, in order, each with what was done.
 * @part
 * @also undo, redo, go back a step, history of changes, versions while working
 * @use const steps = new History(items, 'Open');
 *   steps.push(next, 'Remove an item');
 *   app.commands.add({ id: 'edit.undo', name: 'Undo', run: () => steps.undo() !== null });
 */
export class History<T> {
  private steps: Step<T>[];
  private at = 0;
  private heard = new Set<Heard>();
  private readonly most: number;

  /** Begins at `state`, called `label`; keeps at most `most` steps, the oldest dropped first. */
  constructor(state: T, label = 'Open', most = 200) {
    this.steps = [{ label, state }];
    this.most = Math.max(2, most);
  }

  get now(): T {
    return this.steps[this.at]!.state;
  }

  get canUndo(): boolean {
    return this.at > 0;
  }

  get canRedo(): boolean {
    return this.at < this.steps.length - 1;
  }

  /** Every step, the first first, and which is now. */
  list(): { label: string; now: boolean }[] {
    return this.steps.map((one, i) => ({ label: one.label, now: i === this.at }));
  }

  /** A new state, after what is now; what could have been redone is dropped. The same state again is no step. */
  push(state: T, label: string): void {
    if (state === this.now) return;
    this.steps = [...this.steps.slice(0, this.at + 1), { label, state }];
    if (this.steps.length > this.most) this.steps = this.steps.slice(this.steps.length - this.most);
    this.at = this.steps.length - 1;
    this.tell();
  }

  /**
   * The step that is now given `state` in place of its own, with nothing dropped or added: a change still going on (a
   * colour being picked, moving live) kept as the one step it will be undone as. At the first step, a new step is made.
   */
  replace(state: T, label: string): void {
    if (this.at === 0) return this.push(state, label);
    if (state === this.now) return;
    this.steps[this.at] = { label, state };
    this.tell();
  }

  /** The state before, or `null` where there is none. */
  undo(): T | null {
    if (!this.canUndo) return null;
    this.at -= 1;
    this.tell();
    return this.now;
  }

  /** The state undone last, or `null` where there is none. */
  redo(): T | null {
    if (!this.canRedo) return null;
    this.at += 1;
    this.tell();
    return this.now;
  }

  /** Goes straight to step `index` (a click in a History panel). */
  jump(index: number): T | null {
    if (index < 0 || index >= this.steps.length || index === this.at) return null;
    this.at = index;
    this.tell();
    return this.now;
  }

  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }

  private tell(): void {
    for (const one of this.heard) one();
  }
}
