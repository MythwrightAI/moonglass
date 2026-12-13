// The sample picture's layers, painted on 2D canvases at the document's size: a dusk sky, a harbour, a lighthouse and
// the beam of its lamp. Each is a function of the size alone, so a layer is painted again the same after an undo.

export type Base = 'sky' | 'harbour' | 'lighthouse' | 'beam' | 'empty';

/** A text layer's content: what it says, where (the first line's baseline at `x`, `y`), how large, in what colour. */
export interface TextBase {
  kind: 'text';
  text: string;
  x: number;
  y: number;
  size: number;
  colour: string;
}

/** Paints a text layer: each line of its text, in the document's own sans, on a cleared canvas. */
export function paintText(g: G, base: TextBase, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  g.fillStyle = base.colour;
  g.font = `600 ${Math.max(1, Math.round(base.size))}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
  g.textBaseline = 'alphabetic';
  base.text.split('\n').forEach((line, i) => g.fillText(line, base.x, base.y + i * base.size * 1.2));
}

type G = CanvasRenderingContext2D;

/** A random number the same each time for the same seed. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** A radius or a size a canvas call takes: nought or more, never NaN (a negative radius makes `arc` throw). */
const atLeast = (low: number, value: number): number => (Number.isFinite(value) ? Math.max(low, value) : low);

export function paintBase(g: G, base: Base, w: number, h: number): void {
  // A picture of no size paints nothing: its sizes would be nought or negative, and a step of w / 40 along nought
  // would never end.
  if (!(w >= 1 && h >= 1)) return;
  g.clearRect(0, 0, w, h);
  switch (base) {
    case 'sky': {
      const sky = g.createLinearGradient(0, 0, 0, h * 0.7);
      sky.addColorStop(0, '#141b3f');
      sky.addColorStop(0.45, '#4a2f6b');
      sky.addColorStop(0.8, '#d0647a');
      sky.addColorStop(1, '#f6b26b');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      const random = seeded(7);
      g.fillStyle = '#fff';
      for (let i = 0; i < 220; i += 1) {
        const y = random() * h * 0.45;
        g.globalAlpha = (1 - y / (h * 0.45)) * (0.3 + random() * 0.7);
        g.fillRect(random() * w, y, 1 + random() * 1.6, 1 + random() * 1.6);
      }
      g.globalAlpha = 1;
      const sun = g.createRadialGradient(w * 0.66, h * 0.62, 0, w * 0.66, h * 0.62, atLeast(0, h * 0.35));
      sun.addColorStop(0, 'rgba(255,236,190,1)');
      sun.addColorStop(0.18, 'rgba(255,214,150,0.95)');
      sun.addColorStop(0.2, 'rgba(255,170,120,0.45)');
      sun.addColorStop(1, 'rgba(255,120,120,0)');
      g.fillStyle = sun;
      g.fillRect(0, 0, w, h);
      // Clouds: soft bands across the low sky.
      for (let i = 0; i < 7; i += 1) {
        const y = h * (0.38 + random() * 0.24);
        const band = g.createLinearGradient(0, y - 14, 0, y + 14);
        band.addColorStop(0, 'rgba(90,50,100,0)');
        band.addColorStop(0.5, `rgba(${110 + random() * 60},${60 + random() * 30},${110 + random() * 30},0.55)`);
        band.addColorStop(1, 'rgba(90,50,100,0)');
        g.fillStyle = band;
        g.beginPath();
        g.ellipse(random() * w, y, atLeast(0, w * (0.15 + random() * 0.2)), 10 + random() * 14, 0, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }
    case 'harbour': {
      // Hills, the water and its glints, a quay with boats.
      g.fillStyle = '#2a1f3f';
      g.beginPath();
      g.moveTo(0, h * 0.66);
      for (let x = 0; x <= w; x += w / 40) g.lineTo(x, h * 0.6 - Math.sin(x / w * 5.2) * h * 0.04 - Math.sin(x / w * 13) * h * 0.012);
      g.lineTo(w, h * 0.7);
      g.lineTo(0, h * 0.7);
      g.fill();
      const sea = g.createLinearGradient(0, h * 0.66, 0, h);
      sea.addColorStop(0, '#b45f78');
      sea.addColorStop(0.25, '#3b2b55');
      sea.addColorStop(1, '#0d1226');
      g.fillStyle = sea;
      g.fillRect(0, h * 0.66, w, h * 0.34);
      const random = seeded(11);
      for (let i = 0; i < 90; i += 1) {
        const y = h * 0.67 + random() ** 1.6 * h * 0.3;
        const near = (y - h * 0.66) / (h * 0.34);
        g.fillStyle = `rgba(255,${190 + random() * 50},${140 + random() * 40},${0.55 - near * 0.4})`;
        g.fillRect(w * 0.66 + (random() - 0.5) * w * (0.08 + near * 0.3), y, 8 + random() * 40 * (1 + near), 1.5 + near * 2);
      }
      // A pier, low on the left, with boats moored along it.
      g.fillStyle = '#120d1f';
      g.fillRect(0, h * 0.9, w * 0.4, h * 0.022);
      for (let i = 0; i < 6; i += 1) g.fillRect(w * (0.02 + i * 0.07), h * 0.9, w * 0.006, h * 0.08);
      for (let i = 0; i < 3; i += 1) {
        const x = w * (0.05 + i * 0.12);
        const y = h * (0.885 - i * 0.004);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + w * 0.075, y);
        g.lineTo(x + w * 0.062, y + h * 0.022);
        g.lineTo(x + w * 0.01, y + h * 0.022);
        g.fill();
        g.fillRect(x + w * 0.035, y - h * (0.11 + i * 0.015), 2.5, h * (0.11 + i * 0.015));
        g.beginPath();
        g.moveTo(x + w * 0.037, y - h * (0.1 + i * 0.015));
        g.lineTo(x + w * 0.07, y - h * 0.01);
        g.lineTo(x + w * 0.037, y - h * 0.01);
        g.fillStyle = 'rgba(30,22,48,0.85)';
        g.fill();
        g.fillStyle = '#120d1f';
      }
      break;
    }
    case 'lighthouse': {
      const x = w * 0.8;
      const base = h * 0.7;
      g.fillStyle = '#17112a';
      g.beginPath();
      g.moveTo(x - w * 0.12, base + h * 0.04);
      g.quadraticCurveTo(x - w * 0.02, base - h * 0.06, x + w * 0.2, base + h * 0.02);
      g.lineTo(x + w * 0.2, base + h * 0.06);
      g.lineTo(x - w * 0.12, base + h * 0.06);
      g.fill();
      g.beginPath();
      g.moveTo(x - w * 0.022, base - h * 0.01);
      g.lineTo(x - w * 0.014, base - h * 0.36);
      g.lineTo(x + w * 0.014, base - h * 0.36);
      g.lineTo(x + w * 0.022, base - h * 0.01);
      g.fill();
      g.fillStyle = '#e8e2f0';
      for (let i = 0; i < 3; i += 1) {
        const y = base - h * (0.08 + i * 0.1);
        const half = w * (0.02 - i * 0.002);
        g.globalAlpha = 0.85;
        g.fillRect(x - half, y, half * 2, h * 0.035);
      }
      g.globalAlpha = 1;
      g.fillStyle = '#17112a';
      g.fillRect(x - w * 0.02, base - h * 0.385, w * 0.04, h * 0.025);
      g.fillStyle = '#ffe9a8';
      g.fillRect(x - w * 0.011, base - h * 0.42, w * 0.022, h * 0.035);
      g.fillStyle = '#17112a';
      g.beginPath();
      g.moveTo(x - w * 0.016, base - h * 0.42);
      g.lineTo(x, base - h * 0.45);
      g.lineTo(x + w * 0.016, base - h * 0.42);
      g.fill();
      break;
    }
    case 'beam': {
      const x = w * 0.8;
      const y = h * 0.7 - h * 0.4;
      g.globalCompositeOperation = 'lighter';
      const beam = g.createLinearGradient(x, y, w * 0.2, y - h * 0.05);
      beam.addColorStop(0, 'rgba(255,240,190,0.75)');
      beam.addColorStop(1, 'rgba(255,240,190,0)');
      g.fillStyle = beam;
      g.beginPath();
      g.moveTo(x, y - h * 0.01);
      g.lineTo(w * 0.1, y - h * 0.16);
      g.lineTo(w * 0.1, y + h * 0.1);
      g.lineTo(x, y + h * 0.012);
      g.fill();
      const halo = g.createRadialGradient(x, y, 0, x, y, atLeast(0, h * 0.12));
      halo.addColorStop(0, 'rgba(255,245,210,0.95)');
      halo.addColorStop(1, 'rgba(255,200,140,0)');
      g.fillStyle = halo;
      g.fillRect(x - h * 0.12, y - h * 0.12, h * 0.24, h * 0.24);
      g.globalCompositeOperation = 'source-over';
      break;
    }
    case 'empty':
      break;
  }
}

/** A round dab of a brush at `x`, `y`: solid to `hardness` of its radius, then fading to nothing. */
export function dab(g: G, x: number, y: number, radius: number, hardness: number, colour: string): void {
  const r = atLeast(0.5, radius);
  const firm = Math.min(1, atLeast(0, hardness));
  if (firm >= 0.99) {
    g.fillStyle = colour;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    return;
  }
  const soft = g.createRadialGradient(x, y, r * firm, x, y, r);
  soft.addColorStop(0, colour);
  soft.addColorStop(1, transparent(colour));
  g.fillStyle = soft;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** A colour made clear, kept as the same colour so a fade does not pass through grey. */
function transparent(colour: string): string {
  const hex = /^#([0-9a-f]{6})$/i.exec(colour);
  if (!hex) return 'rgba(0,0,0,0)';
  const n = parseInt(hex[1]!, 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},0)`;
}
