// Where the words on a diagram's arrows stand (moonglass-326). They stand at their arrow's middle, as they always did, wherever nothing
// is met there. Words that would meet something get room first: they are laid in the gap between two layers, made as wide as they need.
// Then each goes to the nearest place on its own arrow where it is clear, so nobody reads it as another arrow's.
// All of it is worked out along the layers' direction (`deep`) and across it (`along`), whichever way the diagram goes.

/** At an angle a rear corner of an arrowhead can reach hypot(12, 6) px from the tip. Allow 2 px more for the outline of the words. */
export const HEAD = 16;
/** The least between words and what is beside them, and how far apart words that have to move are put where there is room. */
const PAD = 4;
const APART = 12;

/** A box or words: its middle, and its size both ways. */
export interface Block {
  deep: number;
  along: number;
  depth: number;
  breadth: number;
}

/** A link through the layers, forward: where it is at each, and how deep the box at either end is (a point between has no size). */
export interface WordLink {
  through: readonly { layer: number; along: number; depth: number }[];
  /** How far it bows aside, to its side of the direction. */
  bow: number;
  /** Its arrow arrives at the first of `through`, not the last. */
  turned: boolean;
  words: { depth: number; breadth: number } | null;
}

export interface PlacedWords {
  /** The room after each layer. */
  gaps: number[];
  /** Where each link's words stand, `deep` counted from the start of the first layer. */
  at: (readonly [deep: number, along: number] | null)[];
}

/** `depths` is how deep each layer is, `boxes` the things in them, and `gap` the room between layers where nothing asks for more. */
export function placeWords(depths: readonly number[], boxes: readonly { layer: number; along: number; depth: number; breadth: number }[], links: readonly WordLink[], gap: number): PlacedWords {
  const same = depths.map(() => gap);
  if (!links.some((one) => one.words)) return { gaps: same, at: links.map(() => null) };
  const first = scene(depths, boxes, links, same);
  // Words at a bend stand in a layer. Those that are clear there stay, whatever room the gaps get: more room only takes the rest further off.
  const staying = new Map<number, Block>();
  for (const [index, { through, words }] of links.entries()) {
    if (!words || through.length % 2 === 0) continue;
    const bend = through[(through.length - 1) / 2]!;
    const block = { deep: first.lines[index]![(through.length - 1) / 2]![0], along: bend.along, ...words };
    const over = (words.depth - depths[bend.layer]!) / 2;
    if (over <= gap - HEAD && first.fixed.every((one) => clear(block, one, PAD)) && [...staying.values()].every((one) => clear(block, one, PAD))) staying.set(index, block);
  }
  const gaps: Caption[][] = depths.map(() => []);
  const captions = new Map<number, Caption>();
  for (const [index, link] of links.entries()) {
    if (!link.words || staying.has(index)) continue;
    // Its middle stretch, the earlier of the two in a tie.
    const from = link.through[Math.floor((link.through.length - 2) / 2)]!;
    const to = link.through[Math.floor((link.through.length - 2) / 2) + 1]!;
    const caption = captionOf(link.words, from, to, depths, link.bow);
    captions.set(index, caption);
    gaps[from.layer]!.push(caption);
  }
  const rooms = depths.map((depth, at) => {
    // What stays in the layer on either side may reach into the gap.
    const beside = [...staying].flatMap(([index, block]) => {
      const { layer } = links[index]!.through[(links[index]!.through.length - 1) / 2]!;
      const over = (block.depth - depths[layer]!) / 2;
      if (over <= 0 || (layer !== at && layer !== at + 1)) return [];
      return [{ block, over, deep: (room: number) => (layer === at ? -depth / 2 : room + depths[layer]! / 2) }];
    });
    const arrives = (layer: number, turned: boolean) => links.some((one) => one.turned === turned && (turned ? one.through[0]! : one.through.at(-1)!).layer === layer);
    return roomFor(gaps[at]!, beside, arrives(at, true) ? HEAD : PAD, arrives(at + 1, false) ? HEAD : PAD, gap);
  });
  const drawn = scene(depths, boxes, links, rooms);
  const at = links.map((link, index): Block | null => {
    if (!link.words) return null;
    const middle = (link.through.length - 1) / 2;
    if (staying.has(index)) return { ...staying.get(index)!, deep: drawn.starts[link.through[middle]!.layer]! + depths[link.through[middle]!.layer]! / 2 };
    const { layer } = link.through[Math.floor((link.through.length - 2) / 2)]!;
    const { deep, along, depth, breadth } = captions.get(index)!;
    return { deep: drawn.starts[layer]! + depths[layer]! + deep, along, depth, breadth };
  });
  const pieces = drawn.lines.flatMap((line, of) => line.slice(1).map((to, i): Piece => ({ of, from: line[i]!, to })));
  // Every one is clear now. Each in turn goes to a better place, clear of all the others where they stand, until none moves.
  for (let pass = 0; pass < 8; pass += 1) {
    let moved = false;
    for (const [index, now] of at.entries()) {
      if (!now) continue;
      const others = at.filter((one, k): one is Block => one !== null && k !== index);
      const place = better(now, drawn.lines[index]!, drawn.fixed, others, pieces, index);
      if (Math.abs(place.deep - now.deep) + Math.abs(place.along - now.along) < 1e-6) continue;
      at[index] = place;
      moved = true;
    }
    if (!moved) break;
  }
  return { gaps: rooms, at: at.map((one) => one && [one.deep, one.along]) };
}

