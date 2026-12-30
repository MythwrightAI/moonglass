// A graph drawn flat on a canvas (decision 0032), one frame: its links as lines (dashed, or with an arrowhead at `to`,
// where a link says so), its things as small squares beside their labels (the usual), as Mythwright's graph draws them
// (gap 65), round dots sized by their links with their titles under them on the stage's ground, or as boxes (decision
// 0222) where there is room, dots where not. What is pointed at or chosen is lit with its neighbours, the rest quiet
// unless the app keeps it lit (`rest`, decision 0227).
// Only what reaches the stage, or a margin round it, is drawn (decision 0224), and a thing that stands for many is a
// round mark with the number in it. `graph.tsx` asks for a frame in the app's frames; nothing here keeps state of its own.

import type { GraphLink, GraphNode, GraphView, Point } from '../core/graph.ts';
import { dotRadius, labelsPlaced, onScreen } from '../core/graph.ts';
import type { Box, BoxSize, Shape } from '../core/graphboxes.ts';
import { BESIDE_DOT, BESIDE_MOST, besidePlace, BOX, gridOf, lineBetween } from '../core/graphboxes.ts';
import { crosses, manyRadius, reaches, SIGHT } from '../core/graphsight.ts';
import { leastWords } from './scale.ts';

export interface GraphPaint {
  alpha?: ReadonlyMap<string, number>;
  phase?: number;
  nodes: readonly GraphNode[];
  links: readonly GraphLink[];
  places: ReadonlyMap<string, Point>;
  view: GraphView;
  shown: ReadonlySet<string>;
  neighbours: ReadonlyMap<string, ReadonlySet<string>>;
  hover: string | null;
  chosen: string | null;
  /** What is not lit while one thing is chosen or pointed at: quiet (the usual), or as with nothing chosen. */
  rest?: 'quiet' | 'lit';
  /** The line pointed at, where lines may be pressed: lit as the lines of a chosen thing are. */
  overLink?: GraphLink | null;
  colour: (kind: string) => string;
  marks: 'squares' | 'dots' | 'boxes';
  titles: 'beside' | 'under';
  /** The look's ink for lines and words, its quieter ink for titles, and the stage's ground (titles are edged in it). */
  ink: string;
  dim: string;
  ground: string;
  /** The things that are boxes, each with its size, and how a box is drawn (`marks="boxes"`). */
  boxes?: ReadonlyMap<string, BoxSize>;
  box?: { ground: string; line: string; radius: number; title: string; second: string };
  /**
   * The things that stand off their places (`node.beside`, decision 0230), boxes or dots just now, so that each has a
   * dot of one size. Empty, or not said, where marks are not boxes.
   */
  stoodOff?: ReadonlySet<string>;
  /** A box's picture, a canvas of the picture's room at the stage's ratio; null where there is none to lay down yet. */
  picture?: (node: GraphNode, box: Box) => HTMLCanvasElement | null;
  /** How many each thing that stands for many stands for. */
  many?: ReadonlyMap<string, number>;
  /** How far round the stage a thing is still drawn; `SIGHT` where not said (a check draws all with `Infinity`). */
  margin?: number;
}

/** What a mark's size goes by. */
type Marked = Pick<GraphPaint, 'marks' | 'neighbours' | 'chosen' | 'view' | 'many' | 'stoodOff'>;

/**
 * A thing's mark's radius on the canvas: a square's half side, or a dot's by its links, or by how many it stands for;
 * one size for the dot of a thing that stands off its place.
 */
export function markRadius(paint: Marked, id: string): number {
  const many = paint.many?.get(id);
  if (many !== undefined) return manyRadius(many);
  if (paint.stoodOff?.has(id)) return BESIDE_DOT;
  if (paint.marks !== 'squares') return dotRadius(paint.neighbours.get(id)?.size ?? 0, paint.view.down ?? paint.view.scale);
  return id === paint.chosen ? 6 : 4;
}

/** A thing's mark's outline, for where a line meets it. */
function shapeOf(paint: Marked & Pick<GraphPaint, 'boxes'>, id: string): Shape {
  const box = paint.boxes?.get(id);
  if (box) return box;
  const r = markRadius(paint, id);
  return paint.marks === 'squares' && !paint.many?.has(id) ? { width: r * 2, height: r * 2 } : { radius: r };
}

