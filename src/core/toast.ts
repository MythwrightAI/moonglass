// Toasts (decision 0027), pure: a short word in a corner that leaves by itself, with one action at most (Undo). How long
// each stays (longer for an error or one with an action), held while the pointer or the keyboard is on the stack, the
// few shown at once (the oldest leaves for a new one), and a whole-page "waiting" state for when the server is not
// answering. Time is the caller's clock, so tests drive it; the binding (`src/preact/toast.tsx`) draws it.

/** How long a toast stays, in milliseconds: a word, and an error or one with an action to take. */
export const TOAST_MS = 3500;
export const TOAST_LONG_MS = 7000;
/** The most shown at once. */
export const MOST_TOASTS = 4;

export interface ToastAction {
  label: string;
  run: () => void;
}

export interface ToastAsk {
  /** Full wording for a shortened notice, shown on hover or focus and announced in its place. */
  tip?: string;
  kind?: 'info' | 'error' | 'done';
  /** One action (Undo); a toast with one stays longer. */
  action?: ToastAction;
  /** How long it stays, where its kind's time is not wanted; 0 for until dismissed. */
  ms?: number;
}

export interface Toast {
  id: number;
  text: string;
  tip?: string;
  kind: 'info' | 'error' | 'done';
  action?: ToastAction;
  /** How long it stays in all, and how much of that has gone. */
  life: number;
  spent: number;
}

/** How long a toast stays: its own time, else long for an error or one with an action, else short. */
export function lifeOf(ask: ToastAsk): number {
  if (ask.ms !== undefined) return Math.max(0, ask.ms);
  return ask.kind === 'error' || ask.action ? TOAST_LONG_MS : TOAST_MS;
}

type Heard = () => void;

/** The toasts shown, oldest first, and whether the page is waiting for its server. */
export class Toasts {
  list: Toast[] = [];
  /** What the page says while it waits for its server, or null. */
  waiting: string | null = null;
  private next = 1;
  private held = false;
  private last: number | null = null;
  private heard = new Set<Heard>();
  private now: () => number;

  constructor(now: () => number = () => Date.now()) {
    this.now = now;
  }

  /** Shows a toast; its id. The oldest leaves where there are more than MOST_TOASTS. */
  add(text: string, ask: ToastAsk = {}): number {
    this.tick();
    const toast: Toast = { id: this.next++, text, tip: ask.tip, kind: ask.kind ?? 'info', action: ask.action, life: lifeOf(ask), spent: 0 };
    this.list = [...this.list, toast].slice(-MOST_TOASTS);
    this.tell();
    return toast.id;
  }

  dismiss(id: number): boolean {
    const before = this.list.length;
    this.list = this.list.filter((one) => one.id !== id);
    if (this.list.length === before) return false;
    this.tell();
    return true;
  }

  /** Runs a toast's action, and it goes. */
  act(id: number): boolean {
    const toast = this.list.find((one) => one.id === id);
    if (!toast?.action) return false;
    toast.action.run();
    return this.dismiss(id);
  }

  /** Held while the pointer or the keyboard is on the stack: no toast's time goes by. */
  hold(on: boolean): void {
    this.tick();
    if (this.held === on) return;
    this.held = on;
    this.tell();
  }

  /** Moves time on to now: those whose time has gone, leave. Whether any left. */
  tick(): boolean {
    const now = this.now();
    const gone = this.last === null || this.held ? 0 : Math.max(0, now - this.last);
    this.last = now;
    if (!gone) return false;
    for (const one of this.list) one.spent += gone;
    const before = this.list.length;
    this.list = this.list.filter((one) => one.life === 0 || one.spent < one.life);
    if (this.list.length === before) return false;
    this.tell();
    return true;
  }

  /** When the next toast leaves, in milliseconds from now; null where none will by itself, or all are held. */
  nextIn(): number | null {
    if (this.held) return null;
    const left = this.list.filter((one) => one.life > 0).map((one) => one.life - one.spent);
    return left.length ? Math.max(0, Math.min(...left)) : null;
  }

  /** The page waits for its server (the words it says), or not (null). */
  wait(said: string | null): void {
    if (this.waiting === said) return;
    this.waiting = said;
    this.tell();
  }

  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }

  private tell(): void {
    for (const one of this.heard) one();
  }
}
