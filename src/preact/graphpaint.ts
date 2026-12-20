// A graph drawn flat on a canvas (decision 0032), one frame: its links as lines, its things as small squares beside
// their labels (the usual) or, as Mythwright's graph draws them (gap 65), as round dots sized by their links with their
// titles under them on the stage's ground. What is pointed at or chosen is lit with its neighbours, the rest quiet.
// `graph.tsx` asks for a frame in the app's frames; nothing here keeps state of its own.

import type { GraphLink, GraphNode, GraphView, Point } from '../core/graph.ts';
import { dotRadius, labelsPlaced, onScreen } from '../core/graph.ts';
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
  colour: (kind: string) => string;
  marks: 'squares' | 'dots';
  titles: 'beside' | 'under';
  /** The look's ink for lines and words, its quieter ink for titles, and the stage's ground (titles are edged in it). */
  ink: string;
  dim: string;
  ground: string;
}

/** A thing's mark's radius on the canvas: a square's half side, or a dot's by its links. */
export function markRadius(paint: Pick<GraphPaint, 'marks' | 'neighbours' | 'chosen' | 'view'>, id: string): number {
  if (paint.marks === 'dots') return dotRadius(paint.neighbours.get(id)?.size ?? 0, paint.view.scale);
  return id === paint.chosen ? 6 : 4;
}

export function paintGraph(g: CanvasRenderingContext2D, width: number, height: number, ratio: number, paint: GraphPaint): void {
  const { places, view, shown, chosen, ink } = paint;
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, width, height);
  const focus = paint.hover ?? chosen;
  const lit = focus ? new Set([focus, ...(paint.neighbours.get(focus) ?? [])]) : null;
  const at = (id: string) => onScreen(places.get(id)!, view, width, height);
  const dots = paint.marks === 'dots';
  g.lineWidth = 1;
  for (const link of paint.links) {
    if (!shown.has(link.from) || !shown.has(link.to) || !places.has(link.from) || !places.has(link.to)) continue;
    const on = lit && lit.has(link.from) && lit.has(link.to) && (link.from === focus || link.to === focus);
    g.strokeStyle = ink;
    g.globalAlpha = dots ? (on ? 0.55 : lit ? 0.12 : 0.3) : on ? 0.75 : lit ? 0.06 : 0.18;
    const opacity = Math.min(paint.alpha?.get(link.from) ?? 1, paint.alpha?.get(link.to) ?? 1);
    g.globalAlpha *= opacity;
    const a = at(link.from);
    const b = at(link.to);
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(b.x, b.y);
    g.stroke();
    if (link.flow && paint.phase !== undefined) {
      g.globalAlpha = opacity * (lit && !on ? 0.25 : 0.9);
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
  for (const node of paint.nodes) {
    if (!shown.has(node.id) || !places.has(node.id)) continue;
    const p = at(node.id);
    const dim = lit && !lit.has(node.id);
    const r = markRadius(paint, node.id);
    g.globalAlpha = dim ? (dots ? 0.22 : 0.25) : 1;
    g.globalAlpha *= paint.alpha?.get(node.id) ?? 1;
    g.fillStyle = paint.colour(node.kind ?? '');
    if (dots) {
      g.beginPath();
      g.arc(p.x, p.y, r, 0, Math.PI * 2);
      g.fill();
      if (node.id === chosen) {
        g.globalAlpha = paint.alpha?.get(node.id) ?? 1;
        g.strokeStyle = ink;
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(p.x, p.y, r + 3, 0, Math.PI * 2);
        g.stroke();
        g.lineWidth = 1;
      }
    } else {
      g.fillRect(Math.round(p.x - r), Math.round(p.y - r), r * 2, r * 2);
      if (node.id === chosen) {
        g.strokeStyle = ink;
        g.strokeRect(Math.round(p.x - r - 2) + 0.5, Math.round(p.y - r - 2) + 0.5, r * 2 + 3, r * 2 + 3);
      }
    }
    g.globalAlpha = 1;
    if (!lit || lit.has(node.id) || dots) order.push({ id: node.id, label: node.label, at: p, r: node.id === chosen && dots ? r + 3 : r });
  }
  // The labels: the chosen and lit first, then the rest while they fit, none covering another.
  if (focus) order.sort((a, b) => Number(b.id === focus) - Number(a.id === focus));
  if (dots) {
    paintTitles(g, order, paint, lit, focus);
    return;
  }
  g.font = `${Math.max(leastWords(g.canvas), 11)}px system-ui, sans-serif`;
  g.textBaseline = 'middle';
  const zoomedOut = view.scale < 0.45 && !lit;
  for (const box of labelsPlaced(zoomedOut ? order.slice(0, 60) : order, (text) => g.measureText(text).width)) {
    const text = order.find((one) => one.id === box.id)!.label;
    g.fillStyle = ink;
    g.globalAlpha = box.id === focus ? 1 : 0.8;
    g.globalAlpha *= paint.alpha?.get(box.id) ?? 1;
    // The chosen thing is drawn larger, with a ring: its label stands off it as far.
    g.fillText(text, box.x + (box.id === chosen ? 4 : 0), box.y + 7);
  }
  g.globalAlpha = 1;
}

/** Titles under their dots, in the quieter ink edged in the ground, the one pointed at or chosen in the look's ink. */
function paintTitles(g: CanvasRenderingContext2D, order: { id: string; label: string; at: Point; r: number }[], paint: GraphPaint, lit: Set<string> | null, focus: string | null): void {
  const font = getFont(g);
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 3;
  g.strokeStyle = paint.ground;
  // A small graph names every thing; a larger one its first sixty, the lit ones first.
  const first = order.length > 60 ? [...order.filter((one) => !lit || lit.has(one.id)), ...order.filter((one) => lit && !lit.has(one.id))].slice(0, 60) : order;
  const measure = (text: string) => g.measureText(text).width;
  for (const box of labelsPlaced(first, measure, 16, 400, 'under')) {
    const one = first.find((each) => each.id === box.id)!;
    const strong = box.id === focus;
    g.font = strong ? `600 ${font}` : font;
    g.globalAlpha = lit && !lit.has(box.id) ? 0.28 : 1;
    g.globalAlpha *= paint.alpha?.get(box.id) ?? 1;
    g.fillStyle = strong ? paint.ink : paint.dim;
    g.strokeText(one.label, box.x, box.y + 8);
    g.fillText(one.label, box.x, box.y + 8);
  }
  g.globalAlpha = 1;
}

/** The titles' letters: the page's own, at 11.5 px or the least there is. */
function getFont(g: CanvasRenderingContext2D): string {
  const family = getComputedStyle(g.canvas).fontFamily || 'system-ui, sans-serif';
  const font = `${Math.max(leastWords(g.canvas), 11.5)}px ${family}`;
  g.font = font;
  return font;
}
