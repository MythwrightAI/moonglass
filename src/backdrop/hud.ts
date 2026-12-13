// The inspector's targeting display (decision 0016): hover a backdrop's bubble or petal and a reticle locks onto it, a
// thin leader runs from its rim out at 45° and then level to a compact label of its readout, in mono type, and it
// tracks the thing as it drifts. On its own canvas, above the backdrop and below the page's content, passed through by
// the pointer like the backdrop. Lines are one device pixel, set on the device pixel grid, so nothing is blurred.
//
// It listens to the pointer on the document (the backdrop takes no pointer), hit-tests the scene's model (`inspect`),
// and is skipped over the page's content and anything a person can press. Nothing runs while nothing is hovered and the
// pointer is still. A tap shows a thing for three seconds.

import type { Readout } from '../core/inspect.ts';
import { headerOf, placeLabel } from '../core/inspect.ts';

export interface HudAsk {
  /** The backdrop's canvas: the display's canvas is put just after it, so it is drawn above it. */
  after: HTMLCanvasElement;
  inspect(x: number, y: number): Readout | null;
  track(id: number): Readout | null;
  /** Whether inspecting is on now (the full tier, the backdrop running). */
  active(): boolean;
  /** Asks for a frame (the display draws in the layer's frames). */
  wake(): void;
}

export interface HudState {
  id: number | null;
  readout: Readout | null;
  phase: 'none' | 'locking' | 'locked' | 'rupture' | 'leaving';
  /** Where the label was last drawn, in CSS pixels. */
  label: { x: number; y: number; width: number; height: number } | null;
}

const SNAP_MS = 160;
const LEAVE_MS = 220;
const RUPTURE_MS = 700;
const TAP_MS = 3000;
const LABEL_WIDTH = 214;
const ROW = 14;
const PRESSABLE = 'a, button, input, textarea, select, label, summary, [role="button"], [role="link"], [role="tab"], [contenteditable=""], [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

export interface Hud {
  /** Draws a frame, if there is anything to draw; `now` in milliseconds. */
  frame(now: number): void;
  state(): HudState;
  dispose(): void;
}

