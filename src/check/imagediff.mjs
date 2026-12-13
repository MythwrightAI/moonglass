// Two pictures compared as a person sees them, for the checks (pure): a pixel differs where its colour is further than
// `threshold` from the other's in YIQ space (brightness weighed most, as the eye does), and a difference on an edge
// drawn a little differently (anti-aliasing: a pixel between a darker and a lighter neighbour, with others of its own
// colour beside each) is not counted. Hands back how many pixels differ, how many were anti-aliasing, and a picture of
// the differences: the first picture faded, differences red, anti-aliasing yellow.

/** The most a colour may move before it differs, as YIQ's distance squared at threshold 1 (black to white). */
const MOST = 35215;

const blend = (c, a) => 255 + (c - 255) * a;

function yiq(data, i) {
  const a = data[i + 3] / 255;
  const r = blend(data[i], a);
  const g = blend(data[i + 1], a);
  const b = blend(data[i + 2], a);
  return [r * 0.29889531 + g * 0.58662247 + b * 0.11448223, r * 0.59597799 - g * 0.2741761 - b * 0.32180189, r * 0.21147017 - g * 0.52261711 + b * 0.31114694];
}

/** How far apart two pixels are, YIQ's weighted distance squared; with `brightness`, the signed brightness alone. */
export function colourDelta(a, i, b, j, brightness = false) {
  const [y1, i1, q1] = yiq(a, i);
  const [y2, i2, q2] = yiq(b, j);
  const dy = y1 - y2;
  if (brightness) return dy;
  const di = i1 - i2;
  const dq = q1 - q2;
  return 0.5053 * dy * dy + 0.299 * di * di + 0.1957 * dq * dq;
}

function same(data, i, j) {
  return data[i] === data[j] && data[i + 1] === data[j + 1] && data[i + 2] === data[j + 2] && data[i + 3] === data[j + 3];
}

/** Whether the pixel at (x, y) has three or more neighbours of exactly its colour. */
function siblings(data, width, height, x, y) {
  const at = (y * width + x) * 4;
  let count = x === 0 || x === width - 1 || y === 0 || y === height - 1 ? 1 : 0;
  for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny += 1) {
    for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx += 1) {
      if ((nx !== x || ny !== y) && same(data, at, (ny * width + nx) * 4) && ++count > 2) return true;
    }
  }
  return false;
}

/** Whether the pixel at (x, y) of `a` is anti-aliasing: between a darker and a lighter neighbour, each of a run of its own. */
export function antialiased(a, b, width, height, x, y) {
  const at = (y * width + x) * 4;
  let zeroes = x === 0 || x === width - 1 || y === 0 || y === height - 1 ? 1 : 0;
  let least = 0;
  let most = 0;
  let leastAt = null;
  let mostAt = null;
  for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny += 1) {
    for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx += 1) {
      if (nx === x && ny === y) continue;
      const delta = colourDelta(a, at, a, (ny * width + nx) * 4, true);
      if (delta === 0) {
        if (++zeroes > 2) return false;
      } else if (delta < least) [least, leastAt] = [delta, [nx, ny]];
      else if (delta > most) [most, mostAt] = [delta, [nx, ny]];
    }
  }
  if (!leastAt || !mostAt) return false;
  return (siblings(a, width, height, ...leastAt) && siblings(b, width, height, ...leastAt)) || (siblings(a, width, height, ...mostAt) && siblings(b, width, height, ...mostAt));
}

/**
 * Compares two pictures of the same size (`{ width, height, data }`, RGBA). `threshold` (0 to 1, 0.1 by default) is how
 * far a colour may move and still be the same. Gives `{ differ, antialiasing, diff }`, `diff` a picture of them.
 */
export function compareImages(a, b, { threshold = 0.1 } = {}) {
  if (a.width !== b.width || a.height !== b.height) throw new Error(`The pictures are of different sizes: ${a.width}×${a.height} and ${b.width}×${b.height}.`);
  const { width, height } = a;
  const most = MOST * threshold * threshold;
  const out = new Uint8Array(width * height * 4);
  let differ = 0;
  let antialiasing = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const equal = a.data[i] === b.data[i] && a.data[i + 1] === b.data[i + 1] && a.data[i + 2] === b.data[i + 2] && a.data[i + 3] === b.data[i + 3];
      const delta = equal ? 0 : colourDelta(a.data, i, b.data, i);
      let colour;
      if (delta > most) {
        if (antialiased(a.data, b.data, width, height, x, y) || antialiased(b.data, a.data, width, height, x, y)) {
          antialiasing += 1;
          colour = [255, 220, 0];
        } else {
          differ += 1;
          colour = [255, 0, 0];
        }
      } else {
        const grey = 255 + (yiq(a.data, i)[0] - 255) * 0.1;
        colour = [grey, grey, grey];
      }
      out[i] = colour[0];
      out[i + 1] = colour[1];
      out[i + 2] = colour[2];
      out[i + 3] = 255;
    }
  }
  return { differ, antialiasing, diff: { width, height, data: out } };
}
