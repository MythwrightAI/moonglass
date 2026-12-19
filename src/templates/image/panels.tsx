// The image editor's panels and frame parts: the canvas with its status line, the layers, the adjustments with a
// histogram, the history, the active layer's properties, the tools' rail and the tool's options.

import { useEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass, Tool } from '../../core/app.ts';
import type { Adjustments } from '../../core/imaging.ts';
import { BLENDS, histogramOf, NEUTRAL } from '../../core/imaging.ts';
import type { ImmediatePanel } from '../../core/immediate.ts';
import { panel } from '../../core/immediate.ts';
import { propertyGrid } from '../../core/props.ts';
import type { PropertyGrid } from '../../core/props.ts';
import { ImmediateView, SwatchPair, ToolStrip, useHeard } from '../../preact/index.ts';
import type { CanvasStatus } from './canvas.ts';
import { canvasSurface } from './canvas.ts';
import type { AdjustmentId, ShapeKind } from './info.ts';
import type { ImageModel } from './model.ts';
import { tooltip } from '../../core/tooltip.ts';

/** The canvas, its surface mounted once and told its size, with the status line under it. */
export function CanvasView({ app, model, say }: { app: MoonGlass; model: ImageModel; say: (text: string) => void }) {
  const holder = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState<CanvasStatus>({ zoom: 1, at: null, colour: null });
  useHeard((heard) => model.listen(heard));
  // The size of what is kept: the crop's, where there is one.
  const { width, height } = model.frame;
  useEffect(() => {
    const into = holder.current!;
    const surface = canvasSurface(app, model, setNow, say)(into);
    const watch = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width > 0 && entry.contentRect.height > 0) surface.resize(entry.contentRect.width, entry.contentRect.height, window.devicePixelRatio || 1);
    });
    watch.observe(into);
    return () => {
      watch.disconnect();
      surface.dispose();
    };
  }, []);
  return (
    <div class="ic">
      <div class="ic-host" ref={holder} aria-label={`Canvas: ${model.name}`} role="img" />
      <div class="ic-status">
        <span data-zoom>{Math.round(now.zoom * 100)}%</span>
        <span data-size>
          {width} × {height} px
        </span>
        <span>{now.at ? `x ${now.at.x}  y ${now.at.y}` : '—'}</span>
        <span class="ic-status-file">{model.name}</span>
      </div>
    </div>
  );
}

/** A small picture of a layer, drawn again when the layer changes. */
function Thumb({ model, id }: { model: ImageModel; id: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = canvas.current?.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, 48, 30);
    g.drawImage(model.layerCanvas(id), 0, 0, 48, 30);
  });
  return <canvas class="il-thumb" data-still ref={canvas} width={48} height={30} aria-hidden="true" />;
}