export function mountHud(ask: HudAsk): Hud {
  const canvas = document.createElement('canvas');
  canvas.className = 'mg-backdrop-hud';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: 'var(--mg-backdrop-z, -1)', display: 'block' });
  ask.after.after(canvas);
  const ctx = canvas.getContext('2d')!;
  let ratio = 1;
  let pointer: { x: number; y: number; touch: boolean } | null = null;
  let locked: { id: number; since: number; until: number | null } | null = null;
  let readout: Readout | null = null;
  let phase: HudState['phase'] = 'none';
  let endedAt = 0;
  let leavingAt = 0;
  let drawnLabel: HudState['label'] = null;
  let dirty = false;

  const fit = () => {
    ratio = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    dirty = true;
  };
  fit();

  const pressable = (x: number, y: number) => Boolean(document.elementFromPoint(x, y)?.closest(PRESSABLE));
  const lockAt = (x: number, y: number, until: number | null) => {
    if (!ask.active() || pressable(x, y)) return false;
    const hit = ask.inspect(x, y);
    if (!hit) return false;
    if (locked?.id !== hit.id) {
      locked = { id: hit.id, since: performance.now(), until };
      phase = 'locking';
    } else if (until) locked.until = until;
    readout = hit;
    ask.wake();
    return true;
  };
  const release = () => {
    if (!locked || phase === 'rupture') return;
    locked = null;
    phase = 'leaving';
    leavingAt = performance.now();
    ask.wake();
  };

  const onMove = (event: PointerEvent) => {
    pointer = { x: event.clientX, y: event.clientY, touch: event.pointerType === 'touch' };
    if (pointer.touch) return;
    if (locked && readout && !readout.ended && Math.hypot(pointer.x - readout.x, pointer.y - readout.y) <= readout.reach * 1.25 + 4) return;
    if (!lockAt(pointer.x, pointer.y, null)) release();
  };
  const onDown = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') return;
    lockAt(event.clientX, event.clientY, performance.now() + TAP_MS);
  };
  const onLeave = () => {
    pointer = null;
    release();
  };
  document.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerdown', onDown, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  window.addEventListener('blur', onLeave);
  window.addEventListener('resize', fit);

  const accent = () => getComputedStyle(document.documentElement).getPropertyValue('--mg-accent').trim() || '#46e3ff';
  /** A coordinate on the device pixel grid's middle, so a one-pixel line is one pixel and not two half ones. */
  const crisp = (v: number) => (Math.round(v * ratio) + 0.5) / ratio;
  const line = (points: [number, number][]) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(crisp(x), crisp(y)) : ctx.moveTo(crisp(x), crisp(y))));
    ctx.stroke();
  };

  const draw = (now: number) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawnLabel = null;
    if (!readout || phase === 'none') return;
    let alpha = 1;
    let snap = 1;
    if (phase === 'locking') snap = Math.min(1, (now - (locked?.since ?? now)) / SNAP_MS);
    if (phase === 'leaving') alpha = Math.max(0, 1 - (now - leavingAt) / LEAVE_MS);
    if (phase === 'rupture') alpha = Math.max(0, 1 - Math.max(0, now - endedAt - RUPTURE_MS * 0.6) / (RUPTURE_MS * 0.4));
    const eased = 1 - (1 - snap) ** 3;
    const colour = phase === 'rupture' ? '#ff5a6e' : accent();
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = colour;
    ctx.fillStyle = colour;
    ctx.lineWidth = 1 / ratio;
    const { x, y } = readout;
    const reach = Math.max(10, readout.reach);
    // The reticle: four corner brackets, snapping in from wider, and a tick at each side.
    const half = (reach + 6) * (1 + 0.6 * (1 - eased)) * (phase === 'rupture' ? 1 + (now - endedAt) / RUPTURE_MS : 1);
    const arm = Math.min(14, half * 0.45);
    ctx.globalAlpha = alpha * eased;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      line([[x + sx * half, y + sy * (half - arm)], [x + sx * half, y + sy * half], [x + sx * (half - arm), y + sy * half]]);
    }
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) line([[x + dx * (half + 3), y + dy * (half + 3)], [x + dx * (half + 7), y + dy * (half + 7)]]);
    // The label: header, fields, the bar.
    const rows = phase === 'rupture' ? 0 : readout.fields.length;
    const height = 22 + rows * ROW + (readout.bar && phase !== 'rupture' ? 26 : 0) + 6;
    const view = { width: window.innerWidth, height: window.innerHeight };
    const place = placeLabel(x, y, reach, { width: LABEL_WIDTH, height }, view);
    line([[place.from.x, place.from.y], [place.elbow.x, place.elbow.y], [place.to.x, place.to.y]]);
    ctx.fillRect(Math.round(place.from.x) - 1, Math.round(place.from.y) - 1, 3, 3);
    const box = { x: Math.round(place.box.x), y: Math.round(place.box.y), width: LABEL_WIDTH, height };
    drawnLabel = box;
    ctx.globalAlpha = alpha * eased * 0.82;
    ctx.fillStyle = 'rgb(4, 10, 18)';
    ctx.fillRect(box.x, box.y, box.width, box.height);
    ctx.globalAlpha = alpha * eased;
    ctx.fillStyle = colour;
    // Its edges: a bright left edge, ticks along the top, and faint scanlines across.
    line([[box.x, box.y], [box.x, box.y + box.height]]);
    line([[box.x, box.y], [box.x + box.width, box.y]]);
    ctx.globalAlpha = alpha * eased * 0.55;
    for (let tx = box.x + 6; tx < box.x + box.width; tx += 6) line([[tx, box.y], [tx, box.y + (tx % 30 === 0 ? 4 : 2)]]);
    ctx.globalAlpha = alpha * eased * 0.06;
    for (let sy = box.y + 2; sy < box.y + box.height; sy += 2) ctx.fillRect(box.x, sy, box.width, 1 / ratio);
    ctx.globalAlpha = alpha * eased;
    ctx.textBaseline = 'middle';
    const mono = 'ui-monospace, "Cascadia Code", "SF Mono", Consolas, monospace';
    ctx.font = `600 11px ${mono}`;
    ctx.textAlign = 'left';
    ctx.fillText(phase === 'rupture' ? 'RUPTURE' : headerOf(readout), box.x + 9, box.y + 12);
    if (readout.tag && phase !== 'rupture') {
      ctx.textAlign = 'right';
      ctx.font = `600 9px ${mono}`;
      ctx.fillText(readout.tag, box.x + box.width - 8, box.y + 12);
    }
    let at = box.y + 22 + ROW / 2;
    for (const [name, value] of phase === 'rupture' ? [] : readout.fields) {
      ctx.textAlign = 'left';
      ctx.font = `500 9px ${mono}`;
      ctx.globalAlpha = alpha * eased * 0.7;
      ctx.fillText(name.toUpperCase(), box.x + 9, at);
      ctx.textAlign = 'right';
      ctx.font = `500 11px ${mono}`;
      ctx.globalAlpha = alpha * eased;
      ctx.fillStyle = '#e8f6ff';
      ctx.fillText(value, box.x + box.width - 8, at);
      ctx.fillStyle = colour;
      at += ROW;
    }
    if (readout.bar && phase !== 'rupture') {
      const { name, share, said, alarm } = readout.bar;
      const warn = alarm ? '#ffb547' : colour;
      ctx.textAlign = 'left';
      ctx.font = `600 9px ${mono}`;
      ctx.fillStyle = warn;
      ctx.fillText(name.toUpperCase(), box.x + 9, at + 2);
      ctx.textAlign = 'right';
      ctx.font = `600 11px ${mono}`;
      ctx.fillText(said, box.x + box.width - 8, at + 2);
      const cells = 24;
      const cell = (box.width - 17) / cells;
      for (let i = 0; i < cells; i += 1) {
        ctx.globalAlpha = alpha * eased * (i < Math.round(share * cells) ? 1 : 0.18);
        ctx.fillRect(Math.round(box.x + 9 + i * cell), Math.round(at + 10), Math.max(1, Math.floor(cell) - 1), 4);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = colour;
    }
    ctx.globalAlpha = 1;
  };

  return {
    frame(now) {
      if (!ask.active() && phase !== 'none') {
        locked = null;
        phase = 'none';
        readout = null;
        dirty = true;
      }
      if (phase === 'none') {
        if (dirty) {
          draw(now);
          dirty = false;
        }
        return;
      }
      if (locked && phase !== 'rupture') {
        const now2 = ask.track(locked.id);
        if (now2?.ended === 'rupture') {
          readout = { ...now2, x: readout?.x ?? now2.x, y: readout?.y ?? now2.y, reach: readout?.reach ?? now2.reach };
          phase = 'rupture';
          endedAt = now;
        } else if (!now2 || now2.ended) release();
        else {
          readout = now2;
          if (phase === 'locking' && now - locked.since >= SNAP_MS) phase = 'locked';
          // The pointer kept still while the thing drifted from under it: let it go (a tap holds it its three seconds).
          const held = locked.until !== null;
          if (held ? now > (locked.until ?? 0) : !pointer || Math.hypot(pointer.x - readout.x, pointer.y - readout.y) > readout.reach * 1.25 + 4) release();
        }
      }
      if (phase === 'rupture' && now - endedAt > RUPTURE_MS) {
        locked = null;
        phase = 'none';
        readout = null;
      }
      if (phase === 'leaving' && now - leavingAt > LEAVE_MS) {
        phase = 'none';
        readout = null;
      }
      draw(now);
      if (phase !== 'none') ask.wake();
    },
    state: () => ({ id: locked?.id ?? null, readout, phase, label: drawnLabel }),
    dispose() {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerdown', onDown);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
      window.removeEventListener('resize', fit);
      canvas.remove();
    },
  };
}
