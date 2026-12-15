// The flowers' shaders (decisions 0015, 0166), written here for moon glass: a quad for each petal or blossom in its own
// plane, projected (its corners carried by the plane's two axes on the screen, so a petal turned edge-on is a sliver),
// its shape drawn procedurally, nothing fetched. The light comes from the upper left and in front:
// - a petal is cupped: its sides bend up, so the side towards the light is lighter and the other in shade;
// - it deepens in colour towards its base and pales towards its tip, and is thinner (more see-through) at its tip;
// - it is lit on the face towards the light, darker on the face away, and where the light is behind it, it glows
//   through, warmer and fuller; a faint vein runs along its middle, and fainter ones beside it at full;
// - its edge flashes lighter as it turns edge-on;
// - far off it is softer, and where it passes behind what is read it is softer and a little greyer (`e`);
// - a blossom is five petals round a centre of stamens, opening as it drifts.
// The ground the bubbles float over (`../bubbles/wgsl.ts`, `glsl.ts`) is the flowers' too.

/** a = (x, y, size, alpha) in pixels, b = the plane's axes on the screen (ux, uy, vx, vy), c = (nx, ny, nz, open),
 *  d = (r, g, b, seed), e = (softness, veil, depth, 0). */
export const PETALS_WGSL = /* wgsl */ `
struct U { res: vec2f, time: f32, quality: f32 };
@group(0) @binding(0) var<uniform> u: U;

struct V {
  @builtin(position) pos: vec4f,
  @location(0) local: vec2f,
  @location(1) @interpolate(flat) a: vec4f,
  @location(2) @interpolate(flat) c: vec4f,
  @location(3) @interpolate(flat) d: vec4f,
  @location(4) @interpolate(flat) e: vec4f,
};

@vertex fn vs(@builtin(vertex_index) vi: u32, @location(0) a: vec4f, @location(1) b: vec4f, @location(2) c: vec4f, @location(3) d: vec4f, @location(4) e: vec4f) -> V {
  var corners = array<vec2f, 6>(vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0), vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0));
  let corner = corners[vi] * (1.08 + e.x);
  // The plane's axes, each at least a pixel long on the screen, so an edge-on petal is still a hairline.
  let ua = b.xy * max(1.0, 1.0 / max(a.z * length(b.xy), 0.001));
  let va = b.zw * max(1.0, 1.0 / max(a.z * length(b.zw), 0.001));
  let p = a.xy + (corner.x * ua + corner.y * va) * a.z;
  var o: V;
  o.pos = vec4f(p.x / u.res.x * 2.0 - 1.0, 1.0 - p.y / u.res.y * 2.0, 0.0, 1.0);
  o.local = corner;
  o.a = a;
  o.c = c;
  o.d = d;
  o.e = e;
  return o;
}

const PI = 3.14159265;

// A petal's half width at s, from its base (0) to its tip (1): narrow at the base, widest past the middle, rounded.
fn halfWidth(s: f32) -> f32 {
  return 0.52 * sin(PI * pow(clamp(s, 0.0, 1.0), 0.75)) * (0.35 + 0.65 * smoothstep(0.0, 0.55, s));
}

// How much of a petal is at (across, s), its edge smoothed over \`soft\`; a small notch at its tip.
fn petalShape(across: f32, s: f32, soft: f32) -> f32 {
  let w = halfWidth(s);
  let notch = 0.09 * (1.0 - smoothstep(0.0, 0.12, abs(across))) * smoothstep(0.82, 1.0, s);
  let inside = min(w - abs(across), (1.0 - notch) - s);
  return smoothstep(-soft, soft, min(inside, s));
}

@fragment fn fs(v: V) -> @location(0) vec4f {
  let soft = max(1.5 / max(v.a.z, 1.0), v.e.x);
  var cover = 0.0;
  var across = 0.0;
  var s = 0.0;
  var centre = 0.0;
  if (v.c.w <= 0.0) {
    // A petal: its base at the bottom of the quad, its tip at the top.
    across = v.local.x;
    s = (1.0 - v.local.y) * 0.5;
    cover = petalShape(across, s, soft);
  } else {
    // A blossom: five petals round a centre, longer as it opens.
    let r = length(v.local);
    let angle = atan2(v.local.y, v.local.x) + v.d.w;
    let sector = 2.0 * PI / 5.0;
    let phi = (fract(angle / sector + 0.5) - 0.5) * sector;
    let reach = 0.4 + 0.6 * v.c.w;
    s = r / reach;
    across = phi * r / (reach * 0.95);
    cover = petalShape(across, s, soft / reach);
    centre = 1.0 - smoothstep(0.13 - soft, 0.13 + soft, r);
    cover = max(cover, centre);
  }
  if (cover <= 0.001) {
    discard;
  }
  let n = v.c.xyz;
  let facing = n * sign(n.z + 1e-4);
  let light = normalize(vec3f(-0.55, -0.45, 0.7));
  let w = max(halfWidth(s), 0.05);
  let side = clamp(across / w, -1.0, 1.0);
  // Cupped: the side towards the light catches it, the other is in the cup's shade.
  let lit = dot(facing, light) - 0.3 * side * sign(facing.z);
  let cup = 1.0 - 0.18 * side * side;
  // Deeper at the base, paler at the tip.
  let base = v.d.rgb * vec3f(0.9, 0.8, 0.86);
  let tip = mix(v.d.rgb, vec3f(1.0), 0.22);
  let colour = mix(base, tip, smoothstep(0.02, 0.95, s));
  var shade = (0.66 + 0.4 * max(lit, 0.0)) * cup;
  // A faint vein along its middle; fainter ones beside it at full.
  shade = shade * (1.0 - 0.07 * (1.0 - smoothstep(0.0, 0.05, abs(side))) * smoothstep(0.04, 0.8, s) * (1.0 - s));
  if (u.quality > 0.75) {
    shade = shade * (1.0 - 0.04 * (1.0 - smoothstep(0.0, 0.1, abs(sin(side * 4.5)))) * smoothstep(0.1, 0.7, s));
  }
  var rgb = colour * shade;
  // Light from behind comes through, warmer and fuller.
  let through = max(-dot(facing, light), 0.0);
  rgb = rgb + mix(colour, colour * colour * 1.3, 0.6) * through * select(0.45, 0.7, u.quality > 0.75);
  // Its edge flashes lighter as it turns edge-on.
  rgb = rgb + vec3f(0.26) * pow(1.0 - abs(n.z), 4.0);
  if (centre > 0.0) {
    let dots = 0.5 + 0.5 * sin(v.local.x * 90.0) * sin(v.local.y * 90.0);
    rgb = mix(rgb, mix(vec3f(0.98, 0.82, 0.3), vec3f(0.85, 0.55, 0.2), dots) * (0.7 + 0.3 * max(lit, 0.0)), centre);
  }
  // Behind what is read: a little greyer.
  rgb = mix(rgb, vec3f(dot(rgb, vec3f(0.3, 0.5, 0.2))), 0.3 * v.e.y);
  // Thinner, so more see-through, towards its tip.
  let body = mix(0.96, 0.78, smoothstep(0.3, 1.0, s));
  let alpha = cover * v.a.w * select(body, 0.94, centre > 0.0);
  return vec4f(rgb * alpha, alpha);
}
`;

