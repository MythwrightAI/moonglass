// The bubbles' WGSL (decision 0010), written here for moon glass and nowhere else. Two full-screen shaders on the
// shared surface (the ground the bubbles float over, and that ground copied to the screen) and one pipeline of the
// WebGPU rung's own: a quad for each bubble and droplet, drawn instanced over the ground.
//
// The look, per point of a bubble's face (`p`, its middle at 0 and its rim at 1, y down):
// - thin-film interference: the film's thickness swirls (a fractal noise turned faster inside than at the rim, so its
//   bands wind) and is thicker below, where it drains; at each of eight wavelengths the two beams reflected from its
//   faces, one turned by half a wave, add or cancel by the path between them, `4π·n·d·cosθt / λ`, and the eight sum to
//   a colour that shifts with the thickness and with the angle the face is seen at;
// - Schlick's Fresnel for water (F0 = 0.02): the face nearly clear, the rim nearly a mirror, the colours strongest there;
// - what it mirrors: a soft sky brighter above, a window up and to the left (its sash drawn at full), a small light
//   down and to the right from the bubble's far side, and the ground behind the viewer, upside down;
// - refraction: the ground behind seen a little bent towards the rim; a thin bright line where the film is edge-on;
// - a pop: a hole that opens from a point and runs across, the film's torn edge bright as it goes.

/** The ground: the page's colour, a soft light from above to the left, a faint cool one low on the right, a vignette. */
export const GROUND_WGSL = /* wgsl */ `
struct U { ground: vec4f, res: vec4f };
@group(0) @binding(0) var<uniform> u: U;
fn grain(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(12.9898, 78.233))) * 43758.5453); }
@fragment fn fs(@location(0) uv: vec2f) -> @location(0) vec4f {
  let aspect = u.res.x / max(u.res.y, 1.0);
  let p = vec2f((uv.x - 0.5) * aspect, uv.y - 0.5);
  let toLight = p - vec2f(-0.38 * aspect, -0.62);
  let toCool = p - vec2f(0.42 * aspect, 0.45);
  let light = exp(-dot(toLight, toLight) * 1.5);
  let cool = exp(-dot(toCool, toCool) * 2.8);
  var c = u.ground.rgb * (1.0 - 0.32 * dot(p, p));
  c += (vec3f(0.050, 0.054, 0.062) * light + vec3f(0.010, 0.020, 0.040) * cool) * u.res.z;
  c += (grain(uv * u.res.xy) - 0.5) / 255.0;
  return vec4f(c, 1.0);
}
`;

/** The ground, as drawn into its target, copied to the screen. */
export const COPY_WGSL = /* wgsl */ `
@group(0) @binding(1) var s: sampler;
@group(0) @binding(2) var t: texture_2d<f32>;
@fragment fn fs(@location(0) uv: vec2f) -> @location(0) vec4f { return textureSampleLevel(t, s, uv, 0.0); }
`;

/**
 * The bubbles and droplets, instanced: a = (x, y, radius, alpha) in pixels, b = (seed, pop, breakAt, thickness),
 * c = the outline's wobble (c₂, s₂, c₃, s₃), e = (life gone, 0, 0, 0).
 */
