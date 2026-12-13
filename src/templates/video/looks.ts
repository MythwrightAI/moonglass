// The sample media's pictures: test patterns drawn on a 2D canvas at a time in their clip, so a playing preview moves
// and every clip reads at once as what it is. Nothing is fetched; a thumbnail is a pattern drawn small.

import type { Look } from './info.ts';

type G = CanvasRenderingContext2D;

/**
 * A length a canvas call takes that must not be negative (a radius, a font size): nought or more, never NaN. A size
 * derived from a box that measured nothing (a hidden or tiny panel) is negative, and `arc` and `createRadialGradient`
 * throw on a negative radius.
 */
export const atLeast = (low: number, value: number): number => (Number.isFinite(value) ? Math.max(low, value) : low);

const bars = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'];

/** Draws `look` at `t` seconds into its source, filling `w` by `h`. */
export function drawLook(g: G, look: Look, w: number, h: number, t: number, hue: number): void {
  // A box that measured nothing (a hidden or squeezed preview) draws nothing: its sizes would be nought or negative,
  // and a step of w / 24 along nought would never end.
  if (!(w >= 1 && h >= 1)) return;
  switch (look) {
    case 'bars': {
      const bw = w / bars.length;
      bars.forEach((one, i) => {
        g.fillStyle = one;
        g.fillRect(i * bw, 0, bw + 1, h * 0.67);
      });
      const under = ['#0000c0', '#131313', '#c000c0', '#131313', '#00c0c0', '#131313', '#c0c0c0'];
      under.forEach((one, i) => {
        g.fillStyle = one;
        g.fillRect(i * bw, h * 0.67, bw + 1, h * 0.08);
      });
      const ramp = g.createLinearGradient(0, 0, w, 0);
      ramp.addColorStop(0, '#000');
      ramp.addColorStop(1, '#fff');
      g.fillStyle = ramp;
      g.fillRect(0, h * 0.75, w, h * 0.25);
      const x = ((t * 0.18) % 1) * w;
      g.fillStyle = 'rgba(255,255,255,0.9)';
      g.fillRect(x, h * 0.75, Math.max(2, w * 0.01), h * 0.25);
      break;
    }
    case 'gradient': {
      const sky = g.createLinearGradient(0, 0, w * (0.6 + 0.4 * Math.sin(t * 0.4)), h);
      sky.addColorStop(0, `hsl(${(hue + t * 12) % 360} 70% 18%)`);
      sky.addColorStop(0.55, `hsl(${(hue + 120 + t * 12) % 360} 75% 40%)`);
      sky.addColorStop(1, `hsl(${(hue + 200 + t * 12) % 360} 80% 12%)`);
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'screen';
      for (let i = 0; i < 4; i += 1) {
        const band = g.createLinearGradient(0, h * (0.2 + i * 0.12), 0, h * (0.35 + i * 0.12));
        band.addColorStop(0, 'rgba(0,0,0,0)');
        band.addColorStop(0.5, `hsla(${140 + i * 25} 90% 60% / 0.35)`);
        band.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = band;
        g.beginPath();
        g.moveTo(0, h * (0.3 + i * 0.1));
        for (let x = 0; x <= w; x += w / 24) g.lineTo(x, h * (0.27 + i * 0.1) + Math.sin(x / w * 6 + t * (0.6 + i * 0.2)) * h * 0.06);
        g.lineTo(w, h);
        g.lineTo(0, h);
        g.fill();
      }
      g.globalCompositeOperation = 'source-over';
      break;
    }
    case 'city': {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#1b2350');
      sky.addColorStop(0.6, '#c8577a');
      sky.addColorStop(1, '#f2a65a');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,236,190,0.9)';
      g.beginPath();
      g.arc(w * 0.7, h * 0.55, atLeast(0, h * 0.09), 0, Math.PI * 2);
      g.fill();
      for (const [depth, shade] of [[0.25, '#3a2b55'], [0.55, '#241a3a'], [1, '#120d1f']] as const) {
        g.fillStyle = shade;
        const shift = (t * 30 * depth) % (w * 0.12);
        for (let i = -1; i < 14; i += 1) {
          const bw = w * 0.07 * (0.8 + ((i * 37) % 7) / 10);
          const bh = h * (0.15 + ((i * 53 + depth * 10) % 9) / 30) * (0.6 + depth * 0.5);
          g.fillRect(i * w * 0.08 - shift, h * 0.8 - bh, bw, bh + h * 0.2);
        }
      }
      g.fillStyle = 'rgba(255,214,120,0.7)';
      for (let i = 0; i < 40; i += 1) if ((i * 7 + Math.floor(t * 2)) % 5) g.fillRect(((i * 97) % 100) / 100 * w, h * (0.6 + ((i * 31) % 18) / 100), w * 0.006, h * 0.01);
      g.fillStyle = '#0b1424';
      g.fillRect(0, h * 0.86, w, h * 0.14);
      g.fillStyle = 'rgba(242,166,90,0.25)';
      for (let i = 0; i < 6; i += 1) g.fillRect(w * 0.62 + Math.sin(t * 2 + i) * w * 0.03, h * (0.88 + i * 0.018), w * 0.16 - i * w * 0.02, h * 0.006);
      break;
    }
    case 'waves': {
      g.fillStyle = '#04202e';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9; i += 1) {
        g.fillStyle = `hsla(${190 + i * 4} 70% ${18 + i * 6}% / 0.9)`;
        g.beginPath();
        const base = h * (0.25 + i * 0.09);
        g.moveTo(0, h);
        for (let x = 0; x <= w; x += w / 40) g.lineTo(x, base + Math.sin(x / w * (4 + i) + t * (1.2 + i * 0.25)) * h * 0.025 * (1 + i * 0.3));
        g.lineTo(w, h);
        g.fill();
      }
      g.fillStyle = 'rgba(255,255,255,0.5)';
      for (let i = 0; i < 30; i += 1) g.fillRect((((i * 61 + t * 40) % w) + w) % w, h * (0.5 + ((i * 17) % 40) / 100), w * 0.02, 1.5);
      break;
    }
    case 'countdown': {
      g.fillStyle = '#d8d2c4';
      g.fillRect(0, 0, w, h);
      const n = Math.max(1, 8 - Math.floor(t));
      const r = atLeast(0, Math.min(w, h) * 0.38);
      g.fillStyle = '#9e978a';
      g.beginPath();
      g.moveTo(w / 2, h / 2);
      g.arc(w / 2, h / 2, r * 1.6, -Math.PI / 2, -Math.PI / 2 + (t % 1) * Math.PI * 2);
      g.fill();
      g.strokeStyle = '#1d1b18';
      g.lineWidth = Math.max(1, h * 0.012);
      for (const k of [1, 0.82]) {
        g.beginPath();
        g.arc(w / 2, h / 2, r * k, 0, Math.PI * 2);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(0, h / 2);
      g.lineTo(w, h / 2);
      g.moveTo(w / 2, 0);
      g.lineTo(w / 2, h);
      g.stroke();
      g.fillStyle = '#1d1b18';
      g.font = `700 ${Math.round(atLeast(1, r * 1.1))}px ui-monospace, monospace`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(n), w / 2, h / 2 + r * 0.05);
      g.textAlign = 'start';
      g.textBaseline = 'alphabetic';
      break;
    }
    case 'title': {
      // A lower third, clear above, to be laid over the picture below it.
      const k = Math.min(1, t * 2.5);
      g.fillStyle = `hsla(${hue} 80% 55% / 0.92)`;
      g.fillRect(w * 0.06, h * 0.72, w * 0.36 * k, h * 0.11);
      g.fillStyle = 'rgba(6,10,20,0.78)';
      g.fillRect(w * 0.06, h * 0.83, w * 0.3 * k, h * 0.06);
      if (k > 0.6) {
        g.fillStyle = '#fff';
        g.font = `700 ${Math.round(atLeast(1, h * 0.055))}px system-ui, sans-serif`;
        g.fillText('MARA OKONJO', w * 0.08, h * 0.795);
        g.fillStyle = '#c9d3ea';
        g.font = `${Math.round(atLeast(1, h * 0.035))}px system-ui, sans-serif`;
        g.fillText('Harbour pilot, night shift', w * 0.08, h * 0.872);
      }
      break;
    }
    case 'tone': {
      g.fillStyle = `hsl(${hue} 45% 14%)`;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = `hsl(${hue} 80% 65%)`;
      g.lineWidth = Math.max(1, h * 0.02);
      g.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const v = Math.sin(x * 0.21 + t * 3) * Math.sin(x * 0.037) * 0.8;
        g.lineTo(x, h / 2 + v * h * 0.35);
      }
      g.stroke();
      break;
    }
  }
}