export function LayersView({ app, model }: { app: MoonGlass; model: ImageModel }) {
  useHeard((heard) => model.listen(heard));
  const [naming, setNaming] = useState<string | null>(null);
  const active = model.active;
  const keys = (event: KeyboardEvent) => {
    const at = model.state.layers.findIndex((one) => one.id === active?.id);
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (step) {
      const next = model.state.layers[Math.max(0, Math.min(model.state.layers.length - 1, at + step))];
      if (next) app.selection.select(`layer:${next.id}`, 'layers');
      event.preventDefault();
    } else if (event.key === 'Enter' && event.target === event.currentTarget && active) {
      setNaming(active.id);
      event.preventDefault();
    }
  };
  return (
    <div class="il">
      <div class="il-bar">
        {active && (
          <>
            <select class="il-blend" aria-label="Blend mode" value={active.blend} onChange={(event) => model.changeLayer(active.id, { blend: event.currentTarget.value as typeof active.blend }, 'Blend mode')}>
              {BLENDS.map((one) => (
                <option key={one} value={one}>
                  {one}
                </option>
              ))}
            </select>
            <label class="il-opacity">
              Opacity
              <input type="range" min={0} max={100} value={Math.round(active.opacity * 100)} aria-label="Layer opacity" onInput={(event) => model.changeLayer(active.id, { opacity: Number(event.currentTarget.value) / 100 }, 'Opacity', false)} onChange={() => model.commit(model.state, 'Opacity')} />
              <b>{Math.round(active.opacity * 100)}%</b>
            </label>
          </>
        )}
      </div>
      <ul class="il-list" role="listbox" aria-label="Layers" tabIndex={0} onKeyDown={keys}>
        {model.state.layers.map((one) => (
          <li key={one.id} role="option" aria-selected={one.id === active?.id} class="il-row" data-layer={one.id} onClick={() => app.selection.select(`layer:${one.id}`, 'layers')} onDblClick={() => setNaming(one.id)}>
            <button type="button" class="il-eye" aria-pressed={one.visible} aria-label={one.visible ? `Hide ${one.name}` : `Show ${one.name}`} onClick={(event) => (event.stopPropagation(), model.changeLayer(one.id, { visible: !one.visible }, one.visible ? 'Hide layer' : 'Show layer'))}>
              {one.visible ? '◉' : '○'}
            </button>
            <Thumb model={model} id={one.id} />
            {naming === one.id ? (
              <input
                spellcheck={false}
                class="il-name-edit"
                value={one.name}
                ref={(element) => element?.focus()}
                aria-label="Layer name"
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur();
                  if (event.key === 'Escape') setNaming(null);
                  event.stopPropagation();
                }}
                onBlur={(event) => {
                  const name = event.currentTarget.value.trim();
                  setNaming(null);
                  if (name && name !== one.name) model.changeLayer(one.id, { name }, 'Rename layer');
                }}
              />
            ) : (
              <span class="il-name">{one.name}</span>
            )}
            <span class="il-meta">{one.blend === 'normal' ? '' : one.blend}</span>
          </li>
        ))}
      </ul>
      <div class="il-foot">
        {(
          [
            ['image.layer.new', 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z', 'New layer'],
            ['image.layer.duplicate', 'M8 3h11a2 2 0 0 1 2 2v11h-2V5H8zM5 7h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zm0 2v10h10V9z', 'Duplicate layer'],
            ['image.layer.up', 'M12 4l6 6-1.4 1.4L13 7.8V20h-2V7.8l-3.6 3.6L6 10z', 'Move layer up'],
            ['image.layer.down', 'M12 20l-6-6 1.4-1.4 3.6 3.6V4h2v12.2l3.6-3.6L18 14z', 'Move layer down'],
            ['image.layer.delete', 'M9 3h6l1 2h4v2H4V5h4zM6 8h12l-1 13H7zm3 2v9h2v-9zm4 0v9h2v-9z', 'Delete layer'],
          ] as const
        ).map(([command, path, name]) => (
          <button key={command} type="button" class="il-button" aria-label={name} {...tooltip(name)} onClick={() => app.run(command)}>
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
              <path d={path} fill="currentColor" />
            </svg>
          </button>
        ))}
      </div>
    </div>
  );
}

type Slider = [keyof Adjustments, string, number, number, number];

/** Each adjustment the template has, by its id in `adjustments`: the sliders it shows. */
const SLIDERS_OF: Record<AdjustmentId, Slider[]> = {
  brightness: [['brightness', 'Brightness', -100, 100, 1]],
  contrast: [['contrast', 'Contrast', -100, 100, 1]],
  exposure: [['exposure', 'Exposure', -2, 2, 0.05]],
  saturation: [['saturation', 'Saturation', -100, 100, 1]],
  hue: [['hue', 'Hue', -180, 180, 1]],
  temperature: [['warmth', 'Temperature', -100, 100, 1]],
  vibrance: [['vibrance', 'Vibrance', -100, 100, 1]],
  levels: [
    ['levelsBlack', 'Levels: black', 0, 200, 1],
    ['levelsWhite', 'Levels: white', 55, 255, 1],
  ],
  curves: [['curve', 'Curve: midtones', -100, 100, 1]],
  blur: [['blur', 'Blur', 0, 20, 0.5]],
  vignette: [['vignette', 'Vignette', 0, 100, 1]],
};

