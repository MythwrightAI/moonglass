// A path of steps laid out (decision 0139, gap 169), pure: where something has been, where it is and where it is
// expected to go, one box under the next down a line, the words on the line into each, and the steps off the line
// (branches) beside the box they leave, or under it a little in where the width is narrow. Mythwright's card path
// (`cardpath.ts` in its client) is the contract: boxes 44 px tall at the usual size and 13 more for a line said under
// them, the line 18 or 28 px in from the edge, a box on it 52% of the width (at most 260) and a branch beside it in what
// is left (at most 220), 48 px between; below 440 px every branch under its box, 22 px in.

/** A step as the app hands it. */
export interface PathStep {
  id: string;
  title: string;
  /** `past` is drawn solid, `now` marked, `ahead` dashed; `fold` stands for steps not shown. */
  tense: 'past' | 'now' | 'ahead' | 'fold';
  /** At the title's right (how long it was there). */
  right?: string;
  /** The line under the title. */
  sub?: string;
  /** Words after the sub, bold, in a tone (how it ended). */
  mark?: string;
  tone?: 'good' | 'error' | 'info';
  /** A line more under the rest (what is being done there). */
  said?: string;
  /** The words on the line into it from the step before. */
  into?: string;
  /** Something is under way there: drawn with a pulse. */
  live?: boolean;
  /** Everything it says, for whoever hears it; its title and sub where not given. */
  full?: string;
  /** Steps off the line that follow it, each with the words of when. */
  branches?: readonly PathBranch[];
}

/** A step off the line, always ahead. */
export interface PathBranch {
  id: string;
  title: string;
  sub?: string;
  when?: string;
  full?: string;
}

/** A box laid out: the step, where it stands, and whether it is a branch. */
export interface PathBox {
  step: PathStep;
  branch: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A line between boxes, as an SVG path, and the words beside it. */
export interface PathLine {
  key: string;
  d: string;
  dashed: boolean;
  label: string[];
  lx: number;
  ly: number;
}

export interface PathLaid {
  width: number;
  height: number;
  boxes: PathBox[];
  lines: PathLine[];
  narrow: boolean;
  /** Where the room asked for stands, under the box asked for and its branches; only where the width is narrow. */
  room: { x: number; y: number; w: number } | null;
}

/** How tall a box is at the usual size, and how far apart things stand. */
export const PATH_BOX = 44;
const PAD = 2;
const GAP = 10;
/** Below this width every branch goes under the box it leaves. */
export const PATH_NARROW = 440;

/** How many letters of words in a font of `size` pixels fit in `width` pixels, near enough: a letter is about half a size wide. */
export function lettersIn(width: number, size: number): number {
  return Math.max(4, Math.floor(width / (size * 0.56)));
}

/** Words folded into at most `lines` lines `width` wide, at spaces, the last cut with an ellipsis where it does not fit. */
export function wrapWords(words: string, width: number, size: number, lines = 2): string[] {
  const most = lettersIn(width, size);
  const out: string[] = [];
  let line = '';
  const rest = words.split(/\s+/).filter(Boolean);
  while (rest.length) {
    const word = rest[0]!;
    const next = line ? `${line} ${word}` : word;
    if (next.length <= most || !line) {
      line = next;
      rest.shift();
      continue;
    }
    out.push(line);
    line = '';
    if (out.length === lines - 1) break;
  }
  const last = [line, ...rest].filter(Boolean).join(' ');
  if (last) out.push(last.length <= most ? last : `${last.slice(0, Math.max(1, most - 1)).trimEnd()}…`);
  return out.slice(0, lines);
}

/**
 * Where everything of a path stands in a drawing `width` wide at a size of words `size` (the look's `--mg-size`).
 * `room` asks for room `height` tall under the box of `id` (and its branches) where the width is narrow, the boxes after
 * it moved down by that and the line going on past it: where what that step opens is drawn in place.
 */
export function layPath(steps: readonly PathStep[], width: number, { size = 1, room = null }: { size?: number; room?: { id: string; height: number } | null } = {}): PathLaid {
  const narrow = width < PATH_NARROW;
  const boxH = Math.round(PATH_BOX * size);
  const [LINE, LABEL] = [13 * size, 11 * size];
  const inner = Math.max(120, width - PAD * 2);
  const mainW = narrow ? inner : Math.min(260, Math.floor(inner * 0.52));
  const branchW = narrow ? inner - 22 : Math.min(220, inner - mainW - 48);
  const branchX = narrow ? PAD + 22 : PAD + inner - branchW;
  const trunk = PAD + (narrow ? 10 : 18);
  const boxes: PathBox[] = [];
  const lines: PathLine[] = [];
  let roomAt: PathLaid['room'] = null;
  let y = PAD;
  // Where the box before ends, which the line to the next leaves from, past any branches under it.
  let left = PAD;
  steps.forEach((step, index) => {
    if (index > 0) {
      const before = steps[index - 1]!;
      const label = step.into ? wrapWords(step.into, mainW - (trunk - PAD) - 10, LABEL) : [];
      const top = y;
      y += Math.max(18, label.length * LINE + 10);
      lines.push({ key: `${before.id}>${step.id}`, d: `M${trunk} ${left}V${y}`, dashed: step.tense === 'ahead', label, lx: trunk + 8, ly: top + LINE - 1 + (y - top - label.length * LINE - 4) / 2 });
    }
    const box: PathBox = { step, branch: false, x: PAD, y, w: mainW, h: boxH + (step.said ? Math.round(LINE) : 0) };
    boxes.push(box);
    const bottom = y + box.h;
    left = bottom;
    const branches = step.branches ?? [];
    let at = narrow ? bottom + GAP : y;
    branches.forEach((one) => {
      const label = one.when ? wrapWords(one.when, branchW, LABEL) : [];
      const top = at + label.length * LINE + 4;
      boxes.push({ step: { id: one.id, title: one.title, sub: one.sub, full: one.full, tense: 'ahead' }, branch: true, x: branchX, y: top, w: branchW, h: boxH });
      const mid = top + boxH / 2;
      const d = narrow ? `M${trunk} ${bottom}V${mid}H${branchX}` : `M${PAD + mainW} ${y + box.h / 2}H${branchX - 18}V${mid}H${branchX}`;
      lines.push({ key: `${step.id}>${one.id}`, d, dashed: true, label, lx: branchX, ly: at + LINE - 2 });
      at = top + boxH + GAP;
    });
    y = Math.max(bottom, branches.length ? at - GAP : bottom);
    if (narrow && room && (step.id === room.id || branches.some((one) => one.id === room.id))) {
      roomAt = { x: branchX, y: y + GAP, w: branchW };
      y += GAP + Math.max(0, Math.ceil(room.height));
    }
  });
  return { width, height: y + PAD, boxes, lines, narrow, room: roomAt };
}
