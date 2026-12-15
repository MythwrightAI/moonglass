// A guided tour of a page (moonglass-122, decision 0165): plain data, played step by step over a page, a part of it lit
// and the rest dimmed, a pointer gliding to it and pressing, words in a card beside it. Played over a page in a frame of
// no origin by messages (as its palette is, `framepalette.ts`): the frame's page says where a target is and performs a
// step; the host draws over the frame and never inside it. The protocol, in the host's word:
//
//   to the page    { <word>: 'tour' }                                    hello: answer { <word>: 'tour', ready: true }
//                  { <word>: 'tour', ask: <n>, find: <target> }          answer { <word>: 'tour', ask: <n>, box }
//                  { <word>: 'tour', ask: <n>, act: <step> }             answer { <word>: 'tour', ask: <n>, done: true }
//                                                                         or { <word>: 'tour', ask: <n>, problem }
//
// `box` is where the target stands in the page's own window, in pixels, or `null` where it is not found. The page's side
// is `bridgeTour` (`tourbridge.ts`); a page that cannot bundle it is given `tourScript`. Pure here: what a tour is, its
// reading (each mistake a sentence), the messages, and how the playing stands.

/** A target: a selector in the page, or a box in its own window's pixels. */
export type TourTarget = string | TourBox;

export interface TourBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** What a step does once its target is lit: points at it, presses it, types words into it, drags it, or waits. */
export type TourDo = 'point' | 'press' | 'type' | 'drag' | 'wait';
export const TOUR_DOS: readonly TourDo[] = ['point', 'press', 'type', 'drag', 'wait'];

export interface TourStep {
  /** What is lit and pointed at; none for words alone in the middle. */
  target?: TourTarget;
  /** What happens: `point` (the usual), `press`, `type` (`words`), `drag` (to `to`) or `wait` (until `until`). */
  do?: TourDo;
  /** The words typed, for `type`. */
  words?: string;
  /** Where a drag ends, for `drag`. */
  to?: TourTarget;
  /** A selector the page shows once it is in the state waited for, for `wait`. */
  until?: string;
  /** The card's title. */
  title: string;
  /** A line or two under it. */
  says?: string;
  /** Waits on the person here: it does not go on by itself. */
  hold?: boolean;
}

export interface Tour {
  steps: TourStep[];
  /** How long a step shows before the tour goes on by itself, in milliseconds (`TOUR_PACE` where none is said). */
  pace?: number;
}

export const TOUR_PACE = 3500;
/** How long the page is given to answer the hello before it is refused, and to wait for a state. */
export const TOUR_HELLO_MS = 2000;
export const TOUR_WAIT_MS = 10000;
const MOST_STEPS = 60;

const plain = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

function targetOf(value: unknown, where: string): TourTarget {
  if (typeof value === 'string' && value.trim() && value.length <= 300) return value.trim();
  if (plain(value) && finite(value.x) && finite(value.y) && finite(value.width) && finite(value.height) && value.width >= 0 && value.height >= 0) return { x: value.x, y: value.y, width: value.width, height: value.height };
  throw new Error(`${where} is a selector in the page or a box { "x", "y", "width", "height" } in its pixels.`);
}

/** A tour read from data: held to its shape, each mistake thrown as a sentence that names the step. */
export function readTour(value: unknown): Tour {
  if (!plain(value) || !Array.isArray(value.steps)) throw new Error('A tour is an object with "steps": a list of { "target", "do", "title", "says" }.');
  if (!value.steps.length) throw new Error('A tour has at least one step.');
  if (value.steps.length > MOST_STEPS) throw new Error(`A tour has at most ${MOST_STEPS} steps; this has ${value.steps.length}.`);
  if (value.pace !== undefined && !(finite(value.pace) && value.pace >= 500 && value.pace <= 60000)) throw new Error('A tour\'s "pace" is how long a step shows, 500 to 60000 milliseconds.');
  const steps = value.steps.map((said: unknown, at: number): TourStep => {
    const name = `Step ${at + 1}`;
    if (!plain(said)) throw new Error(`${name} is an object with a "title".`);
    if (typeof said.title !== 'string' || !said.title.trim()) throw new Error(`${name} has no title: each step's card says one.`);
    const does = said.do ?? 'point';
    if (!(TOUR_DOS as readonly unknown[]).includes(does)) throw new Error(`${name}'s "do" is one of ${TOUR_DOS.join(', ')}; it was ${JSON.stringify(said.do)}.`);
    const step: TourStep = { title: said.title.trim().slice(0, 120) };
    if (said.target !== undefined) step.target = targetOf(said.target, `${name}'s target`);
    if (does !== 'point') step.do = does as TourDo;
    if (typeof said.says === 'string' && said.says.trim()) step.says = said.says.trim().slice(0, 400);
    if (said.hold === true) step.hold = true;
    if ((does === 'press' || does === 'type' || does === 'drag') && step.target === undefined) throw new Error(`${name} ${does === 'press' ? 'presses' : does === 'type' ? 'types into' : 'drags'} its target, and has none.`);
    if (does === 'type') {
      if (typeof said.words !== 'string' || !said.words) throw new Error(`${name} types "words", and says none.`);
      step.words = said.words.slice(0, 500);
    }
    if (does === 'drag') step.to = targetOf(said.to, `${name}'s "to"`);
    if (does === 'wait') {
      if (typeof said.until !== 'string' || !said.until.trim()) throw new Error(`${name} waits "until" the page shows a selector, and names none.`);
      step.until = said.until.trim();
    }
    return step;
  });
  return value.pace === undefined ? { steps } : { steps, pace: value.pace as number };
}

