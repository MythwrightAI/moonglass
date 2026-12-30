// The snow's and the rain's shaders (decision 0167), written here for moon glass: a quad for each sprite, carried by its
// two axes, its shape drawn procedurally in the ink the scene is drawn in, nothing fetched:
// - a disc: a soft round flake, brightest at its middle;
// - a flake: a six-armed crystal with a small middle, its arms branching, turned as it falls;
// - a streak: a thin line along its first axis, fading towards its tail (its head at the axis's end);
// - a splash: the upper half of a thin ring, spreading.
// A sprite's softness widens its edge; where it is veiled it is greyer. The ground under them is the bubbles' own.

/** A plain ground (empty space's, decision 0233): its own colour, with no light and no darker edge. */
export const PLAIN_GROUND_WGSL = /* wgsl */ `
struct U { ground: vec4f, res: vec4f };
@group(0) @binding(0) var<uniform> u: U;
@fragment fn fs() -> @location(0) vec4f { return vec4f(u.ground.rgb, 1.0); }
`;

export const PLAIN_GROUND_GLSL = `#version 300 es
precision highp float;
out vec4 colour;
layout(std140) uniform U { vec4 ground; vec4 res; };
void main() { colour = vec4(ground.rgb, 1.0); }`;

/** a = (x, y, ux, uy), b = (vx, vy, alpha, kind), c = (soft, veil, turn, tint); the ink a uniform. */
export const SPRITES_WGSL = /* wgsl */ `
struct U { res: vec2f, quality: f32, pad: f32, ink: vec4f };
@group(0) @binding(0) var<uniform> u: U;

struct V {
  @builtin(position) pos: vec4f,
  @location(0) local: vec2f,
  @location(1) @interpolate(flat) b: vec4f,
  @location(2) @interpolate(flat) c: vec4f,
  @location(3) @interpolate(flat) scale: vec2f,
};

@vertex fn vs(@builtin(vertex_index) vi: u32, @location(0) a: vec4f, @location(1) b: vec4f, @location(2) c: vec4f) -> V {
  var corners = array<vec2f, 6>(vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0), vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0));
  // Room round the shape for its soft edge, and every axis at least a pixel and a half, so a thin streak is drawn.
  let lu = max(length(a.zw), 0.001);
  let lv = max(length(b.xy), 0.001);
  let ua = a.zw / lu * max(lu, 1.5) * (1.0 + c.x);
  let va = b.xy / lv * max(lv, 1.5) * (1.0 + c.x);
  let corner = corners[vi];
  let p = a.xy + corner.x * ua + corner.y * va;
  var o: V;
  o.pos = vec4f(p.x / u.res.x * 2.0 - 1.0, 1.0 - p.y / u.res.y * 2.0, 0.0, 1.0);
  o.local = corner * (1.0 + c.x);
  o.b = b;
  o.c = c;
  o.scale = vec2f(max(lu, 1.5), max(lv, 1.5));
  return o;
}

const PI = 3.14159265;

@fragment fn fs(v: V) -> @location(0) vec4f {
  let kind = i32(v.b.w + 0.5);
  let soft = max(v.c.x, 0.04);
  var cover = 0.0;
  if (kind == 0) {
    let r = length(v.local);
    cover = 1.0 - smoothstep(1.0 - soft, 1.0 + soft * 0.5, r);
    cover = cover * mix(0.75, 1.0, 1.0 - r);
  } else if (kind == 1) {
    let r = length(v.local);
    let angle = atan2(v.local.y, v.local.x);
    let sector = PI / 3.0;
    let phi = (fract(angle / sector + 0.5) - 0.5) * sector;
    let across = abs(phi) * r;
    let arm = (1.0 - smoothstep(0.05, 0.05 + soft * 0.35, across)) * (1.0 - smoothstep(0.9, 1.0, r));
    // A branch on each arm, two thirds out.
    let along = r * cos(phi);
    let branch = (1.0 - smoothstep(0.04, 0.04 + soft * 0.3, abs(abs(across) - (along - 0.55) * 0.7))) * step(0.55, along) * (1.0 - step(0.85, along));
    let middle = 1.0 - smoothstep(0.16, 0.16 + soft * 0.4, r);
    cover = max(max(arm, branch * 0.8), middle);
  } else if (kind == 2) {
    // Along its first axis, -1 its tail and 1 its head; across its second.
    let along = v.local.x;
    let across = abs(v.local.y);
    let edge = 1.0 - smoothstep(0.35, 1.0, across);
    let ends = smoothstep(-1.0, -0.6, along) * (1.0 - smoothstep(0.9, 1.0, along));
    cover = edge * ends * mix(0.35, 1.0, (along + 1.0) * 0.5);
  } else {
    // The upper half of a thin ring: its second axis points up.
    let r = length(v.local);
    let ring = 1.0 - smoothstep(0.0, 0.25 + soft, abs(r - 0.85));
    cover = ring * smoothstep(-0.05, 0.2, v.local.y);
  }
  if (cover <= 0.002) {
    discard;
  }
  let grey = vec3f(dot(u.ink.rgb, vec3f(0.3, 0.5, 0.2)));
  let hue = select(vec3f(1.0, 0.88, 0.75), vec3f(0.70, 0.80, 1.0), v.c.w < 0.0);
  let rgb = mix(mix(u.ink.rgb, grey, 0.3 * v.c.y), hue, abs(v.c.w));
  let alpha = clamp(cover * v.b.z, 0.0, 1.0);
  return vec4f(rgb * alpha, alpha);
}
`;

