// A guided tour of a page (moonglass-122, decision 0165): plain data, played step by step over a page, a part of it lit
// and the rest dimmed, a pointer gliding to it and pressing, words in a card beside it. Played over a page in a frame of
// no origin by messages (as its palette is, `framepalette.ts`): the frame's page says where a target is and performs a
// step; the host draws over the frame and never inside it. The protocol, in the host's word:
//
//   to the page    { <word>: 'tour' }                                    hello: answer { <word>: 'tour', ready: true }
//                  { <word>: 'tour', ask: <n>, find: <target> }          answer { <word>: 'tour', ask: <n>, box }
//                    with `open: { within? }`, what hides the target is opened first (decision 0229); where it is not
//                    found and `within` names a panel, the answer says its title as `panel`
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
  /** What is pointed at, and lit where `light` says nothing else; none for words alone in the middle. */
  target?: TourTarget;
  /**
   * What the step speaks of, lit apart from what it presses (moonglass-144): one thing or several, looked for again once
   * the step is done and what it opened has settled. Until any of it is there, the target is lit.
   */
  light?: TourTarget | TourTarget[];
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
  /** Waits on the person here even with Autoplay on. */
  hold?: boolean;
  /**
   * The panel that holds what the step points at, lights, drags to or waits for (decision 0229): for an app of the kit
   * a view's id. The page opens it; where none is said, the page finds the panel itself.
   */
  within?: string;
}

export interface Tour {
  steps: TourStep[];
  /** The least a step shows with Autoplay on, in milliseconds (`TOUR_PACE` where none is said); longer for more words. */
  pace?: number;
}

export const TOUR_PACE = 3000;
/** The most a step shows with Autoplay on, and what a word takes to read. */
export const TOUR_LONGEST = 20_000;
const WORD_MS = 260;
/** How long the page is given to answer the hello before it is refused, and to wait for a state. */
export const TOUR_HELLO_MS = 2000;
export const TOUR_WAIT_MS = 10000;
/** How long what a step opened is given to settle before it is lit as it stands. */
export const TOUR_SETTLE_MS = 2000;
const MOST_STEPS = 60;
const MOST_LIT = 6;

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
    if (said.light !== undefined) {
      const lit = Array.isArray(said.light) ? said.light : [said.light];
      if (!lit.length || lit.length > MOST_LIT) throw new Error(`${name}'s "light" is one thing or up to ${MOST_LIT}; it was ${lit.length}.`);
      const read = lit.map((one) => targetOf(one, `${name}'s light`));
      step.light = Array.isArray(said.light) ? read : read[0]!;
    }
    if (does !== 'point') step.do = does as TourDo;
    if (typeof said.says === 'string' && said.says.trim()) step.says = said.says.trim().slice(0, 400);
    if (said.hold === true) step.hold = true;
    if (said.within !== undefined) {
      if (typeof said.within !== 'string' || !said.within.trim() || said.within.length > 100) throw new Error(`${name}'s "within" is the name of the panel that holds it, such as a view's id.`);
      step.within = said.within.trim();
    }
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

/** How a tour being played stands: the step it is at, whether Autoplay is on (it goes on by itself), and how it ended. */
export interface TourState {
  at: number;
  playing: boolean;
  ended: { how: 'done' | 'left'; step: number } | null;
}

/** Begun at its first step, where it waits for Next (decision 0178); with `auto`, Autoplay is on from the start. */
export const tourBegun = (auto = false): TourState => ({ at: 0, playing: auto, ended: null });

/** On to the next step; past the last, the tour is done there. */
export function tourNext(tour: Tour, state: TourState): TourState {
  if (state.ended) return state;
  if (state.at >= tour.steps.length - 1) return { ...state, ended: { how: 'done', step: state.at } };
  return { ...state, at: state.at + 1 };
}

/** Back a step; at the first, it stays. */
export const tourBack = (state: TourState): TourState => (state.ended || state.at === 0 ? state : { ...state, at: state.at - 1 });

/** Autoplay turned on or off, at the step it is at. */
export const tourAuto = (state: TourState, on: boolean): TourState => (state.ended || state.playing === on ? state : { ...state, playing: on });

/** Left at the step it is at. */
export const tourLeave = (state: TourState): TourState => (state.ended ? state : { ...state, ended: { how: 'left', step: state.at } });

/** How long a step shows with Autoplay on: as long as its words take to read, and no less than the tour's pace. */
export function tourShows(tour: Tour, at: number): number {
  const step = tour.steps[at];
  const words = `${step?.title ?? ''} ${step?.says ?? ''}`.split(/\s+/).filter(Boolean).length;
  return Math.min(Math.max(TOUR_LONGEST, tour.pace ?? 0), Math.max(tour.pace ?? TOUR_PACE, 1200 + words * WORD_MS));
}

/** Whether the step goes on by itself: only with Autoplay on, and never where it holds for the person. */
export const goesOn = (tour: Tour, state: TourState): boolean => !state.ended && state.playing && !tour.steps[state.at]?.hold;

/** The count a card says: "2 of 6". */
export const tourCount = (tour: Tour, state: TourState): string => `${Math.min(state.at, tour.steps.length - 1) + 1} of ${tour.steps.length}`;

