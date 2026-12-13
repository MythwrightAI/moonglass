// The image editor's canvas: the document on a pasteboard, zoomed and panned with the keys and gestures every surface
// has (decision 0005), and the tools: Move drags the active layer, the Brush and the Eraser paint on it, the Marquee
// selects a box, the Eyedropper picks a colour, the Hand pans, Zoom zooms where it is clicked (Alt to zoom out). It
// draws in the app's frames, only when something changed, and the composite only when the picture did.

import type { MoonGlass, Surface } from '../../core/app.ts';
import type { View2D } from '../../core/navigate.ts';
import { actualSize, fitBox, panBy, toContent, zoomAbout } from '../../core/navigate.ts';
import type { Tier } from '../../core/tiers.ts';
import { filterOf } from '../../core/imaging.ts';
import { navigate } from '../../nav/index.ts';
import type { ImageModel, Rect } from './model.ts';
import { dab } from './paint.ts';

export interface CanvasStatus {
  zoom: number;
  at: { x: number; y: number } | null;
  colour: string | null;
}

type Stroke = { kind: 'paint'; layer: string; last: { x: number; y: number }; box: Rect; erase: boolean } | { kind: 'move'; layer: string; from: { x: number; y: number }; dx: number; dy: number } | { kind: 'marquee'; from: { x: number; y: number }; dx: number; dy: number } | { kind: 'eat' };

