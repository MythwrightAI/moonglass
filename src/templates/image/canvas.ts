// The image editor's canvas: the document on a pasteboard, zoomed and panned with the keys and gestures every surface
// has (decision 0005), and the tools: Move drags the active layer, the Brush and the Eraser paint on it, the Marquee
// selects a box, the Lasso a freehand shape, the Magic wand the like colours round a click, Crop a box by its handles
// (Enter applies it and gives back the tool before it, Esc puts it back), Shapes draws a rectangle, an ellipse or a line, Text places an editable text
// layer, the Eyedropper picks a colour, the Hand pans, Zoom zooms where it is clicked (Alt to zoom out). It draws in the
// app's frames, only when something changed, and the composite only when the picture did.

import { focusLater } from '../../core/keyboard.ts';
import type { MoonGlass, Surface } from '../../core/app.ts';
import type { View2D } from '../../core/navigate.ts';
import { panBy, toContent, zoomAbout } from '../../core/navigate.ts';
import type { Tier } from '../../core/tiers.ts';
import { filterOf } from '../../core/imaging.ts';
import { navigate, roomOf, underBody } from '../../nav/index.ts';
import { fitInRoom } from '../../core/room.ts';
import type { Handle, Point, Selection } from '../../core/selecting.ts';
import { boxFrom, handleAt, handleNear, HANDLES, resizeBox } from '../../core/selecting.ts';
import { toolAfterCrop } from './info.ts';
import type { ImageModel, Rect } from './model.ts';
import { dab } from './paint.ts';

export interface CanvasStatus {
  zoom: number;
  at: { x: number; y: number } | null;
  colour: string | null;
}

type Stroke =
  | { kind: 'paint'; layer: string; last: { x: number; y: number }; box: Rect; erase: boolean }
  | { kind: 'move'; layer: string; from: { x: number; y: number }; dx: number; dy: number }
  | { kind: 'marquee'; from: { x: number; y: number }; dx: number; dy: number }
  | { kind: 'lasso'; points: Point[]; last: Point }
  | { kind: 'crop'; handle: Handle; from: Rect; dx: number; dy: number }
  | { kind: 'shape'; from: Point; to: Point }
  | { kind: 'eat' };

/** A tinted picture of a selection's mask, made once a selection. */
const tints = new WeakMap<Selection, HTMLCanvasElement>();
function tintOf(selection: Selection): HTMLCanvasElement | null {
  if (!selection.mask) return null;
  let made = tints.get(selection);
  if (!made) {
    made = document.createElement('canvas');
    made.width = Math.max(1, selection.box.width);
    made.height = Math.max(1, selection.box.height);
    const g = made.getContext('2d')!;
    const pixels = g.createImageData(made.width, made.height);
    selection.mask.forEach((on, i) => {
      if (!on) return;
      pixels.data.set([70, 160, 255, 80], i * 4);
    });
    g.putImageData(pixels, 0, 0);
    tints.set(selection, made);
  }
  return made;
}