/** The hello a host says to the page. */
export const tourHello = (word: string): Record<string, unknown> => ({ [word]: 'tour' });
/**
 * A host asks where a target is; with `open`, the page first opens what hides it (its panel `within`, where named). A
 * page with an older side does not know `open` and only looks.
 */
export const tourFind = (word: string, ask: number, target: TourTarget, open?: { within?: string }): Record<string, unknown> => ({
  [word]: 'tour',
  ask,
  find: target,
  ...(open ? { open: open.within === undefined ? {} : { within: open.within } } : {}),
});
/** A host asks the page to do a step. */
export const tourAct = (word: string, ask: number, step: TourStep): Record<string, unknown> => ({ [word]: 'tour', ask, act: step });

/** What the page said, in the word: ready, or an answer to an ask with its box, done or problem; `null` for anything else. */
export type TourHeard = { ready: true } | { ask: number; box?: TourBox | null; panel?: string; done?: true; problem?: string } | null;

export function tourHeard(data: unknown, word: string): TourHeard {
  if (!plain(data) || data[word] !== 'tour') return null;
  if ('find' in data || 'act' in data) return null;
  if (data.ready === true) return { ready: true };
  if (!finite(data.ask)) return null;
  const heard: { ask: number; box?: TourBox | null; panel?: string; done?: true; problem?: string } = { ask: data.ask };
  if (typeof data.panel === 'string') heard.panel = data.panel.slice(0, 120);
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

/** What a step lights: its `light`, else its target; none for words alone. */
export function tourLights(step: TourStep): TourTarget[] {
  if (step.light !== undefined) return Array.isArray(step.light) ? step.light : [step.light];
  return step.target === undefined ? [] : [step.target];
}

/** Whether two readings of where the lit things stand are the same, to the pixel: what opened has settled. */
export function sameBoxes(a: readonly TourBox[], b: readonly TourBox[]): boolean {
  return a.length === b.length && a.every((one, i) => (['x', 'y', 'width', 'height'] as const).every((k) => Math.abs(one[k] - b[i]![k]) < 1));
}

/** How much of one box another covers, in square pixels. */
const covered = (a: TourBox, b: TourBox): number => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

/** The top of a lit thing, where its heading is: never covered while there is anywhere else to stand. */
export const headingOf = (box: TourBox): TourBox => ({ x: box.x, y: box.y, width: box.width, height: Math.min(48, box.height / 3) });

/**
 * Where the card goes beside what is lit in a room `width` by `height`: below all of it where it fits, else above, else to
 * its side; else (`over`) where it covers the least of it and none of its headings; in the middle with nothing lit. Never
 * outside the room. `card` is the card's size.
 */
export function cardBeside(lit: TourBox | readonly TourBox[] | null, card: { width: number; height: number }, width: number, height: number, gap = 14): { x: number; y: number; side: 'below' | 'above' | 'right' | 'left' | 'over' | 'middle' } {
  const boxes = lit === null ? [] : Array.isArray(lit) ? (lit as readonly TourBox[]) : [lit as TourBox];
  const inside = (x: number, y: number) => ({ x: Math.max(8, Math.min(width - card.width - 8, x)), y: Math.max(8, Math.min(height - card.height - 8, y)) });
  if (!boxes.length) return { ...inside((width - card.width) / 2, (height - card.height) / 2), side: 'middle' };
  const [left, top] = [Math.min(...boxes.map((one) => one.x)), Math.min(...boxes.map((one) => one.y))];
  const [right, foot] = [Math.max(...boxes.map((one) => one.x + one.width)), Math.max(...boxes.map((one) => one.y + one.height))];
  const [across, down] = [(left + right) / 2 - card.width / 2, (top + foot) / 2 - card.height / 2];
  if (foot + gap + card.height <= height - 8) return { ...inside(across, foot + gap), side: 'below' };
  if (top - gap - card.height >= 8) return { ...inside(across, top - gap - card.height), side: 'above' };
  if (right + gap + card.width <= width - 8) return { ...inside(right + gap, down), side: 'right' };
  if (left - gap - card.width >= 8) return { ...inside(left - gap - card.width, down), side: 'left' };
  // No side of all of it has room: every place along the room's edges and beside each lit thing, the least covered first,
  // a heading counted as far more than all the rest; of two alike, the nearer the foot.
  const xs = [8, width - card.width - 8, across, ...boxes.flatMap((one) => [one.x + one.width + gap, one.x - gap - card.width])];
  const ys = [height - card.height - 8, 8, down, ...boxes.flatMap((one) => [one.y + one.height + gap, one.y - gap - card.height])];
  let best = { x: 0, y: 0, cost: Infinity };
  for (const wantedY of ys) {
    for (const wantedX of xs) {
      const { x, y } = inside(wantedX, wantedY);
      const at = { x, y, width: card.width, height: card.height };
      const cost = boxes.reduce((sum, one) => sum + covered(at, one) + 1000 * covered(at, headingOf(one)), 0) - y / 1000;
      if (cost < best.cost - 1e-6) best = { x, y, cost };
    }
  }
  return { x: best.x, y: best.y, side: 'over' };
}