/**
 * Where a thing's lines meet it, its place being at `place`: its mark there, or, for a box that stands off its place
 * with no dot left there, the box where it stands.
 */
function lineEnd(paint: Parameters<typeof shapeOf>[0], id: string, place: Point): { at: Point; shape: Shape } {
  const box = paint.boxes?.get(id);
  if (!box?.beside) return { at: place, shape: shapeOf(paint, id) };
  const radius = markRadius(paint, id);
  const stands = besidePlace(place, box.beside, box, radius);
  return stands.stem ? { at: place, shape: { radius } } : { at: stands, shape: box };
}

/**
 * A link's line on the canvas, between `a` and `b` (its things' places): from edge to edge where the things are boxes
 * (from dot to dot where those stand beside their places), else from middle to middle but for an arrowhead's end, which
 * stands at the edge of the mark it points at.
 */
export function linkLine(paint: Marked & Pick<GraphPaint, 'boxes'>, link: GraphLink, a: Point, b: Point): { from: Point; to: Point; arrow: boolean; hidden: boolean } {
  const boxed = paint.marks === 'boxes';
  if (!boxed && !link.arrow) return { from: a, to: b, arrow: false, hidden: false };
  const one = lineEnd(paint, link.from, a);
  const other = lineEnd(paint, link.to, b);
  const edges = lineBetween(one.at, one.shape, other.at, other.shape);
  return { from: boxed ? edges.from : a, to: boxed || (link.arrow && !edges.touching) ? edges.to : b, arrow: !!link.arrow && !edges.touching, hidden: boxed && edges.touching };
}

/** The colour of a box's edge, which its stem has too. */
const edgeOf = (paint: GraphPaint, id: string) => (id === paint.chosen ? paint.ink : id === paint.hover ? paint.dim : paint.box!.line);

/** How strong what is drawn of a box is, but for its ground: fading with its thing, and quiet where not lit. */
const quietOf = (paint: GraphPaint, id: string, dimmed: Set<string> | null) => (paint.alpha?.get(id) ?? 1) * (dimmed && !dimmed.has(id) ? 0.35 : 1);

/** The stems of the boxes that stand beside their places, under every dot. */
function paintStems(g: CanvasRenderingContext2D, width: number, height: number, paint: GraphPaint, dimmed: Set<string> | null, at: (id: string) => Point): void {
  for (const node of paint.nodes) {
    const size = paint.boxes!.get(node.id);
    if (!size?.beside || !paint.shown.has(node.id) || !paint.places.has(node.id)) continue;
    const p = at(node.id);
    if (!crosses(p, p, width, height, (paint.margin ?? SIGHT) + BESIDE_MOST)) continue;
    const { stem } = besidePlace(p, size.beside, size, markRadius(paint, node.id));
    if (!stem || !crosses(stem.from, stem.to, width, height, paint.margin ?? SIGHT)) continue;
    // An upright or level one stands on whole pixels, so that it is as sharp as the box's edge.
    const upright = stem.from.x === stem.to.x;
    const level = stem.from.y === stem.to.y;
    const on = (value: number, snap: boolean) => (snap ? Math.floor(value) + 0.5 : value);
    g.globalAlpha = quietOf(paint, node.id, dimmed);
    g.strokeStyle = edgeOf(paint, node.id);
    g.beginPath();
    g.moveTo(on(stem.from.x, upright), on(stem.from.y, level));
    g.lineTo(on(stem.to.x, upright), on(stem.to.y, level));
    g.stroke();
  }
  g.globalAlpha = 1;
}

const HEAD = { long: 9, half: 4.5 };
const DASH = [6, 4];