type Point = readonly [deep: number, along: number];

/** A straight piece of a link's line. */
interface Piece {
  of: number;
  from: Point;
  to: Point;
}

/** The boxes, the arrowheads and the lines, with this much room after each layer. */
function scene(depths: readonly number[], boxes: readonly { layer: number; along: number; depth: number; breadth: number }[], links: readonly WordLink[], gaps: readonly number[]) {
  const starts: number[] = [];
  let deep = 0;
  for (const [at, depth] of depths.entries()) {
    starts.push(deep);
    deep += depth + gaps[at]!;
  }
  const middle = (layer: number) => starts[layer]! + depths[layer]! / 2;
  const lines = links.map(({ through, bow }): Point[] => {
    const line = through.map((one, at): Point => [middle(one.layer) + (at === 0 ? one.depth / 2 : at === through.length - 1 ? -one.depth / 2 : 0), one.along]);
    if (!bow) return line;
    const [a, b] = [line[0]!, line.at(-1)!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [a, [(a[0] + b[0]) / 2 - ((b[1] - a[1]) / long) * bow, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / long) * bow], b];
  });
  const fixed: Block[] = boxes.map((one) => ({ deep: middle(one.layer), along: one.along, depth: one.depth, breadth: one.breadth }));
  // An arrowhead, whatever its slant: as far back from its tip as it can reach, and as far aside. Its room is in HEAD already.
  for (const [index, { turned }] of links.entries()) {
    const tip = turned ? lines[index]![0]! : lines[index]!.at(-1)!;
    fixed.push({ deep: tip[0] + (turned ? 1 : -1) * (HEAD / 2 - PAD / 2), along: tip[1], depth: HEAD - PAD, breadth: 2 * (HEAD - PAD) });
  }
  return { starts, lines, fixed };
}

/** Whether two blocks stand at least `apart` from each other, one way or the other. */
function clear(a: Block, b: Block, apart: number): boolean {
  return Math.abs(a.deep - b.deep) >= (a.depth + b.depth) / 2 + apart - 1e-6 || Math.abs(a.along - b.along) >= (a.breadth + b.breadth) / 2 + apart - 1e-6;
}

/** A stretch of an arrow, its ends counted along it from where it leaves. */
type Stretch = readonly [from: number, to: number];

/** A straight piece of the arrow whose words are placed: how long it is, and how much of the arrow comes before it. */
interface Own {
  from: Point;
  to: Point;
  long: number;
  before: number;
}

/**
 * Where on this piece words are too near to something, given for each way it is measured how far off the piece's two ends are and how near is
 * too near. All of it is straight, so it is one stretch or none. One that holds an end of the piece goes a hair past it, into the next.
 */
function within({ long, before }: Own, ways: readonly (readonly [first: number, last: number, near: number])[]): Stretch | null {
  let [from, to] = [0, 1];
  for (const [first, last, near] of ways) {
    const way = last - first;
    if (Math.abs(way) < 1e-9) {
      if (Math.abs(first) >= near) return null;
      continue;
    }
    const [one, two] = [(-near - first) / way, (near - first) / way];
    from = Math.max(from, Math.min(one, two));
    to = Math.min(to, Math.max(one, two));
    if (from >= to) return null;
  }
  return [before + from * long - (from === 0 ? 1e-6 : 0), before + to * long + (to === 1 ? 1e-6 : 0)];
}

/** Whether a straight piece of an arrow stays further than this from a middle, one way or the other, all along. */
function past({ from, to }: Own, deep: number, along: number, byDeep: number, byAlong: number): boolean {
  return Math.min(from[0], to[0]) >= deep + byDeep || Math.max(from[0], to[0]) <= deep - byDeep
    || Math.min(from[1], to[1]) >= along + byAlong || Math.max(from[1], to[1]) <= along - byAlong;
}