/** A waveform's heights for an audio clip, the same for the same source and stretch: each 0 to 1. */
export function waveOf(seed: number, from: number, seconds: number, count: number): number[] {
  return Array.from({ length: Math.max(1, count) }, (_, i) => {
    const t = from + (i / count) * seconds;
    const beat = Math.abs(Math.sin(t * 2.1 + seed)) ** 2;
    const grain = Math.abs(Math.sin(t * 37.3 + seed * 3.1) * Math.sin(t * 11.7));
    return Math.min(1, 0.18 + beat * 0.5 + grain * 0.35);
  });
}

/** A small picture of a look, as a `data:` address for an `<img>`. */
export function thumbOf(look: Look, hue: number, at = 1.2, w = 160, h = 90): string {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  if (!g) return '';
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  if (look === 'title') {
    drawLook(g, 'city', w, h, at, hue);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, 0, w, h);
  }
  drawLook(g, look, w, h, look === 'title' ? 2 : at, hue);
  return canvas.toDataURL('image/png');
}

const cached = new Map<string, string>();

/** A look's thumbnail, made once. */
export function thumbCached(look: Look, hue: number): string {
  const key = `${look}:${hue}`;
  if (!cached.has(key)) cached.set(key, thumbOf(look, hue, 1.2, 96, 54));
  return cached.get(key)!;
}