export const SPRITES_VERTEX_GLSL = `#version 300 es
layout(location = 0) in vec4 a;
layout(location = 1) in vec4 b;
layout(location = 2) in vec4 c;
uniform vec2 res;
out vec2 local;
flat out vec4 vb;
flat out vec4 vc;
const vec2 corners[6] = vec2[6](vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(-1.0, 1.0), vec2(-1.0, 1.0), vec2(1.0, -1.0), vec2(1.0, 1.0));
void main() {
  float lu = max(length(a.zw), 0.001);
  float lv = max(length(b.xy), 0.001);
  vec2 ua = a.zw / lu * max(lu, 1.5) * (1.0 + c.x);
  vec2 va = b.xy / lv * max(lv, 1.5) * (1.0 + c.x);
  vec2 corner = corners[gl_VertexID];
  vec2 p = a.xy + corner.x * ua + corner.y * va;
  gl_Position = vec4(p.x / res.x * 2.0 - 1.0, 1.0 - p.y / res.y * 2.0, 0.0, 1.0);
  local = corner * (1.0 + c.x);
  vb = b;
  vc = c;
}`;

export const SPRITES_FRAGMENT_GLSL = `#version 300 es
precision highp float;
in vec2 local;
flat in vec4 vb;
flat in vec4 vc;
uniform vec4 ink;
out vec4 colour;
const float PI = 3.14159265;
void main() {
  int kind = int(vb.w + 0.5);
  float soft = max(vc.x, 0.04);
  float cover = 0.0;
  if (kind == 0) {
    float r = length(local);
    cover = (1.0 - smoothstep(1.0 - soft, 1.0 + soft * 0.5, r)) * mix(0.75, 1.0, 1.0 - r);
  } else if (kind == 1) {
    float r = length(local);
    float angle = atan(local.y, local.x);
    float sector = PI / 3.0;
    float phi = (fract(angle / sector + 0.5) - 0.5) * sector;
    float across = abs(phi) * r;
    float arm = (1.0 - smoothstep(0.05, 0.05 + soft * 0.35, across)) * (1.0 - smoothstep(0.9, 1.0, r));
    float along = r * cos(phi);
    float branch = (1.0 - smoothstep(0.04, 0.04 + soft * 0.3, abs(abs(across) - (along - 0.55) * 0.7))) * step(0.55, along) * (1.0 - step(0.85, along));
    float middle = 1.0 - smoothstep(0.16, 0.16 + soft * 0.4, r);
    cover = max(max(arm, branch * 0.8), middle);
  } else if (kind == 2) {
    float along = local.x;
    float across = abs(local.y);
    cover = (1.0 - smoothstep(0.35, 1.0, across)) * smoothstep(-1.0, -0.6, along) * (1.0 - smoothstep(0.9, 1.0, along)) * mix(0.35, 1.0, (along + 1.0) * 0.5);
  } else {
    float r = length(local);
    cover = (1.0 - smoothstep(0.0, 0.25 + soft, abs(r - 0.85))) * smoothstep(-0.05, 0.2, local.y);
  }
  if (cover <= 0.002) discard;
  vec3 hue = vc.w < 0.0 ? vec3(0.70, 0.80, 1.0) : vec3(1.0, 0.88, 0.75);
  vec3 rgb = mix(mix(ink.rgb, vec3(dot(ink.rgb, vec3(0.3, 0.5, 0.2))), 0.3 * vc.y), hue, abs(vc.w));
  float alpha = clamp(cover * vb.z, 0.0, 1.0);
  colour = vec4(rgb * alpha, alpha);
}`;
