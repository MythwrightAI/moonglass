// The picture the effect chain is shown with: a test card drawn on a canvas here, so nothing is fetched and every
// rung is given the same pixels. Its parts are where the expectations (`expect.ts`) look: a marker of its own colour
// in each corner (a picture turned over shows at once), colour bars, a grey ramp, and one hard edge from black to
// white for the blur.

export const CARD = { width: 384, height: 256 } as const;
/** The hard edge: black left of `x`, white right of it, from `top` to `bottom`. */
export const EDGE = { left: 96, x: 192, right: 288, top: 96, bottom: 176, white: 240 } as const;
export const MARKER = 12;
export const CORNERS = {
  topLeft: [255, 255, 255],
  topRight: [230, 40, 40],
  bottomLeft: [40, 200, 70],
  bottomRight: [40, 80, 230],
} as const;

export function testCard(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CARD.width;
  canvas.height = CARD.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const sky = ctx.createLinearGradient(0, 0, 0, CARD.height);
  sky.addColorStop(0, 'rgb(40, 48, 64)');
  sky.addColorStop(1, 'rgb(90, 100, 120)');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CARD.width, CARD.height);
  const bars = ['rgb(200,40,40)', 'rgb(40,200,40)', 'rgb(40,40,200)', 'rgb(40,200,200)', 'rgb(200,40,200)', 'rgb(200,200,40)'];
  bars.forEach((colour, i) => {
    ctx.fillStyle = colour;
    ctx.fillRect(i * 64, 24, 64, 48);
  });
  for (let i = 0; i < 16; i += 1) {
    const v = Math.round((i * 255) / 15);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(i * 24, 200, 24, 32);
  }
  ctx.fillStyle = 'rgb(0,0,0)';
  ctx.fillRect(EDGE.left, EDGE.top, EDGE.x - EDGE.left, EDGE.bottom - EDGE.top);
  ctx.fillStyle = `rgb(${EDGE.white},${EDGE.white},${EDGE.white})`;
  ctx.fillRect(EDGE.x, EDGE.top, EDGE.right - EDGE.x, EDGE.bottom - EDGE.top);
  const corner = (rgb: readonly number[], x: number, y: number) => {
    ctx.fillStyle = `rgb(${rgb.join(',')})`;
    ctx.fillRect(x, y, MARKER, MARKER);
  };
  corner(CORNERS.topLeft, 0, 0);
  corner(CORNERS.topRight, CARD.width - MARKER, 0);
  corner(CORNERS.bottomLeft, 0, CARD.height - MARKER);
  corner(CORNERS.bottomRight, CARD.width - MARKER, CARD.height - MARKER);
  return canvas;
}