export function paintGraph(g: CanvasRenderingContext2D, width: number, height: number, ratio: number, paint: GraphPaint): void {
  const { places, view, shown, chosen, ink } = paint;
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, width, height);
  // A thing pointed at or chosen that is no longer there lights nothing and quiets nothing.
  const focus = [paint.hover, chosen].find((id) => id !== null && places.has(id)) ?? null;
  // `lit` says which are the focus and its neighbours: their lines are stronger and their titles served first.
  // `dimmed` is the same where the rest goes quiet, and null where nothing does.
  const lit = focus ? new Set([focus, ...(paint.neighbours.get(focus) ?? [])]) : null;
  const dimmed = paint.rest === 'lit' ? null : lit;
  const at = (id: string) => onScreen(places.get(id)!, view, width, height);
  const dots = paint.marks === 'dots';
  const boxed = paint.marks === 'boxes';
  const margin = paint.margin ?? SIGHT;
  g.lineWidth = 1;
  for (const link of paint.links) {
    if (!shown.has(link.from) || !shown.has(link.to) || !places.has(link.from) || !places.has(link.to)) continue;
    const start = at(link.from);
    const stop = at(link.to);
    // A box that keeps no dot takes its lines where it stands, which may reach the stage where its place's would not:
    // no further than a box may stand off, so no line is worked out to say whether it is near.
    if (!crosses(start, stop, width, height, paint.stoodOff?.size ? margin + BESIDE_MOST : margin)) continue;
    const over = paint.overLink?.from === link.from && paint.overLink.to === link.to;
    const on = over || (lit && lit.has(link.from) && lit.has(link.to) && (link.from === focus || link.to === focus));
    g.strokeStyle = ink;
    const strength = boxed ? (on ? 0.8 : dimmed ? 0.12 : 0.4) : dots ? (on ? 0.55 : dimmed ? 0.12 : 0.3) : on ? 0.75 : dimmed ? 0.06 : 0.18;
    const opacity = Math.min(paint.alpha?.get(link.from) ?? 1, paint.alpha?.get(link.to) ?? 1);
    g.globalAlpha = strength * opacity;
    const line = linkLine(paint, link, start, stop);
    if (line.hidden) continue;
    const a = line.from;
    const b = line.to;
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const way = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
    // The line stops at the foot of its arrowhead, so that it does not show through the tip.
    const short = line.arrow ? Math.min(HEAD.long - 1, length) : 0;
    if (link.dashed) g.setLineDash(DASH);
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(b.x - way.x * short, b.y - way.y * short);
    g.stroke();
    if (link.dashed) g.setLineDash([]);
    if (line.arrow) {
      g.globalAlpha = Math.min(1, strength * 2) * opacity;
      g.fillStyle = ink;
      const foot = { x: b.x - way.x * HEAD.long, y: b.y - way.y * HEAD.long };
      g.beginPath();
      g.moveTo(b.x, b.y);
      g.lineTo(foot.x - way.y * HEAD.half, foot.y + way.x * HEAD.half);
      g.lineTo(foot.x + way.y * HEAD.half, foot.y - way.x * HEAD.half);
      g.fill();
    }
    if (link.flow && paint.phase !== undefined) {
      g.globalAlpha = opacity * (dimmed && !on ? 0.25 : 0.9);
      g.fillStyle = ink;
      for (const t of [paint.phase, (paint.phase + 0.5) % 1]) {
        g.beginPath();
        g.arc(a.x + (b.x-a.x)*t, a.y + (b.y-a.y)*t, 2, 0, Math.PI*2);
        g.fill();
      }
    }
  }
  g.globalAlpha = 1;
  const order: { id: string; label: string; at: Point; r: number }[] = [];
  const boxes: { node: GraphNode; box: Box & BoxSize }[] = [];
  const rounds: Box[] = [];
  let manyFont = '';
  if (paint.stoodOff?.size && paint.boxes) paintStems(g, width, height, paint, dimmed, at);
  for (const node of paint.nodes) {
    if (!shown.has(node.id) || !places.has(node.id)) continue;
    const p = at(node.id);
    const size = paint.boxes?.get(node.id);
    if (size) {
      // Too far off for its box, however it stands from its place: nothing of it is worked out.
      const far = BESIDE_MOST + Math.max(size.width, size.height) / 2 + 2;
      if (size.beside && !reaches(p, { left: far, right: far, up: far, down: far }, width, height, margin)) continue;
      const radius = size.beside ? markRadius(paint, node.id) : 0;
      const stands = size.beside ? besidePlace(p, size.beside, size, radius) : null;
      const middle = stands ?? p;
      let sight = reaches(middle, { left: size.width / 2 + 2, right: size.width / 2 + 2, up: size.height / 2 + 2, down: size.height / 2 + 2 }, width, height, margin);
      // Its dot and stem may be in sight while the box is not, and the other way round.
      if (stands?.stem) {
        const round = radius + 5;
        const dot = reaches(p, { left: round, right: round, up: round, down: round }, width, height, margin);
        if (dot) paintDot(g, p, radius, node, paint, dimmed);
        sight ||= dot || crosses(stands.stem.from, stands.stem.to, width, height, margin);
      }
      if (sight) boxes.push({ node, box: { ...size, id: node.id, x: middle.x, y: middle.y } });
      continue;
    }
    const r = markRadius(paint, node.id);
    const many = paint.many?.get(node.id);
    // No letter is wider than this, so no title reaches further than by it; nothing is measured to say what is in sight.
    const long = node.label.length * 14;
    const under = dots || boxed;
    const half = under ? Math.max(r + 4, long / 2 + 3) : r + 4;
    const tall = under ? r + 22 : Math.max(r + 4, 10);
    if (!reaches(p, { left: half, right: under ? half : r + 8 + long, up: tall, down: tall }, width, height, margin)) continue;
    const dim = dimmed && !dimmed.has(node.id);
    g.globalAlpha = dim ? (dots || boxed ? 0.22 : 0.25) : 1;
    g.globalAlpha *= paint.alpha?.get(node.id) ?? 1;
    g.fillStyle = paint.colour(node.kind ?? '');
    if (many !== undefined) {
      rounds.push({ id: node.id, x: p.x, y: p.y, width: r * 2, height: r * 2 });
      // The page's letters, read once for all the numbers of a frame.
      manyFont ||= `600 ${Math.max(leastWords(g.canvas), 12)}px ${getComputedStyle(g.canvas).fontFamily || 'system-ui, sans-serif'}`;
      paintMany(g, p, r, many, paint, node, manyFont);
    } else if (dots || boxed) {
      paintRound(g, p, r, node.id, paint);
    } else {
      g.fillRect(Math.round(p.x - r), Math.round(p.y - r), r * 2, r * 2);
      if (node.id === chosen) {
        g.strokeStyle = ink;
        g.strokeRect(Math.round(p.x - r - 2) + 0.5, Math.round(p.y - r - 2) + 0.5, r * 2 + 3, r * 2 + 3);
      }
    }
    g.globalAlpha = 1;
    // Beside a mark of many, larger than the rest, the title stands off its edge.
    const beside = many !== undefined && !under ? { x: p.x + r - 3, y: p.y } : p;
    if (!dimmed || dimmed.has(node.id) || dots || boxed) order.push({ id: node.id, label: node.label, at: beside, r: node.id === chosen && (dots || many !== undefined) ? r + 3 : r });
  }
  // The labels: the chosen and lit first, then the rest while they fit, none covering another.
  // With the rest lit all are named, so the neighbours are put before them too.
  const rank = (id: string) => (id === focus ? 2 : lit !== dimmed && lit?.has(id) ? 1 : 0);
  if (focus) order.sort((a, b) => rank(b.id) - rank(a.id));
  // No title covers a mark of many, so that its number is read.
  const clear = rounds.length ? gridOf(rounds) : null;
  const free = clear ? (x: number, y: number, w: number, h: number) => !clear.covers(x + w / 2, y + h / 2, w, h) : undefined;
  if (boxed) {
    // Dots' titles only where one fits clear of the boxes, those in sight first served.
    // With no box there is no grid: one of no boxes has cells a pixel wide, and each title would look through hundreds.
    const grid = boxes.length ? gridOf(boxes.map((one) => one.box)) : null;
    const seen = order.filter((one) => one.at.x > -BOX.most && one.at.x < width + BOX.most && one.at.y > -20 && one.at.y < height + 20);
    paintTitles(g, seen, paint, lit, dimmed, focus, onStage(width, height), (x, y, w, h) => !grid?.covers(x + w / 2, y + h / 2, w, h) && (free?.(x, y, w, h) ?? true));
    for (const one of boxes) paintBox(g, one.node, one.box, paint, dimmed);
    g.globalAlpha = 1;
    return;
  }
  if (dots) {
    paintTitles(g, order, paint, lit, dimmed, focus, onStage(width, height), free);
    return;
  }
  g.font = `${Math.max(leastWords(g.canvas), 11)}px system-ui, sans-serif`;
  g.textBaseline = 'middle';
  const zoomedOut = view.scale < 0.45 && !dimmed;
  const counts = onStage(width, height);
  for (const box of labelsPlaced(zoomedOut ? firstSeen(order, counts) : order, (text) => g.measureText(text).width, 14, 400, 'beside', free, counts)) {
    const text = order.find((one) => one.id === box.id)!.label;
    g.fillStyle = ink;
    g.globalAlpha = box.id === focus ? 1 : 0.8;
    g.globalAlpha *= paint.alpha?.get(box.id) ?? 1;
    // The chosen thing is drawn larger, with a ring: its label stands off it as far.
    g.fillText(text, box.x + (box.id === chosen ? 4 : 0), box.y + 7);
  }
  g.globalAlpha = 1;
}

