import { onScreen, type GraphNode, type GraphView, type Point } from '../core/graph.ts';

interface Seen {
  node: GraphNode;
  point: Point;
  alpha: number;
}

// Keep screen offsets from the centre across a new layout, including a change of the fitted view.
export class GraphMotion {
  private layout?: ReadonlyMap<string, Point>;
  private last = new Map<string, Seen>();
  private start = this.last;
  private elapsed = 1;

  frame(nodes: readonly GraphNode[], places: ReadonlyMap<string, Point>, view: GraphView, shown: ReadonlySet<string>, dt: number) {
    if (places !== this.layout) {
      this.start = this.last;
      this.elapsed = this.layout ? 0 : 1;
      this.layout = places;
    }
    this.elapsed = Math.min(1, this.elapsed + dt / 0.32);
    const t = 1 - (1 - this.elapsed) ** 2;
    const seen = new Map<string, Seen>();
    const offsets = new Map<string, Point>();
    const alpha = new Map<string, number>();
    const remember = (node: GraphNode, point: Point, opacity: number) => {
      seen.set(node.id, { node, point, alpha: opacity });
      offsets.set(node.id, { x: view.x + point.x / view.scale, y: view.y + point.y / (view.down ?? view.scale) });
      alpha.set(node.id, opacity);
    };
    for (const node of nodes) {
      const place = places.get(node.id);
      if (!place || !shown.has(node.id)) continue;
      const point = onScreen(place, view, 0, 0);
      const old = this.start.get(node.id);
      if (old && t < 1) {
        point.x += (old.point.x - point.x) * (1 - t);
        point.y += (old.point.y - point.y) * (1 - t);
      }
      remember(node, point, t + (old?.alpha ?? 0) * (1 - t));
    }
    const leaving: GraphNode[] = [];
    if (t < 1) {
      for (const [id, old] of this.start) if (!places.has(id)) {
        remember(old.node, old.point, old.alpha * (1 - t));
        leaving.push(old.node);
      }
    } else this.start.clear();
    this.last = seen;
    return { nodes: [...nodes, ...leaving], places: offsets, shown: new Set(seen.keys()), alpha, active: t < 1 };
  }
}
