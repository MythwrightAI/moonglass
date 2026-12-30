// When a slider under a finger tells its value (decision 0226). A finger set down may only be passing by to scroll the
// page, so nothing is told until it goes along the slider or lifts. A mouse, a pen and the keys tell each value as it
// comes. Pure, and for any slider along x: the binding listens and does what is said.

/** How far a finger goes, in px, before it is taken to go along or to scroll. */
export const SLIDE_SLOP = 6;

export type Slide =
  | null
  /** A finger down that has gone nowhere yet; `held` is the value under it. */
  | { phase: 'waiting'; id: number; x: number; y: number; held?: number }
  /** Going along; `before` is the value from before the first one told. */
  | { phase: 'along'; id: number; before: number; held?: number; told: boolean }
  /** The finger's part is over: what the browser still sends for it counts for nothing, until another press, a key, or
   *  the finger has been gone a while. */
  | { phase: 'spent' };

/** `at` is the value the model has now. */
export type SlideEvent =
  | { type: 'down'; id: number; touch: boolean; first: boolean; x: number; y: number }
  | { type: 'move'; id: number; x: number; y: number; at: number }
  | { type: 'lift' | 'cancel'; id: number; at: number }
  | { type: 'value'; value: number; end: boolean; at: number }
  | { type: 'key' }
  /** No finger has been down for longer than the browser sends anything for one. */
  | { type: 'gone' };

export interface SlideOut {
  /** What to tell the model; `done` once it is let go. */
  tell?: { value: number; done: boolean };
  /** The value the slider is to show, where the browser may show another. */
  show?: number;
  /** The finger begins to go along here. */
  along?: boolean;
}

export function fingerSlide(state: Slide, event: SlideEvent): [Slide, SlideOut] {
  const holds = state?.phase === 'waiting' || state?.phase === 'along';
  if (event.type === 'down') {
    // A second pointer changes nothing; a first finger replaces one whose lift was never heard.
    if (holds && !(event.touch && event.first)) return [state, {}];
    return [event.touch ? { phase: 'waiting', id: event.id, x: event.x, y: event.y } : null, {}];
  }
  if (event.type === 'key' || event.type === 'gone') return [holds ? state : null, {}];
  if (event.type === 'value') {
    const { value, end, at } = event;
    if (!state) return [state, { tell: { value, done: end } }];
    if (state.phase === 'waiting') return [{ ...state, held: value }, { show: at }];
    if (state.phase === 'along') return [{ ...state, held: value, told: true }, { tell: { value, done: false } }];
    return [state, { show: at }];
  }
  if (!state || state.phase === 'spent' || event.id !== state.id) return [state, {}];
  const spent: Slide = { phase: 'spent' };
  if (event.type === 'move') {
    if (state.phase === 'along') return [state, {}];
    const along = Math.abs(event.x - state.x), across = Math.abs(event.y - state.y);
    if (Math.max(along, across) <= SLIDE_SLOP) return [state, {}];
    if (along <= across) return [spent, { show: event.at }];
    const { id, held } = state;
    return [{ phase: 'along', id, held, before: event.at, told: held !== undefined },
      { along: true, ...(held === undefined ? {} : { tell: { value: held, done: false } }) }];
  }
  // With no value heard yet, the browser's own, still to come, is told as it comes.
  if (event.type === 'lift') return state.held === undefined ? [null, {}] : [spent, { tell: { value: state.held, done: true } }];
  if (state.phase === 'waiting') return [spent, { show: event.at }];
  return [spent, state.told ? { tell: { value: state.before, done: true }, show: state.before } : { show: event.at }];
}