/** A thing's round mark, in the fill and strength set, the chosen one's with its ring. */
function paintRound(g: CanvasRenderingContext2D, p: Point, r: number, id: string, paint: GraphPaint): void {
  g.beginPath();
  g.arc(p.x, p.y, r, 0, Math.PI * 2);
  g.fill();
  if (id !== paint.chosen) return;
  g.globalAlpha = paint.alpha?.get(id) ?? 1;
  g.strokeStyle = paint.ink;
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(p.x, p.y, r + 3, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 1;
}

/** The dot at the place of a box that stands beside it, in its kind's colour, as quiet as its box. */
function paintDot(g: CanvasRenderingContext2D, p: Point, r: number, node: GraphNode, paint: GraphPaint, dimmed: Set<string> | null): void {
  g.globalAlpha = quietOf(paint, node.id, dimmed);
  g.fillStyle = paint.colour(node.kind ?? '');
  paintRound(g, p, r, node.id, paint);
  g.globalAlpha = 1;
}

/** A thing that stands for many: a disc of the ground ringed in its kind's colour, the number in the look's ink. */
function paintMany(g: CanvasRenderingContext2D, p: Point, r: number, many: number, paint: GraphPaint, node: GraphNode, font: string): void {
  const alpha = g.globalAlpha;
  const colour = g.fillStyle;
  g.beginPath();
  g.arc(p.x, p.y, r, 0, Math.PI * 2);
  g.globalAlpha = paint.alpha?.get(node.id) ?? 1;
  g.fillStyle = paint.ground;
  g.fill();
  g.globalAlpha = alpha;
  g.strokeStyle = colour;
  g.lineWidth = 2;
  g.stroke();
  if (node.id === paint.chosen) {
    g.strokeStyle = paint.ink;
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(p.x, p.y, r + 3, 0, Math.PI * 2);
    g.stroke();
  }
  g.lineWidth = 1;
  g.fillStyle = paint.ink;
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(many), p.x, p.y);
  g.textAlign = 'start';
}