/** The adjustments as an immediate panel: each slider changes the picture as it moves, and is one step when let go. */
export function adjustmentsPanel(model: ImageModel, shown: readonly AdjustmentId[]): ImmediatePanel {
  const sliders = shown.flatMap((id) => SLIDERS_OF[id]);
  const effects = new Set<keyof Adjustments>(['blur', 'vignette']);
  sliderCache.set(model, sliders);
  const made = panel('Adjustments', (ui) => {
    if (sliders.some(([key]) => !effects.has(key))) ui.heading('Light and colour');
    const next = { ...model.state.adjust };
    let headed = false;
    for (const [key, label, min, max, step] of sliders) {
      if (effects.has(key) && !headed) {
        ui.heading('Effects');
        headed = true;
      }
      next[key] = ui.slider(label, min, max, { step, init: NEUTRAL[key], reset: NEUTRAL[key], released: (now) => keepAdjusted(model, key, now, label) });
    }
    if (!sliders.length) return void ui.heading('No adjustments in this editor');
    if (ui.button('Reset all')) return void queueMicrotask(() => resetAdjustments(model, made));
    if (sliders.some(([key]) => next[key] !== model.state.adjust[key])) queueMicrotask(() => model.show({ ...model.state, adjust: next }));
  });
  // An undo puts the sliders back where the state has them.
  model.listen(() => {
    for (const [key, label] of sliders) made.state.set(label, model.state.adjust[key]);
  });
  return made;
}

const sliderCache = new WeakMap<ImageModel, Slider[]>();

/**
 * A slider let go at `now`: one step, at that value. A double click sets it and lets it go at once, before the panel is
 * drawn again and the state has it (moonglass-190); where the state has it already, the step is the state as it is shown.
 */
function keepAdjusted(model: ImageModel, key: keyof Adjustments, now: number, label: string): void {
  const { state } = model;
  model.commit(state.adjust[key] === now ? state : { ...state, adjust: { ...state.adjust, [key]: now } }, label);
}

/** Every adjustment back to none: one step. */
export function resetAdjustments(model: ImageModel, made: ImmediatePanel): boolean {
  for (const [key, label] of sliderCache.get(model) ?? []) made.state.set(label, NEUTRAL[key]);
  if ((Object.keys(NEUTRAL) as (keyof Adjustments)[]).every((key) => model.state.adjust[key] === NEUTRAL[key])) return false;
  model.commit({ ...model.state, adjust: { ...NEUTRAL } }, 'Reset adjustments');
  return true;
}

export function AdjustmentsView({ app, model, adjust }: { app: MoonGlass; model: ImageModel; adjust: ImmediatePanel }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const surface = canvas.current!;
    const g = surface.getContext('2d')!;
    const small = document.createElement('canvas');
    small.width = 160;
    small.height = 100;
    const sg = small.getContext('2d', { willReadFrequently: true })!;
    let owed = true;
    const draw = () => {
      if (!owed) return;
      owed = false;
      sg.clearRect(0, 0, 160, 100);
      sg.drawImage(model.compose(), 0, 0, 160, 100);
      const made = histogramOf(sg.getImageData(0, 0, 160, 100).data, 64);
      const most = Math.max(1, ...made.r, ...made.g, ...made.b);
      const [w, h] = [surface.width, surface.height];
      g.clearRect(0, 0, w, h);
      g.globalCompositeOperation = 'lighter';
      for (const [values, colour] of [[made.r, 'rgba(255,70,70,0.6)'], [made.g, 'rgba(70,255,120,0.55)'], [made.b, 'rgba(80,140,255,0.65)']] as const) {
        g.fillStyle = colour;
        g.beginPath();
        g.moveTo(0, h);
        values.forEach((v, i) => g.lineTo((i / 63) * w, h - (v / most) ** 0.7 * (h - 4)));
        g.lineTo(w, h);
        g.fill();
      }
      g.globalCompositeOperation = 'source-over';
    };
    const unframe = app.frames.onFrame(draw);
    const unlisten = model.listen(() => (owed = true));
    app.frames.invalidate();
    return () => {
      unframe();
      unlisten();
    };
  }, []);
  return (
    <div class="ia">
      <canvas class="ia-histogram" data-still ref={canvas} width={280} height={70} aria-label="Histogram" role="img" />
      <ImmediateView panel={adjust} />
    </div>
  );
}