export const PETALS_VERTEX_GLSL = `#version 300 es
layout(location = 0) in vec4 a;
layout(location = 1) in vec4 b;
layout(location = 2) in vec4 c;
layout(location = 3) in vec4 d;
layout(location = 4) in vec4 e;
uniform vec2 res;
out vec2 local;
flat out vec4 va;
flat out vec4 vc;
flat out vec4 vd;
flat out vec4 ve;
const vec2 corners[6] = vec2[6](vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(-1.0, 1.0), vec2(-1.0, 1.0), vec2(1.0, -1.0), vec2(1.0, 1.0));
void main() {
  vec2 corner = corners[gl_VertexID] * (1.08 + e.x);
  vec2 ua = b.xy * max(1.0, 1.0 / max(a.z * length(b.xy), 0.001));
  vec2 vax = b.zw * max(1.0, 1.0 / max(a.z * length(b.zw), 0.001));
  vec2 p = a.xy + (corner.x * ua + corner.y * vax) * a.z;
  gl_Position = vec4(p.x / res.x * 2.0 - 1.0, 1.0 - p.y / res.y * 2.0, 0.0, 1.0);
  local = corner;
  va = a;
  vc = c;
  vd = d;
  ve = e;
}`;

export const PETALS_FRAGMENT_GLSL = `#version 300 es
precision highp float;
in vec2 local;
flat in vec4 va;
flat in vec4 vc;
flat in vec4 vd;
flat in vec4 ve;
uniform float quality;
out vec4 colour;
const float PI = 3.14159265;
float halfWidth(float s) {
  return 0.52 * sin(PI * pow(clamp(s, 0.0, 1.0), 0.75)) * (0.35 + 0.65 * smoothstep(0.0, 0.55, s));
}
float petalShape(float across, float s, float soft) {
  float w = halfWidth(s);
  float notch = 0.09 * (1.0 - smoothstep(0.0, 0.12, abs(across))) * smoothstep(0.82, 1.0, s);
  return smoothstep(-soft, soft, min(min(w - abs(across), (1.0 - notch) - s), s));
}
void main() {
  float soft = max(1.5 / max(va.z, 1.0), ve.x);
  float across;
  float s;
  float cover;
  float centre = 0.0;
  if (vc.w <= 0.0) {
    across = local.x;
    s = (1.0 - local.y) * 0.5;
    cover = petalShape(across, s, soft);
  } else {
    float r = length(local);
    float angle = atan(local.y, local.x) + vd.w;
    float sector = 2.0 * PI / 5.0;
    float phi = (fract(angle / sector + 0.5) - 0.5) * sector;
    float reach = 0.4 + 0.6 * vc.w;
    s = r / reach;
    across = phi * r / (reach * 0.95);
    cover = petalShape(across, s, soft / reach);
    centre = 1.0 - smoothstep(0.13 - soft, 0.13 + soft, r);
    cover = max(cover, centre);
  }
  if (cover <= 0.001) discard;
  vec3 n = vc.xyz;
  vec3 facing = n * sign(n.z + 1e-4);
  vec3 light = normalize(vec3(-0.55, -0.45, 0.7));
  float w = max(halfWidth(s), 0.05);
  float side = clamp(across / w, -1.0, 1.0);
  float lit = dot(facing, light) - 0.3 * side * sign(facing.z);
  float cup = 1.0 - 0.18 * side * side;
  vec3 tone = mix(vd.rgb * vec3(0.9, 0.8, 0.86), mix(vd.rgb, vec3(1.0), 0.22), smoothstep(0.02, 0.95, s));
  float shade = (0.66 + 0.4 * max(lit, 0.0)) * cup;
  shade *= 1.0 - 0.07 * (1.0 - smoothstep(0.0, 0.05, abs(side))) * smoothstep(0.04, 0.8, s) * (1.0 - s);
  if (quality > 0.75) shade *= 1.0 - 0.04 * (1.0 - smoothstep(0.0, 0.1, abs(sin(side * 4.5)))) * smoothstep(0.1, 0.7, s);
  vec3 rgb = tone * shade;
  float through = max(-dot(facing, light), 0.0);
  rgb += mix(tone, tone * tone * 1.3, 0.6) * through * (quality > 0.75 ? 0.7 : 0.45);
  rgb += vec3(0.26) * pow(1.0 - abs(n.z), 4.0);
  if (centre > 0.0) rgb = mix(rgb, vec3(0.95, 0.75, 0.28), centre);
  rgb = mix(rgb, vec3(dot(rgb, vec3(0.3, 0.5, 0.2))), 0.3 * ve.y);
  float body = centre > 0.0 ? 0.94 : mix(0.96, 0.78, smoothstep(0.3, 1.0, s));
  float alpha = cover * va.w * body;
  colour = vec4(rgb * alpha, alpha);
}`;