/** A box: its ground always whole, so that a quiet one still covers the lines under it; its edge and words quiet. */
function paintBox(g: CanvasRenderingContext2D, node: GraphNode, box: Box & BoxSize, paint: GraphPaint, dimmed: Set<string> | null): void {
  const style = paint.box!;
  const whole = paint.alpha?.get(node.id) ?? 1;
  const quiet = quietOf(paint, node.id, dimmed);
  const chosen = node.id === paint.chosen;
  const left = Math.round(box.x - box.width / 2);
  const top = Math.round(box.y - box.height / 2);
  const edge = chosen ? 2 : 1;
  g.beginPath();
  g.roundRect(left + edge / 2, top + edge / 2, box.width - edge, box.height - edge, style.radius);
  g.globalAlpha = whole;
  g.fillStyle = style.ground;
  g.fill();
  g.globalAlpha = quiet;
  const picture = box.picture ? paint.picture?.(node, box) : null;
  if (picture) {
    // Cut by the box's corners, and laid down on whole pixels of the canvas so that it stays as sharp as it was painted.
    const ratio = g.getTransform().a;
    g.save();
    g.clip();
    g.resetTransform();
    g.drawImage(picture, Math.round((left + (box.width - box.picture!.width) / 2) * ratio), Math.round(top * ratio));
    g.restore();
  }
  g.lineWidth = edge;
  g.strokeStyle = edgeOf(paint, node.id);
  g.stroke();
  g.lineWidth = 1;
  // Where the words begin: under the picture, where the box holds one.
  const under = top + (box.picture?.height ?? 0);
  // The first title line, which the kind's mark stands at: the middle of a box of one line.
  const first = under + 15;
  const rows = box.lines ?? [box.title];
  g.fillStyle = paint.colour(node.kind ?? '');
  g.beginPath();
  g.arc(left + BOX.pad + BOX.mark / 2, first, BOX.mark / 2, 0, Math.PI * 2);
  g.fill();
  const words = left + BOX.pad + BOX.mark + BOX.gap;
  g.textBaseline = 'middle';
  g.fillStyle = paint.ink;
  g.font = style.title;
  rows.forEach((row, i) => g.fillText(row, words, first + i * BOX.line));
  if (!box.second) return;
  g.fillStyle = paint.dim;
  g.font = style.second;
  g.fillText(box.second, words, under + 32 + (rows.length - 1) * BOX.line);
}