export function HistoryView({ model }: { model: ImageModel }) {
  useHeard((heard) => model.history.listen(heard));
  const steps = model.history.list();
  return (
    <ol class="ih" aria-label="History">
      {steps.map((one, i) => (
        <li key={i}>
          <button type="button" class="ih-step" aria-current={one.now ? 'step' : undefined} data-later={steps.findIndex((s) => s.now) < i ? '' : undefined} onClick={() => model.jump(i)}>
            {one.label}
          </button>
        </li>
      ))}
    </ol>
  );
}

export function propertiesGrid(model: ImageModel): PropertyGrid {
  return propertyGrid(
    'Properties',
    (g) => {
      const one = model.active;
      if (!one) return g.empty('Select a layer in Layers.');
      g.section(one.name);
      g.text('Name', () => one.name, (name) => model.changeLayer(one.id, { name }, 'Rename layer'));
      g.toggle('Visible', () => one.visible, (on) => model.changeLayer(one.id, { visible: on }, on ? 'Show layer' : 'Hide layer'));
      g.number('Opacity', () => one.opacity, (opacity) => model.changeLayer(one.id, { opacity }, 'Opacity', false), { min: 0, max: 1, step: 0.01, percent: true, released: () => model.commit(model.state, 'Opacity') });
      g.choice('Blend', BLENDS, () => one.blend, (blend) => model.changeLayer(one.id, { blend }, 'Blend mode'));
      g.number('X', () => one.x, (x) => model.changeLayer(one.id, { x }, 'Move layer', false), { min: -model.width, max: model.width, step: 1, unit: 'px', released: () => model.commit(model.state, 'Move layer') });
      g.number('Y', () => one.y, (y) => model.changeLayer(one.id, { y }, 'Move layer', false), { min: -model.height, max: model.height, step: 1, unit: 'px', released: () => model.commit(model.state, 'Move layer') });
      g.section('Document');
      g.read('Size', () => `${model.frame.width} × ${model.frame.height}`);
      g.read('Layers', () => model.state.layers.length);
      g.read('Strokes', () => model.state.paint.length);
    },
    { listen: (heard) => model.listen(heard) },
  );
}