/** Where words of this size are nearer than `apart` to a block, along the whole arrow. */
function nearTo(own: readonly Own[], words: Block, one: Block, apart: number): Stretch[] {
  const [byDeep, byAlong] = [(words.depth + one.depth) / 2 + apart - 0.01, (words.breadth + one.breadth) / 2 + apart - 0.01];
  const met: Stretch[] = [];
  for (const piece of own) {
    if (past(piece, one.deep, one.along, byDeep, byAlong)) continue;
    const { from, to } = piece;
    const stretch = within(piece, [[from[0] - one.deep, to[0] - one.deep, byDeep], [from[1] - one.along, to[1] - one.along, byAlong]]);
    if (stretch) met.push(stretch);
  }
  return met;
}

/** Where a piece of another arrow passes under words of this size: both reach over it, and the line itself runs through them. One that only grazes a corner does not. */
function crossed(own: readonly Own[], { depth, breadth }: Block, { from: a, to: b }: Piece): Stretch[] {
  const words = { depth: depth - 0.02, breadth: breadth - 0.02 };
  const [deep, along] = [b[0] - a[0], b[1] - a[1]];
  const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
  const [byDeep, byAlong] = [(words.depth + Math.abs(deep)) / 2, (words.breadth + Math.abs(along)) / 2];
  const side = (at: Point) => deep * (at[1] - a[1]) - along * (at[0] - a[0]);
  const met: Stretch[] = [];
  for (const piece of own) {
    if (past(piece, middle[0], middle[1], byDeep, byAlong)) continue;
    const { from, to } = piece;
    const stretch = within(piece, [
      [from[0] - middle[0], to[0] - middle[0], byDeep],
      [from[1] - middle[1], to[1] - middle[1], byAlong],
      [side(from), side(to), (Math.abs(deep) * words.breadth + Math.abs(along) * words.depth) / 2],
    ]);
    if (stretch) met.push(stretch);
  }
  return met;
}

/** The place nearest to `middle` that none of these stretches holds, or null where they hold the whole arrow. */
function nearest(middle: number, whole: number, taken: readonly Stretch[]): number | null {
  let [from, to] = [middle, middle];
  // Out past every stretch that holds either end of what is held so far, until none does: a few rounds, however many there are.
  for (let grew = true; grew;) {
    grew = false;
    for (const [first, last] of taken) {
      if (first < to && last > to) [to, grew] = [last, true];
      if (last > from && first < from) [from, grew] = [first, true];
    }
  }
  if (from < 0 && to > whole) return null;
  if (from < 0 || to > whole) return from < 0 ? to : from;
  return middle - from <= to - middle ? from : to;
}

/**
 * The best place for words that stand at `now`, on their own arrow: its middle where that is clear and no other arrow passes under them, else
 * the nearest place that is so, well apart from other words where that is little further. Where another arrow passes under them everywhere, its
 * middle, if that is clear, or the nearest place that is.
 */
function better(now: Block, line: readonly Point[], fixed: readonly Block[], others: readonly Block[], pieces: readonly Piece[], index: number): Block {
  const own: Own[] = [];
  let whole = 0;
  for (let i = 1; i < line.length; i += 1) {
    const [from, to] = [line[i - 1]!, line[i]!];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    own.push({ from, to, long, before: whole });
    whole += long;
  }
  // The middle as it always was: the middle point where the line has one, else halfway along its middle stretch.
  const half = own[Math.floor((line.length - 1) / 2)]!;
  const middle = half.before + (line.length % 2 === 0 ? half.long / 2 : 0);
  const [first, last] = [0, 1].map((way) => [Math.min(...line.map((one) => one[way]!)), Math.max(...line.map((one) => one[way]!))] as const) as [Stretch, Stretch];
  const all: Block = { deep: (first[0] + first[1]) / 2, depth: first[1] - first[0] + now.depth, along: (last[0] + last[1]) / 2, breadth: last[1] - last[0] + now.breadth };
  const beside = others.filter((one) => !clear(all, one, APART));
  const met = [...fixed.filter((one) => !clear(all, one, PAD)), ...beside].flatMap((one) => nearTo(own, now, one, PAD));
  const clearing = nearest(middle, whole, met);
  if (clearing === null) return now;
  for (const one of pieces) {
    const { of, from, to } = one;
    if (of !== index && Math.min(from[0], to[0]) < all.deep + all.depth / 2 && Math.max(from[0], to[0]) > all.deep - all.depth / 2
      && Math.min(from[1], to[1]) < all.along + all.breadth / 2 && Math.max(from[1], to[1]) > all.along - all.breadth / 2) met.push(...crossed(own, now, one));
  }
  let far = nearest(middle, whole, met);
  // Only words that have to move go well apart: at their middle, just clear is clear.
  if (far !== null && Math.abs(far - middle) > 0.01) {
    const apart = nearest(middle, whole, [...met, ...beside.flatMap((one) => nearTo(own, now, one, APART))]);
    if (apart !== null && Math.abs(apart - middle) <= Math.abs(far - middle) + 2 * APART) far = apart;
  }
  far ??= clearing;
  const { from, to, long, before } = own.find((one) => far <= one.before + one.long) ?? own.at(-1)!;
  const share = long ? Math.min((far - before) / long, 1) : 0;
  return { ...now, deep: from[0] + (to[0] - from[0]) * share, along: from[1] + (to[1] - from[1]) * share };
}