export function canvasSurface(app: MoonGlass, model: ImageModel, status: (now: CanvasStatus) => void, say: (text: string) => void): (into: HTMLElement) => Surface {
  return (into) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'ic-canvas';
    into.append(canvas);
    const g = canvas.getContext('2d')!;
    let size = { width: 1, height: 1, ratio: 1 };
    let view: View2D = { x: 0, y: 0, scale: 0.5 };
    let autoFit = true;
    let hover: { x: number; y: number } | null = null;
    let stroke: Stroke | null = null;
    const docBox = { x: 0, y: 0, width: model.width, height: model.height };
    /** The crop box being set while the Crop tool is chosen: the crop as it stands, until changed. */
    let cropping: Rect | null = null;
    /** The text layer being typed into, and the field it is typed in. */
    let typing: { id: string; field: HTMLTextAreaElement } | null = null;
    // The pixel under the pointer, whole, where it is on the picture; nothing where it is not or the pointer is away.
    const pixelAt = (p: { x: number; y: number } | null) => (p && p.x >= 0 && p.y >= 0 && p.x < model.width && p.y < model.height ? { x: Math.floor(p.x), y: Math.floor(p.y) } : null);
    const tell = () => status({ zoom: view.scale, at: pixelAt(hover ? toContent(view, hover.x, hover.y) : null), colour: null });
    const look = (next: View2D, fitting = false) => {
      autoFit = fitting;
      view = next;
      app.frames.invalidate();
      tell();
      said();
    };
    // Where the view stands, for a person's tools and the checks: the picture's point at the canvas's middle, and the
    // scale.
    const said = () => {
      const middle = toContent(view, size.width / 2, size.height / 2);
      into.dataset.view = `${middle.x.toFixed(2)} ${middle.y.toFixed(2)} ${view.scale.toFixed(4)}`;
    };
    /** What is shown: the crop (the whole document while cropping, to see what is cut). */
    const showing = () => (tool() === 'crop' ? docBox : model.frame);
    // Fitted into the room no panel covers, where the dock's panels lie over the canvas (decision 0164).
    // The room above the status line, which stands at the room's foot.
    const roomNow = () => {
      const room = roomOf(into);
      const foot = underBody(into) ? (into.parentElement?.querySelector<HTMLElement>('.ic-status')?.offsetHeight ?? 0) : 0;
      return { ...room, height: Math.max(1, room.height - foot) };
    };
    const fit = () => look(fitInRoom(showing(), roomNow(), 36, { min: 0.02, max: 32 }), true);
    const middle = () => {
      const room = roomNow();
      return { x: room.x + room.width / 2, y: room.y + room.height / 2 };
    };
    const tool = () => app.tool ?? 'brush';
    const groundOf = () => getComputedStyle(document.documentElement).getPropertyValue('--mg-bg-2').trim() || '#1a1d27';
    let ground = groundOf();
    const looks = new MutationObserver(() => {
      ground = groundOf();
      app.frames.invalidate();
    });
    looks.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-light', 'style'] });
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
      // Round the picture, the look's second ground (decision 0158), so it is light or dark with the look.
      g.fillStyle = ground;
      g.fillRect(0, 0, size.width, size.height);
      const shown = showing();
      const left = (shown.x - view.x) * view.scale;
      const top = (shown.y - view.y) * view.scale;
      const w = shown.width * view.scale;
      const h = shown.height * view.scale;
      if (tier === 'full') {
        g.fillStyle = 'rgba(0,0,0,0.5)';
        g.fillRect(left + 4, top + 6, w, h);
      }
      g.fillStyle = checker ?? '#ddd';
      g.fillRect(left, top, w, h);
      const picture = model.compose();
      g.imageSmoothingEnabled = view.scale < 2;
      g.drawImage(picture, shown.x, shown.y, shown.width, shown.height, left, top, w, h);
      canvas.style.filter = model.filters ? '' : filterOf(model.state.adjust);
      g.strokeStyle = 'rgba(0,0,0,0.6)';
      g.strokeRect(left - 0.5, top - 0.5, w + 1, h + 1);
      const screen = (r: Rect) => ({ x: (r.x - view.x) * view.scale, y: (r.y - view.y) * view.scale, w: r.width * view.scale, h: r.height * view.scale });
      // A lasso or a wand's selection: its pixels tinted, and the path the lasso drew.
      const chosen = stroke?.kind === 'marquee' ? null : model.selection;
      const tint = chosen ? tintOf(chosen) : null;
      if (chosen && tint) {
        const at = screen(chosen.box);
        g.drawImage(tint, at.x, at.y, at.w, at.h);
      }
      const path = stroke?.kind === 'lasso' ? stroke.points : chosen?.path;
      if (path && path.length > 1) ants(path.map((one) => ({ x: (one.x - view.x) * view.scale, y: (one.y - view.y) * view.scale })), stroke?.kind !== 'lasso');
      const box = stroke?.kind === 'marquee' ? marqueeOf(stroke) : chosen && !chosen.path ? chosen.box : null;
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
      if (stroke?.kind === 'shape') {
        const [a, b] = [stroke.from, stroke.to].map((one) => ({ x: (one.x - view.x) * view.scale, y: (one.y - view.y) * view.scale }));
        g.save();
        g.strokeStyle = model.brush.colour;
        g.fillStyle = model.brush.colour;
        g.globalAlpha = 0.7;
        g.lineWidth = Math.max(1, (model.brush.size / 4) * view.scale);
        g.beginPath();
        if (model.shape === 'line') {
          g.moveTo(a!.x, a!.y);
          g.lineTo(b!.x, b!.y);
          g.stroke();
        } else if (model.shape === 'ellipse') {
          g.ellipse((a!.x + b!.x) / 2, (a!.y + b!.y) / 2, Math.abs(b!.x - a!.x) / 2, Math.abs(b!.y - a!.y) / 2, 0, 0, Math.PI * 2);
          g.fill();
        } else {
          g.fillRect(Math.min(a!.x, b!.x), Math.min(a!.y, b!.y), Math.abs(b!.x - a!.x), Math.abs(b!.y - a!.y));
        }
        g.restore();
      }
      if (tool() === 'crop') drawCrop(screen(cropBox()), left, top, w, h);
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

    /** A closed path's marching ants: black under white, dashed. */
    const ants = (points: Point[], closed: boolean) => {
      g.lineWidth = 1;
      for (const [colour, offset] of [['#000', 0], ['#fff', 4.5]] as const) {
        g.setLineDash([5, 4]);
        g.lineDashOffset = offset;
        g.strokeStyle = colour;
        g.beginPath();
        points.forEach((one, i) => (i ? g.lineTo(one.x + 0.5, one.y + 0.5) : g.moveTo(one.x + 0.5, one.y + 0.5)));
        if (closed) g.closePath();
        g.stroke();
      }
      g.setLineDash([]);
      g.lineDashOffset = 0;
    };

    /** The crop box shown: the one being set, or the crop as it stands. */
    const cropBox = (): Rect => cropping ?? model.frame;
    /** The crop's look: what is cut darkened, the box, its thirds, and a handle at each corner and side. */
    const drawCrop = (box: { x: number; y: number; w: number; h: number }, left: number, top: number, w: number, h: number) => {
      g.save();
      g.fillStyle = 'rgba(0,0,0,0.55)';
      g.beginPath();
      g.rect(left, top, w, h);
      g.rect(box.x, box.y, box.w, box.h);
      g.fill('evenodd');
      g.strokeStyle = 'rgba(255,255,255,0.9)';
      g.lineWidth = 1;
      g.strokeRect(Math.round(box.x) + 0.5, Math.round(box.y) + 0.5, Math.round(box.w), Math.round(box.h));
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      for (const k of [1 / 3, 2 / 3]) {
        g.beginPath();
        g.moveTo(Math.round(box.x + box.w * k) + 0.5, box.y);
        g.lineTo(Math.round(box.x + box.w * k) + 0.5, box.y + box.h);
        g.moveTo(box.x, Math.round(box.y + box.h * k) + 0.5);
        g.lineTo(box.x + box.w, Math.round(box.y + box.h * k) + 0.5);
        g.stroke();
      }
      g.fillStyle = '#fff';
      g.strokeStyle = '#000';
      for (const one of HANDLES) {
        const p = handleAt({ x: box.x, y: box.y, width: box.w, height: box.h }, one);
        g.fillRect(Math.round(p.x) - 4, Math.round(p.y) - 4, 8, 8);
        g.strokeRect(Math.round(p.x) - 3.5, Math.round(p.y) - 3.5, 7, 7);
      }
      g.restore();
    };

    /** Places a text layer at a document point and opens a field over it to type into. */
    const placeText = (p: Point) => {
      finishText();
      const id = model.addText(p.x, p.y);
      const field = document.createElement('textarea');
      field.className = 'ic-text';
      field.setAttribute('aria-label', 'Text');
      const scaled = model.textSize * view.scale;
      Object.assign(field.style, { left: `${(p.x - view.x) * view.scale}px`, top: `${(p.y - view.y) * view.scale - scaled}px`, fontSize: `${scaled}px`, color: model.brush.colour });
      field.rows = 1;
      field.addEventListener('input', () => model.setText(id, field.value, false));
      field.addEventListener('keydown', (event) => {
        event.stopPropagation();
        if ((event.key === 'Enter' && !event.shiftKey) || event.key === 'Escape') {
          event.preventDefault();
          finishText();
        }
      });
      field.addEventListener('blur', () => finishText());
      into.append(field);
      typing = { id, field };
      focusLater(() => field);
    };
    /** Ends typing: the text is one step, or the layer is taken away if nothing was typed. */
    const finishText = () => {
      const now = typing;
      if (!now) return;
      typing = null;
      model.setText(now.id, now.field.value, true);
      now.field.remove();
      into.focus?.();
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

    // The crop's Apply and Cancel, as the commands and the options bar reach them.
    model.cropActions = {
      pending: () => cropBox(),
      apply: () => {
        const box = cropping;
        cropping = null;
        const done = box ? model.applyCrop(box) : false;
        // Applied, it is seen at once: the tool before Crop is given back, and leaving Crop fits what is kept.
        const next = done ? toolAfterCrop(app.tools.list().map((one) => one.id), beforeCrop) : null;
        if (next) app.useTool(next);
        else fit();
        if (done && box) say(`Cropped to ${box.width} × ${box.height} px`);
        return done;
      },
      cancel: () => {
        if (!cropping) return false;
        cropping = null;
        model.tell(false);
        return true;
      },
    };
    let toolWas = tool();
    /** The tool in hand as Crop was chosen. */
    let beforeCrop: string | null = null;
    const untoolFit = app.listen(() => {
      // Choosing Crop shows the whole document to crop from; leaving it shows the crop again.
      if ((tool() === 'crop') !== (toolWas === 'crop')) {
        if (tool() === 'crop') beforeCrop = toolWas;
        cropping = null;
        fit();
      }
      if (toolWas === 'text' && tool() !== 'text') finishText();
      toolWas = tool();
    });
    const unframe = app.frames.onFrame(draw);
    // A crop undone, done again or taken away shows another part of the document: it is fitted anew.
    const framed = () => Object.values(model.frame).join(' ');
    let frameWas = framed();
    const unlisten = model.listen(() => {
      const now = framed();
      if (now !== frameWas && tool() !== 'crop') fit();
      frameWas = now;
      app.frames.invalidate();
    });
    const untool = app.listen(app.frames.invalidate);
    const unnavigate = navigate(app, into, {
      zoomBy: (factor, at) => look(zoomAbout(view, factor, at ?? middle(), { min: 0.02, max: 32 })),
      panBy: (dx, dy) => look(panBy(view, dx, dy)),
      fit,
      actualSize: () => look(zoomAbout(view, 1 / view.scale, middle(), { min: 1, max: 1 })),
      frameSelection: () => (model.marquee ? look(fitInRoom(model.marquee, roomNow(), 36, { min: 0.02, max: 32 })) : fit()),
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
          case 'lasso':
            stroke = { kind: 'lasso', points: [p], last: p };
            return true;
          case 'wand':
            if (!model.selectLike(p.x, p.y)) say('The Magic wand selects only on the picture.');
            stroke = { kind: 'eat' };
            return true;
          case 'crop': {
            const box = cropBox();
            const handle = handleNear(box, p.x, p.y, 10 / view.scale);
            // A drag away from the box draws a new one from where it began.
            stroke = handle ? { kind: 'crop', handle, from: box, dx: 0, dy: 0 } : { kind: 'crop', handle: 'se', from: { x: Math.round(p.x), y: Math.round(p.y), width: 0, height: 0 }, dx: 0, dy: 0 };
            return true;
          }
          case 'shapes':
            stroke = { kind: 'shape', from: p, to: p };
            return true;
          case 'text':
            placeText(p);
            stroke = { kind: 'eat' };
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
        } else if (stroke.kind === 'lasso') {
          stroke.last = { x: stroke.last.x + dx / view.scale, y: stroke.last.y + dy / view.scale };
          stroke.points.push(stroke.last);
          app.frames.invalidate();
        } else if (stroke.kind === 'crop') {
          stroke.dx += dx / view.scale;
          stroke.dy += dy / view.scale;
          const from = stroke.from;
          cropping = from.width === 0 && from.height === 0 ? boxFrom(from, { x: from.x + stroke.dx, y: from.y + stroke.dy }, docBox) : resizeBox(from, stroke.handle, stroke.dx, stroke.dy, docBox);
          model.tell(false);
        } else if (stroke.kind === 'shape') {
          stroke.to = { x: stroke.to.x + dx / view.scale, y: stroke.to.y + dy / view.scale };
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
        if (one.kind === 'lasso') model.selectPath(one.points);
        if (one.kind === 'crop' && cropping && (cropping.width < 8 || cropping.height < 8)) cropping = null;
        if (one.kind === 'shape' && Math.hypot(one.to.x - one.from.x, one.to.y - one.from.y) > 2) model.drawShape(one.from, one.to);
        app.frames.invalidate();
      },
      dragCancel: () => {
        const one = stroke;
        stroke = null;
        if (one?.kind === 'move') model.changeLayer(one.layer, one.from, 'Move layer', false);
        if (one?.kind === 'paint') model.endStroke(one.layer, one.box, 'Brush');
        if (one?.kind === 'crop') cropping = null;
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
      into.style.cursor = { brush: 'none', eraser: 'none', move: 'move', marquee: 'crosshair', lasso: 'crosshair', wand: 'crosshair', crop: 'crosshair', shapes: 'crosshair', text: 'text', eyedropper: 'copy', hand: 'grab', zoom: altHeld ? 'zoom-out' : 'zoom-in' }[tool()] ?? '';
      status({ zoom: view.scale, at: pixelAt(p), colour: null });
      if (tool() === 'brush' || tool() === 'eraser') app.frames.invalidate();
    };
    const away = () => {
      hover = null;
      tell();
      app.frames.invalidate();
    };
    into.addEventListener('pointermove', point);
    into.addEventListener('pointerleave', away);
    addEventListener('keydown', keys);
    addEventListener('keyup', keys);
    return {
      resize(width, height, ratio) {
        const changed = width !== size.width || height !== size.height;
        size = { width, height, ratio };
        if (autoFit && changed) fit();
        else said();
        app.frames.invalidate();
      },
      shown: (now) => now && app.frames.invalidate(),
      dispose() {
        looks.disconnect();
        finishText();
        model.cropActions = null;
        untoolFit();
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