const ICONS: Record<string, string> = {
  move: 'M12 2l3 3h-2v6h6V9l3 3-3 3v-2h-6v6h2l-3 3-3-3h2v-6H5v2l-3-3 3-3v2h6V5H9z',
  marquee: 'M3 3h4v2H5v2H3zm6 0h6v2H9zm8 0h4v4h-2V5h-2zM3 9h2v6H3zm16 0h2v6h-2zM3 17h2v2h2v2H3zm16 0h2v4h-4v-2h2zM9 19h6v2H9z',
  brush: 'M20.7 3.3a1 1 0 0 0-1.4 0L10 12.6l1.4 1.4 9.3-9.3a1 1 0 0 0 0-1.4zM8.6 13.4c-1.9 0-3.4 1.5-3.4 3.4 0 1.2-.8 2.1-2.2 2.6 1.1 1 2.5 1.6 4.1 1.6 2.6 0 4.6-2 4.6-4.6z',
  eraser: 'M16.2 3.6l4.2 4.2a2 2 0 0 1 0 2.8L11 20H6.5l-3-3a2 2 0 0 1 0-2.8L13.4 3.6a2 2 0 0 1 2.8 0zM9 11.6l-4.1 4.1 2.4 2.3h2.9l2.9-2.9z',
  eyedropper: 'M19.4 4.6a2.6 2.6 0 0 0-3.7 0l-2.4 2.4-1.4-1.4-1.4 1.4 1.4 1.4-7.4 7.4V19h3.2l7.4-7.4 1.4 1.4 1.4-1.4-1.4-1.4 2.4-2.4a2.6 2.6 0 0 0 0-3.7z',
  lasso: 'M12 4c4.4 0 8 2.2 8 5s-3.6 5-8 5c-.8 0-1.6-.1-2.3-.2-.3 1.6-1.2 3.4-3.2 4.7l-1-1.6c1.3-.9 2-2 2.2-3.5C5.5 12.4 4 10.8 4 9c0-2.8 3.6-5 8-5zm0 2C8.7 6 6 7.4 6 9s2.7 3 6 3 6-1.4 6-3-2.7-3-6-3z',
  wand: 'M5 19l9.5-9.5 1.4 1.4L6.4 20.4zM16 3l.9 2.1L19 6l-2.1.9L16 9l-.9-2.1L13 6l2.1-.9zm4 6l.6 1.4L22 11l-1.4.6L20 13l-.6-1.4L18 11l1.4-.6zM10 2l.6 1.4L12 4l-1.4.6L10 6l-.6-1.4L8 4l1.4-.6z',
  crop: 'M6 2h2v14h14v2h-4v4h-2v-4H6zm4 4h8v8h-2V8h-6z',
  shapes: 'M3 13h8v8H3zm2 2v4h4v-4zM17 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM13 21l4-7 4 7z',
  text: 'M5 4h14v4h-2V6h-4v12h2v2H9v-2h2V6H7v2H5z',
  hand: 'M9 3a1.5 1.5 0 0 1 3 0v7h1V4a1.5 1.5 0 0 1 3 0v6h1V6a1.5 1.5 0 0 1 3 0v8c0 4-3 7-7 7-2.4 0-4.4-1.2-5.7-3.1L4 13.6a1.5 1.5 0 0 1 2.5-1.6L8 14V5a1 1 0 0 1 1 0z',
  zoom: 'M10 3a7 7 0 0 1 5.6 11.2l5.6 5.6-1.4 1.4-5.6-5.6A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm-1 2h2v2h2v2h-2v2H9v-2H7V9h2z',
};

function icon(tool: Tool) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path transform={tool.id === 'wand' ? 'translate(-1.5 .8)' : tool.id === 'crop' ? 'translate(-2 0)' : undefined} d={ICONS[tool.id] ?? ''} fill="currentColor" />
    </svg>
  );
}

export function ToolsRail({ app, model }: { app: MoonGlass; model: ImageModel }) {
  useHeard((heard) => model.listen(heard));
  return (
    <>
      <ToolStrip app={app} icon={icon} vertical label="Tools" />
      <div class="it-colours">
        <SwatchPair
          front={model.brush.colour}
          back={model.brush.back}
          labels={{ front: 'Brush colour', back: 'Background colour' }}
          onChange={(which, colour) => {
            if (which === 'front') model.brush.colour = colour;
            else model.brush.back = colour;
            model.tell(false);
          }}
          onSwap={() => app.run('image.colours.swap')}
          onReset={() => app.run('image.colours.reset')}
          swapSaid="Swap the colours (X)"
          resetSaid="Default colours (D)"
        />
      </div>
    </>
  );
}

const HINTS: Record<string, string> = {
  move: 'Drag to move the active layer; the arrows nudge it a pixel, ten with Shift.',
  marquee: 'Drag to select a box. Delete clears it on the active layer; Ctrl+D lets go of it.',
  eyedropper: 'Click the picture to take its colour for the brush.',
  hand: 'Drag to pan. Hold Space with any tool to pan too.',
  zoom: 'Click to zoom in, Alt and click to zoom out; 0 fits the picture, 1 shows it at 100%.',
  lasso: 'Drag round what to select. Delete clears it on the active layer; Ctrl+D or Esc lets go of it.',
  text: 'Click to place a text layer and type; Enter or Esc ends it, Shift+Enter starts a new line.',
};