interface Caption {
  depth: number;
  breadth: number;
  deep: number;
  along: number;
  preferred(room: number): number;
  position(x: number, room: number): number;
}

/** Words on the stretch of a link between two layers, `deep` counted from where the gap begins. */
function captionOf(words: { depth: number; breadth: number }, from: WordLink['through'][number], to: WordLink['through'][number], depths: readonly number[], bow: number): Caption {
  const left = (depths[from.layer]! - from.depth) / 2;
  const right = (depths[to.layer]! - to.depth) / 2;
  const y = from.along, rise = to.along - y;
  const offset = (span: number) => bow / Math.hypot(span, rise);
  return {
    ...words, deep: 0, along: 0,
    preferred(room) {
      const span = left + room + right;
      return span / 2 - left - rise * offset(span);
    },
    // Interpolate on the actual stretch, including the inset of a smaller box
    // from the layer's rim and the bend of a parallel link.
    position(x, room) {
      const span = left + room + right;
      if (!bow) return y + rise * ((x + left) / span);
      const bend = span / 2 - rise * offset(span);
      const high = rise / 2 + span * offset(span);
      return x + left <= bend ? y + high * ((x + left) / bend)
        : y + rise - (rise - high) * ((span - x - left) / (span - bend));
    },
  };
}

/** The room a gap needs for these words, which are put in it. Try the middle first, then slide along the link. Retry from the rim so a
 * centred label cannot waste room on both sides. At worst each gets a strip. */
function roomFor(words: Caption[], beside: readonly { block: Block; over: number; deep(room: number): number }[], before: number, after: number, gap: number): number {
  words.sort((a, b) => b.depth - a.depth);
  const fit = (room: number, centred: boolean) => {
    const previous: Block[] = beside.map(({ block, deep }) => ({ ...block, deep: deep(room) }));
    for (const word of words) {
      const first = before + word.depth / 2;
      const last = room - after - word.depth / 2;
      const candidates = [first, last];
      for (const other of previous) {
        const distance = (other.depth + word.depth) / 2 + PAD;
        candidates.push(other.deep - distance, other.deep + distance);
      }
      if (centred) {
        candidates.push(room / 2);
        candidates.sort((a, b) => Math.abs(a - room / 2) - Math.abs(b - room / 2));
        candidates.unshift(word.preferred(room));
      } else candidates.sort((a, b) => a - b);
      const found = candidates.some((x) => {
        if (x < first - 1e-6 || x > last + 1e-6) return false;
        const y = word.position(x, room);
        if (!previous.every((other) => clear({ ...word, deep: x, along: y }, other, PAD))) return false;
        word.deep = x;
        word.along = y;
        return true;
      });
      if (!found) return false;
      previous.push(word);
    }
    return true;
  };
  const fits = (room: number) => fit(room, true) || fit(room, false);
  let room = Math.max(gap, words.length ? words[0]!.depth + before + after : 0);
  if (fits(room)) return room;
  // Bound the retries even for very long text. A strip per label always fits
  // when packed from the rim. Narrow the first successful gap to within a pixel.
  const limit = [...words.map((word) => word.depth + PAD), ...beside.map(({ over }) => over + PAD)].reduce((sum, one) => sum + one, before + after - PAD);
  let low = room;
  while (room < limit) {
    room = Math.min(limit, room * 1.25);
    if (fits(room)) break;
    low = room;
  }
  while (room - low > 1) {
    const mid = (room + low) / 2;
    if (fits(mid)) room = mid;
    else low = mid;
  }
  fits(room);
  return room;
}