/** How a tour being played stands: the step it is at, whether it goes on by itself, and how it ended. */
export interface TourState {
  at: number;
  playing: boolean;
  ended: { how: 'done' | 'left'; step: number } | null;
}

export const tourBegun = (): TourState => ({ at: 0, playing: true, ended: null });

/** On to the next step; past the last, the tour is done there. */
export function tourNext(tour: Tour, state: TourState): TourState {
  if (state.ended) return state;
  if (state.at >= tour.steps.length - 1) return { ...state, ended: { how: 'done', step: state.at } };
  return { ...state, at: state.at + 1 };
}

/** Back a step; at the first, it stays. */
export const tourBack = (state: TourState): TourState => (state.ended || state.at === 0 ? state : { ...state, at: state.at - 1 });

/** Paused, or going on by itself again. */
export const tourPause = (state: TourState): TourState => (state.ended ? state : { ...state, playing: !state.playing });

/** Left at the step it is at. */
export const tourLeave = (state: TourState): TourState => (state.ended ? state : { ...state, ended: { how: 'left', step: state.at } });

/** Whether the step goes on by itself after the pace: only while playing, and never where it holds for the person. */
export const goesOn = (tour: Tour, state: TourState): boolean => !state.ended && state.playing && !tour.steps[state.at]?.hold;

/** The count a card says: "2 of 6". */
export const tourCount = (tour: Tour, state: TourState): string => `${Math.min(state.at, tour.steps.length - 1) + 1} of ${tour.steps.length}`;

/** The hello a host says to the page. */
export const tourHello = (word: string): Record<string, unknown> => ({ [word]: 'tour' });
/** A host asks where a target is. */
export const tourFind = (word: string, ask: number, target: TourTarget): Record<string, unknown> => ({ [word]: 'tour', ask, find: target });
/** A host asks the page to do a step. */
export const tourAct = (word: string, ask: number, step: TourStep): Record<string, unknown> => ({ [word]: 'tour', ask, act: step });

/** What the page said, in the word: ready, or an answer to an ask with its box, done or problem; `null` for anything else. */
export type TourHeard = { ready: true } | { ask: number; box?: TourBox | null; done?: true; problem?: string } | null;

export function tourHeard(data: unknown, word: string): TourHeard {
  if (!plain(data) || data[word] !== 'tour') return null;
  if ('find' in data || 'act' in data) return null;
  if (data.ready === true) return { ready: true };
  if (!finite(data.ask)) return null;
  const heard: { ask: number; box?: TourBox | null; done?: true; problem?: string } = { ask: data.ask };
  if ('box' in data) {
    const box = data.box;
    heard.box = plain(box) && finite(box.x) && finite(box.y) && finite(box.width) && finite(box.height) ? { x: box.x, y: box.y, width: box.width, height: box.height } : null;
  }
  if (data.done === true) heard.done = true;
  if (typeof data.problem === 'string') heard.problem = data.problem.slice(0, 300);
  return heard;
}

/** Where a box in the page stands on the host's screen, the page drawn at `at` (the frame's content box). */
export const onHost = (box: TourBox, at: { x: number; y: number }): TourBox => ({ x: box.x + at.x, y: box.y + at.y, width: box.width, height: box.height });

/**
 * Where the card goes beside a lit box in a room `width` by `height`: below it where it fits, else above, else to its
 * side, else in the middle; never outside the room. `card` is the card's size.
 */
export function cardBeside(box: TourBox | null, card: { width: number; height: number }, width: number, height: number, gap = 14): { x: number; y: number; side: 'below' | 'above' | 'right' | 'left' | 'middle' } {
  const inside = (x: number, y: number) => ({ x: Math.max(8, Math.min(width - card.width - 8, x)), y: Math.max(8, Math.min(height - card.height - 8, y)) });
  if (!box) return { ...inside((width - card.width) / 2, (height - card.height) / 2), side: 'middle' };
  const across = box.x + box.width / 2 - card.width / 2;
  if (box.y + box.height + gap + card.height <= height - 8) return { ...inside(across, box.y + box.height + gap), side: 'below' };
  if (box.y - gap - card.height >= 8) return { ...inside(across, box.y - gap - card.height), side: 'above' };
  const down = box.y + box.height / 2 - card.height / 2;
  if (box.x + box.width + gap + card.width <= width - 8) return { ...inside(box.x + box.width + gap, down), side: 'right' };
  if (box.x - gap - card.width >= 8) return { ...inside(box.x - gap - card.width, down), side: 'left' };
  return { ...inside((width - card.width) / 2, (height - card.height) / 2), side: 'middle' };
}