export function OptionsBar({ app, model, swatches, shapes }: { app: MoonGlass; model: ImageModel; swatches: readonly string[]; shapes: readonly ShapeKind[] }) {
  useHeard((heard) => app.listen(heard));
  useHeard((heard) => model.listen(heard));
  const tool = app.tool ?? 'brush';
  const name = app.tools.get(tool)?.name ?? tool;
  const range = (label: string, value: number, min: number, max: number, set: (n: number) => void, shown: string) => (
    <label class="io-range">
      {label}
      <input type="range" min={min} max={max} value={value} aria-label={label} onInput={(event) => (set(Number(event.currentTarget.value)), model.tell(false))} />
      <b>{shown}</b>
    </label>
  );
  return (
    <>
      <span class="io-tool">{name}</span>
      {tool === 'brush' || tool === 'eraser' ? (
        <>
          {range('Size', model.brush.size, 1, 300, (n) => (model.brush.size = n), `${model.brush.size} px`)}
          {range('Hardness', Math.round(model.brush.hardness * 100), 0, 100, (n) => (model.brush.hardness = n / 100), `${Math.round(model.brush.hardness * 100)}%`)}
          {range('Opacity', Math.round(model.brush.opacity * 100), 1, 100, (n) => (model.brush.opacity = n / 100), `${Math.round(model.brush.opacity * 100)}%`)}
          {tool === 'brush' && (
            <span class="io-swatches" role="radiogroup" aria-label="Brush colour" data-offered="">
              {swatches.map((one) => (
                <button key={one} type="button" role="radio" aria-checked={model.brush.colour === one} aria-label={one} style={{ background: one }} onClick={() => ((model.brush.colour = one), model.tell(false))} />
              ))}
              <input type="color" value={model.brush.colour} aria-label="Any colour" onInput={(event) => ((model.brush.colour = event.currentTarget.value), model.tell(false))} />
            </span>
          )}
          <span class="io-hint">[ and ] change the size</span>
        </>
      ) : tool === 'wand' ? (
        <>
          {range('Tolerance', model.tolerance, 0, 255, (n) => (model.tolerance = n), String(model.tolerance))}
          <span class="io-hint">Click the picture to select its like colours; Shift+] and Shift+[ take more or fewer.</span>
        </>
      ) : tool === 'crop' ? (
        <>
          <span class="io-hint">
            {(() => {
              const box = model.cropActions?.pending() ?? model.frame;
              return `${box.width} × ${box.height} px. Drag the handles, or a new box.`;
            })()}
          </span>
          <button type="button" class="io-button io-apply" onClick={() => app.run('image.crop.apply')}>
            Apply (Enter)
          </button>
          <button type="button" class="io-button" onClick={() => app.run('image.select.none')}>
            Cancel (Esc)
          </button>
        </>
      ) : tool === 'shapes' ? (
        <>
          <span class="io-shapes" role="radiogroup" aria-label="Shape">
            {shapes.map((one) => (
              <button key={one} type="button" role="radio" aria-checked={model.shape === one} onClick={() => ((model.shape = one), model.tell(false))}>
                {one}
              </button>
            ))}
          </span>
          {range('Line', model.brush.size, 1, 300, (n) => (model.brush.size = n), `${Math.max(1, Math.round(model.brush.size / 4))} px`)}
          <span class="io-hint">Drag to draw it in the brush's colour on the active layer.</span>
        </>
      ) : tool === 'text' ? (
        <>
          {range('Size', model.textSize, 8, 300, (n) => (model.textSize = n), `${model.textSize} px`)}
          <span class="io-hint">{HINTS.text}</span>
        </>
      ) : (
        <span class="io-hint">{HINTS[tool] ?? ''}</span>
      )}
    </>
  );
}