export const BUBBLES_WGSL = /* wgsl */ `
struct U { res: vec2f, time: f32, hue: f32, quality: f32, light: f32, pad0: f32, pad1: f32 };
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var gs: sampler;
@group(0) @binding(2) var ground: texture_2d<f32>;

struct V {
  @builtin(position) pos: vec4f,
  @location(0) local: vec2f,
  @location(1) @interpolate(flat) a: vec4f,
  @location(2) @interpolate(flat) b: vec4f,
  @location(3) @interpolate(flat) c: vec4f,
  @location(4) @interpolate(flat) e: vec4f,
};

@vertex fn vs(@builtin(vertex_index) vi: u32, @location(0) a: vec4f, @location(1) b: vec4f, @location(2) c: vec4f, @location(3) e: vec4f) -> V {
  var corners = array<vec2f, 6>(vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0), vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0));
  let corner = corners[vi];
  // Room for the wobble's reach (8% of the radius) and the edge's smoothing.
  let pad = 1.1 + 2.0 / max(a.z, 1.0);
  let p = a.xy + corner * a.z * pad;
  var o: V;
  o.pos = vec4f(p.x / u.res.x * 2.0 - 1.0, 1.0 - p.y / u.res.y * 2.0, 0.0, 1.0);
  o.local = corner * pad;
  o.a = a;
  o.b = b;
  o.c = c;
  o.e = e;
  return o;
}

const PI = 3.14159265;

fn hash2(p: vec2f) -> f32 {
  let q = fract(p * vec2f(123.34, 456.21));
  let r = q + dot(q, q + 45.32);
  return fract(r.x * r.y);
}

fn vnoise(p: vec2f) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let w = f * f * (3.0 - 2.0 * f);
  let a = hash2(i);
  let b = hash2(i + vec2f(1.0, 0.0));
  let c = hash2(i + vec2f(0.0, 1.0));
  let d = hash2(i + vec2f(1.0, 1.0));
  return mix(mix(a, b, w.x), mix(c, d, w.x), w.y);
}

fn fbm(p: vec2f, octaves: i32) -> f32 {
  var sum = 0.0;
  var amp = 0.5;
  var q = p;
  for (var i = 0; i < octaves; i = i + 1) {
    sum = sum + amp * vnoise(q);
    q = q * 2.03 + vec2f(1.7, 9.2);
    amp = amp * 0.5;
  }
  return sum;
}

fn turn(p: vec2f, angle: f32) -> vec2f {
  let c = cos(angle);
  let s = sin(angle);
  return vec2f(c * p.x - s * p.y, s * p.x + c * p.y);
}

// The film's thickness, in nanometres: swirled, the inside turning faster than the rim, and thicker below.
fn thicknessAt(p: vec2f, mean: f32, seed: f32, t: f32, octaves: i32, life: f32) -> f32 {
  let r = length(p);
  let q = turn(p, t * 0.32 + (1.0 - r) * 2.4 + seed);
  // Warped noise, low in frequency, so the bands are long and flowing rather than blotched.
  let warp = vec2f(fbm(q * 1.3 + vec2f(seed, 0.0), octaves), fbm(q * 1.3 + vec2f(4.0 - seed, 2.0), octaves));
  let n = fbm(q * 0.85 + warp * 2.6 + vec2f(t * 0.06, 0.0), min(octaves, 3));
  var d = mean * max(0.05, 0.85 + 2.8 * (n - 0.5) + 0.38 * p.y);
  if (octaves > 2) {
    // Drainage: streaks running down from the top, long and thin, the film sliding down them.
    let streak = vnoise(vec2f(p.x * 17.0 + seed * 3.0, p.y * 1.2 - t * 0.55));
    d = d * (1.0 + 0.6 * (streak - 0.5) * smoothstep(0.7, -0.6, p.y));
  }
  // Late in its life the film thins at the top towards black film, in spots, as a bubble does before it pops.
  let late = smoothstep(0.7, 1.0, life) * smoothstep(0.25, -0.75, p.y);
  let spots = smoothstep(0.42, 0.68, vnoise(p * 3.2 + vec2f(seed * 1.7, t * 0.1)));
  return d * (1.0 - 0.94 * late * mix(0.35, 1.0, spots));
}

// Two beams from a film's faces, one turned by half a wave: dark where the film is very thin, as a bubble about to pop.
fn beams(d: f32, cosT: f32, lambda: f32) -> f32 {
  return 0.5 - 0.5 * cos(4.0 * PI * 1.33 * d * cosT / lambda);
}

fn filmColour(d: f32, cosT: f32) -> vec3f {
  var c = vec3f(0.0);
  // Each wavelength's share of red, green and blue, with the small negative lobes that keep the mixtures from going
  // muddy, as the eye's own matching functions have; each channel's shares sum to one, so a flat spectrum is grey.
  c += beams(d, cosT, 410.0) * vec3f(0.05, -0.02, 0.45);
  c += beams(d, cosT, 445.0) * vec3f(-0.05, 0.0, 1.0);
  c += beams(d, cosT, 480.0) * vec3f(-0.25, 0.35, 0.65);
  c += beams(d, cosT, 515.0) * vec3f(-0.3, 0.95, 0.1);
  c += beams(d, cosT, 550.0) * vec3f(0.25, 1.0, -0.1);
  c += beams(d, cosT, 585.0) * vec3f(0.95, 0.55, -0.05);
  c += beams(d, cosT, 620.0) * vec3f(1.0, 0.05, 0.0);
  c += beams(d, cosT, 660.0) * vec3f(0.5, -0.02, 0.0);
  c = c / vec3f(2.15, 2.86, 2.05);
  let grey = dot(c, vec3f(0.299, 0.587, 0.114));
  return max(vec3f(0.0), mix(vec3f(grey), c, 1.8));
}

fn hueTurn(c: vec3f, degrees: f32) -> vec3f {
  let k = vec3f(0.57735);
  let a = radians(degrees);
  return c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - cos(a));
}

fn box(w: vec2f, half: vec2f, soft: f32) -> f32 {
  let q = abs(w) - half;
  let outside = length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0);
  return 1.0 - smoothstep(-soft, soft, outside);
}

@fragment fn fs(v: V) -> @location(0) vec4f {
  // The outline wobbles: the point is measured against the radius at its angle, so the shape is drawn whole.
  let angle = atan2(v.local.y, v.local.x);
  let reachOut = 1.0 + v.c.x * cos(2.0 * angle) + v.c.y * sin(2.0 * angle) + v.c.z * cos(3.0 * angle) + v.c.w * sin(3.0 * angle);
  let p = v.local / reachOut;
  let d = length(p);
  let px = 1.5 / max(v.a.z * reachOut, 1.0);
  if (v.b.y < -1.5) {
    // A droplet: a small bright bead, a little coloured.
    let core = 1.0 - smoothstep(0.2, 1.0 + px, d);
    let a = core * v.a.w;
    let tint = hueTurn(vec3f(1.0, 0.86, 0.95), v.b.x * 37.0 + u.hue);
    return vec4f(mix(vec3f(0.92, 0.96, 1.0), tint, 0.35) * a * 0.85, a * 0.35);
  }
  if (d > 1.0 + px) {
    discard;
  }
  let edge = 1.0 - smoothstep(1.0 - px, 1.0 + px, d);
  var alpha = v.a.w * edge;
  var torn = 0.0;
  if (v.b.y >= 0.0) {
    // The hole opens from a point near the rim; its edge is ragged, as torn film is.
    let reach = p - vec2f(cos(v.b.z), sin(v.b.z)) * 0.85;
    let hole = v.b.y * 2.4 * (0.85 + 0.3 * vnoise(vec2f(atan2(reach.y, reach.x) * 2.5, v.b.x)));
    let gap = length(reach);
    if (gap < hole) {
      discard;
    }
    torn = 1.0 - smoothstep(hole, hole + 0.07, gap);
    alpha = alpha * (1.0 - 0.35 * v.b.y);
  }
  let dd = min(d, 0.9999);
  let nz = sqrt(1.0 - dd * dd);
  let n = vec3f(p / max(d, 0.0001) * dd, nz);
  let cosT = sqrt(1.0 - (1.0 - nz * nz) / (1.33 * 1.33));
  let octaves = select(2, 4, u.quality > 0.75);
  let film = hueTurn(filmColour(thicknessAt(p, v.b.w, v.b.x, u.time, octaves, v.e.x), cosT), u.hue);
  let fresnel = 0.02 + 0.98 * pow(1.0 - nz, 5.0);
  // What the face mirrors, along the direction the viewer's line leaves it.
  let r = vec3f(2.0 * nz * n.xy, 2.0 * nz * nz - 1.0);
  let sky = (0.08 + 1.6 * smoothstep(0.3, -0.9, r.y)) * mix(0.35, 1.0, smoothstep(-0.7, 0.1, r.z));
  // The window: a soft pane, brightest at its upper corner; at full a faint bar across it, as a sash.
  var pane = box(r.xy - vec2f(-0.48, -0.58), vec2f(0.24, 0.17), 0.08) * step(0.0, r.z);
  pane = pane * (0.6 + 0.4 * smoothstep(0.1, -0.35, r.x + r.y + 1.06));
  if (u.quality > 0.75) {
    pane = pane * (1.0 - 0.35 * (1.0 - smoothstep(0.01, 0.035, abs(r.y + 0.6))));
  }
  // The world again, small and upside down, from the film's far side: a little window low on the right.
  let farSide = box(vec2f(r.x - 0.42, -(r.y - 0.56)), vec2f(0.075, 0.055), 0.03);
  // A faint horizon, where the line of sight leaves the face level.
  let horizon = (1.0 - smoothstep(0.0, 0.05, abs(r.y + 0.04))) * smoothstep(-0.3, 0.4, r.z);
  let behind = textureSampleLevel(ground, gs, (v.a.xy - p * v.a.z * 0.85) / u.res, 0.0).rgb;
  let env = vec3f(0.86, 0.92, 1.0) * (sky + horizon * 0.35) * u.light + behind * 1.4;
  // The middle nearly clear, the colour gathered at the rim.
  let reflected = env * film * (0.05 + 2.8 * fresnel);
  let shine = (pane * 1.25 + farSide * 0.6 * nz) * mix(vec3f(1.0), film * 1.7, 0.22);
  let rim = smoothstep(0.93, 0.995, d) * (film * 0.3 + vec3f(0.08));
  let tornLight = torn * (film * 0.5 + vec3f(0.25));
  // The ground behind, bent a little, only in the rim's band: what a pass draws there replaces what is behind it, and a
  // wider band erased the bubble behind where two overlap (a dark crescent between their rims), since the ground it
  // reads holds no bubble. Drawn back to front (\`pack\`), a nearer bubble's rim covers a farther one's as a rim would.
  let bent = (v.a.xy + p * v.a.z * (1.0 - 0.1 * dd * dd * dd)) / u.res;
  let refracted = textureSampleLevel(ground, gs, bent, 0.0).rgb;
  let through = alpha * 0.8 * smoothstep(0.84, 0.985, dd);
  let rgb = refracted * through + (reflected + shine + rim + tornLight) * alpha;
  return vec4f(rgb, through);
}
`;