export function canvasSurface(app: MoonGlass, model: ImageModel, status: (now: CanvasStatus) => void, say: (text: string) => void): (into: HTMLElement) => Surface {
  return (into) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'ic-canvas';
    into.append(canvas);
    const g = canvas.getContext('2d')!;
    let size = { width: 1, height: 1, ratio: 1 };
    let view: View2D = { x: 0, y: 0, scale: 0.5 };
    let fitted = false;
    let hover: { x: number; y: number } | null = null;
    let stroke: Stroke | null = null;
    const docBox = { x: 0, y: 0, width: model.width, height: model.height };
    const tell = () => status({ zoom: view.scale, at: hover ? toContent(view, hover.x, hover.y) : null, colour: null });
    const look = (next: View2D) => {
      view = next;
      app.frames.invalidate();
      tell();
    };
    const fit = () => look(fitBox(docBox, size.width, size.height, 36, { min: 0.02, max: 32 }));
    const tool = () => app.tool ?? 'brush';
    const checker = (() => {
      const tile = document.createElement('canvas');
      tile.width = tile.height = 16;
      const t = tile.getContext('2d')!;
      t.fillStyle = '#d9d9d9';
      t.fillRect(0, 0, 16, 16);
      t.fillStyle = '#f2f2f2';
      t.fillRect(0, 0, 8, 8);
      t.fillRect(8, 8, 8, 8);
      return g.createPattern(tile, 'repeat');
    })();

    const draw = () => {
      // The picture is drawn at the screen's full resolution on every tier: it is one image drawn, and an image
      // editor shown blurred would be showing the wrong pixels. The tier takes only the shadow away.
      const tier = (document.documentElement.dataset.tier as Tier) ?? 'reduced';
      const ratio = size.ratio;
      if (canvas.width !== Math.round(size.width * ratio)) canvas.width = Math.round(size.width * ratio);
      if (canvas.height !== Math.round(size.height * ratio)) canvas.height = Math.round(size.height * ratio);
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.fillStyle = '#1a1d27';
      g.fillRect(0, 0, size.width, size.height);
      const left = (0 - view.x) * view.scale;
      const top = (0 - view.y) * view.scale;
      const w = model.width * view.scale;
      const h = model.height * view.scale;
      if (tier === 'full') {
        g.fillStyle = 'rgba(0,0,0,0.5)';
        g.fillRect(left + 4, top + 6, w, h);
      }
      g.fillStyle = checker ?? '#ddd';
      g.fillRect(left, top, w, h);
      const picture = model.compose();
      g.imageSmoothingEnabled = view.scale < 2;
      g.drawImage(picture, left, top, w, h);
      canvas.style.filter = model.filters ? '' : filterOf(model.state.adjust);
      g.strokeStyle = 'rgba(0,0,0,0.6)';
      g.strokeRect(left - 0.5, top - 0.5, w + 1, h + 1);
      const box = stroke?.kind === 'marquee' ? marqueeOf(stroke) : model.marquee;
      if (box) {
        const at = { x: (box.x - view.x) * view.scale, y: (box.y - view.y) * view.scale, w: box.width * view.scale, h: box.height * view.scale };
        g.lineWidth = 1;
        g.setLineDash([5, 4]);
        g.strokeStyle = '#000';
        g.strokeRect(at.x + 0.5, at.y + 0.5, at.w, at.h);
        g.lineDashOffset = 4.5;
        g.strokeStyle = '#fff';
        g.strokeRect(at.x + 0.5, at.y + 0.5, at.w, at.h);
        g.setLineDash([]);
        g.lineDashOffset = 0;
      }
      if (hover && (tool() === 'brush' || tool() === 'eraser')) {
        g.strokeStyle = 'rgba(255,255,255,0.85)';
        g.lineWidth = 1;
        g.beginPath();
        g.arc(hover.x, hover.y, Math.max(1.5, (model.brush.size / 2) * view.scale), 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = 'rgba(0,0,0,0.5)';
        g.beginPath();
        g.arc(hover.x, hover.y, Math.max(1.5, (model.brush.size / 2) * view.scale) + 1, 0, Math.PI * 2);
        g.stroke();
      }
    };

    const marqueeOf = (one: { from: { x: number; y: number }; dx: number; dy: number }): Rect => {
      const to = { x: one.from.x + one.dx / view.scale, y: one.from.y + one.dy / view.scale };
      const x = Math.max(0, Math.min(one.from.x, to.x));
      const y = Math.max(0, Math.min(one.from.y, to.y));
      return { x: Math.round(x), y: Math.round(y), width: Math.round(Math.min(model.width, Math.max(one.from.x, to.x)) - x), height: Math.round(Math.min(model.height, Math.max(one.from.y, to.y)) - y) };
    };

    /** Paints from the last point to `to` (document units) on the stroke's layer, in dabs a quarter of the size apart. */
    const paintTo = (one: Extract<Stroke, { kind: 'paint' }>, to: { x: number; y: number }) => {
      const layer = model.state.layers.find((l) => l.id === one.layer)!;
      const lg = model.layerCanvas(one.layer).getContext('2d')!;
      const r = model.brush.size / 2;
      const from = one.last;
      const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / Math.max(1, r * 0.25)));
      lg.save();
      lg.globalCompositeOperation = one.erase ? 'destination-out' : 'source-over';
      lg.globalAlpha = model.brush.opacity * 0.35;
      for (let i = 1; i <= steps; i += 1) {
        const x = from.x + ((to.x - from.x) * i) / steps - layer.x;
        const y = from.y + ((to.y - from.y) * i) / steps - layer.y;
        dab(lg, x, y, r, model.brush.hardness, one.erase ? '#000000' : model.brush.colour);
        one.box = grow(one.box, { x: x - r, y: y - r, width: r * 2, height: r * 2 });
      }
      lg.restore();
      one.last = to;
      model.touched(one.layer);
      app.frames.invalidate();
    };

    const unframe = app.frames.onFrame(draw);
    const unlisten = model.listen(app.frames.invalidate);
    const untool = app.listen(app.frames.invalidate);
    const unnavigate = navigate(app, into, {
      zoomBy: (factor, at) => look(zoomAbout(view, factor, at ?? { x: size.width / 2, y: size.height / 2 }, { min: 0.02, max: 32 })),
      panBy: (dx, dy) => look(panBy(view, dx, dy)),
      fit,
      actualSize: () => look(actualSize(view, size.width, size.height)),
      frameSelection: () => (model.marquee ? look(fitBox(model.marquee, size.width, size.height, 36, { min: 0.02, max: 32 })) : fit()),
      nudge: (dx, dy) => {
        const one = model.active;
        if (tool() !== 'move' || !one) return false;
        model.changeLayer(one.id, { x: one.x + Math.sign(dx) * (Math.abs(dx) >= 10 ? 10 : 1), y: one.y + Math.sign(dy) * (Math.abs(dy) >= 10 ? 10 : 1) }, 'Nudge layer');
        return true;
      },
      dragStart: (at) => {
        const p = toContent(view, at.x, at.y);
        const one = model.active;
        switch (tool()) {
          case 'hand':
            return false;
          case 'zoom':
            look(zoomAbout(view, altHeld ? 1 / 1.6 : 1.6, at, { min: 0.02, max: 32 }));
            stroke = { kind: 'eat' };
            return true;
          case 'eyedropper': {
            const colour = model.colourAt(p.x, p.y);
            if (colour) {
              model.brush.colour = colour;
              model.tell(false);
              say(`Colour picked: ${colour}`);
            }
            stroke = { kind: 'eat' };
            return true;
          }
          case 'marquee':
            stroke = { kind: 'marquee', from: p, dx: 0, dy: 0 };
            return true;
          case 'move':
            if (!one) return false;
            stroke = { kind: 'move', layer: one.id, from: { x: one.x, y: one.y }, dx: 0, dy: 0 };
            return true;
          default: {
            if (!one) return false;
            if (!one.visible) {
              say(`${one.name} is hidden: show it to paint on it.`);
              stroke = { kind: 'eat' };
              return true;
            }
            const made: Stroke = { kind: 'paint', layer: one.id, last: p, box: { x: p.x - one.x, y: p.y - one.y, width: 0, height: 0 }, erase: tool() === 'eraser' };
            stroke = made;
            paintTo(made, { x: p.x + 0.01, y: p.y });
            return true;
          }
        }
      },
      dragMove: (dx, dy) => {
        if (!stroke) return;
        if (stroke.kind === 'paint') {
          if (hover) hover = { x: hover.x + dx, y: hover.y + dy };
          paintTo(stroke, { x: stroke.last.x + dx / view.scale, y: stroke.last.y + dy / view.scale });
        } else if (stroke.kind === 'move') {
          stroke.dx += dx;
          stroke.dy += dy;
          model.changeLayer(stroke.layer, { x: Math.round(stroke.from.x + stroke.dx / view.scale), y: Math.round(stroke.from.y + stroke.dy / view.scale) }, 'Move layer', false);
        } else if (stroke.kind === 'marquee') {
          stroke.dx += dx;
          stroke.dy += dy;
          app.frames.invalidate();
        }
      },
      dragEnd: () => {
        const one = stroke;
        stroke = null;
        if (!one) return;
        if (one.kind === 'paint') model.endStroke(one.layer, one.box, one.erase ? 'Eraser' : 'Brush');
        if (one.kind === 'move') model.commit(model.state, 'Move layer');
        if (one.kind === 'marquee') {
          const box = marqueeOf(one);
          model.marquee = box.width > 2 && box.height > 2 ? box : null;
          model.tell(false);
        }
      },
      dragCancel: () => {
        const one = stroke;
        stroke = null;
        if (one?.kind === 'move') model.changeLayer(one.layer, one.from, 'Move layer', false);
        if (one?.kind === 'paint') model.endStroke(one.layer, one.box, 'Brush');
        app.frames.invalidate();
      },
    }, { wheel: 'pan', leftPans: true });
    let altHeld = false;
    const keys = (event: KeyboardEvent) => {
      altHeld = event.altKey;
    };
    const point = (event: PointerEvent) => {
      altHeld = event.altKey;
      const box = into.getBoundingClientRect();
      hover = { x: event.clientX - box.left, y: event.clientY - box.top };
      const p = toContent(view, hover.x, hover.y);
      into.dataset.tool = tool();
      into.style.cursor = { brush: 'none', eraser: 'none', move: 'move', marquee: 'crosshair', eyedropper: 'copy', hand: 'grab', zoom: altHeld ? 'zoom-out' : 'zoom-in' }[tool()] ?? '';
      status({ zoom: view.scale, at: p.x >= 0 && p.y >= 0 && p.x < model.width && p.y < model.height ? { x: Math.floor(p.x), y: Math.floor(p.y) } : null, colour: null });
      if (tool() === 'brush' || tool() === 'eraser') app.frames.invalidate();
    };
    const away = () => {
      hover = null;
      app.frames.invalidate();
    };
    into.addEventListener('pointermove', point);
    into.addEventListener('pointerleave', away);
    addEventListener('keydown', keys);
    addEventListener('keyup', keys);
    return {
      resize(width, height, ratio) {
        size = { width, height, ratio };
        if (!fitted) {
          fitted = true;
          fit();
        }
        app.frames.invalidate();
      },
      shown: (now) => now && app.frames.invalidate(),
      dispose() {
        unframe();
        unlisten();
        untool();
        unnavigate();
        into.removeEventListener('pointermove', point);
        into.removeEventListener('pointerleave', away);
        removeEventListener('keydown', keys);
        removeEventListener('keyup', keys);
        into.replaceChildren();
      },
    };
  };
}

function grow(a: Rect, b: Rect): Rect {
  if (a.width === 0 && a.height === 0) return b;
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y };
}