/** Whether a thing's middle is on the stage: only those take of the places there are for titles. */
const onStage = (width: number, height: number) => (one: { at: Point }) => one.at.x >= 0 && one.at.x <= width && one.at.y >= 0 && one.at.y <= height;

/**
 * The first sixty titles of the things on the stage, in their order, and every one off it (its title may reach in). So
 * which are named goes by what is seen, the same whether the things far off were handed over or not.
 */
function firstSeen<T extends { at: Point }>(order: T[], counts: (one: T) => boolean): T[] {
  let seen = 0;
  return order.filter((one) => !counts(one) || (seen += 1) <= 60);
}

/** Titles under their dots, in the quieter ink edged in the ground, the one pointed at or chosen in the look's ink. */
function paintTitles(g: CanvasRenderingContext2D, order: { id: string; label: string; at: Point; r: number }[], paint: GraphPaint, lit: Set<string> | null, dimmed: Set<string> | null, focus: string | null, counts: (one: { at: Point }) => boolean, free?:(x: number, y: number, width: number, height: number) => boolean): void {
  const font = getFont(g);
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 3;
  g.strokeStyle = paint.ground;
  // A small graph names every thing; a larger one the first sixty of those on the stage, the lit ones first.
  const first = order.filter(counts).length > 60 ? firstSeen([...order.filter((one) => !lit || lit.has(one.id)), ...order.filter((one) => lit && !lit.has(one.id))], counts) : order;
  const measure = (text: string) => g.measureText(text).width;
  for (const box of labelsPlaced(first, measure, 16, 400, 'under', free, counts)) {
    const one = first.find((each) => each.id === box.id)!;
    const strong = box.id === focus;
    g.font = strong ? `600 ${font}` : font;
    g.globalAlpha = dimmed && !dimmed.has(box.id) ? 0.28 : 1;
    g.globalAlpha *= paint.alpha?.get(box.id) ?? 1;
    g.fillStyle = strong ? paint.ink : paint.dim;
    g.strokeText(one.label, box.x, box.y + 8);
    g.fillText(one.label, box.x, box.y + 8);
  }
  g.globalAlpha = 1;
  g.lineWidth = 1;
}

/** The titles' letters: the page's own, at 11.5 px or the least there is. */
function getFont(g: CanvasRenderingContext2D): string {
  const family = getComputedStyle(g.canvas).fontFamily || 'system-ui, sans-serif';
  const font = `${Math.max(leastWords(g.canvas), 11.5)}px ${family}`;
  g.font = font;
  return font;
}
