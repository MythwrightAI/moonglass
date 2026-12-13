// The bubbles' GLSL ES 3.0 (decision 0010), written here for moon glass: the same look as the WGSL with simpler maths.
// The film's colour from three wavelengths instead of eight, its swirl from two octaves of noise with no warp, the
// window's sash left out; the Fresnel rim, the highlights, the ground mirrored and bent, and the pop are the same.

/** The ground, as `GROUND_WGSL` draws it. */
export const GROUND_GLSL = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 colour;
layout(std140) uniform U { vec4 ground; vec4 res; };
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float aspect = res.x / max(res.y, 1.0);
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
  vec2 toLight = p - vec2(-0.38 * aspect, -0.62);
  vec2 toCool = p - vec2(0.42 * aspect, 0.45);
  float light = exp(-dot(toLight, toLight) * 1.5);
  float cool = exp(-dot(toCool, toCool) * 2.8);
  vec3 c = ground.rgb * (1.0 - 0.32 * dot(p, p));
  c += (vec3(0.050, 0.054, 0.062) * light + vec3(0.010, 0.020, 0.040) * cool) * res.z;
  c += (grain(uv * res.xy) - 0.5) / 255.0;
  colour = vec4(c, 1.0);
}`;

/** The ground copied to the screen. */
export const COPY_GLSL = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 colour;
uniform sampler2D input0;
void main() { colour = texture(input0, uv); }`;

/** The instanced bubbles' vertex stage: a = (x, y, radius, alpha), b = (seed, pop, breakAt, thickness), c = the wobble, e = (life). */
export const BUBBLES_VERTEX_GLSL = `#version 300 es
layout(location = 0) in vec4 a;
layout(location = 1) in vec4 b;
layout(location = 2) in vec4 c;
layout(location = 3) in vec4 e;
uniform vec2 res;
out vec2 local;
flat out vec4 va;
flat out vec4 vb;
flat out vec4 vc;
flat out vec4 ve;
const vec2 corners[6] = vec2[6](vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(-1.0, 1.0), vec2(-1.0, 1.0), vec2(1.0, -1.0), vec2(1.0, 1.0));
void main() {
  vec2 corner = corners[gl_VertexID];
  float pad = 1.1 + 2.0 / max(a.z, 1.0);
  vec2 p = a.xy + corner * a.z * pad;
  gl_Position = vec4(p.x / res.x * 2.0 - 1.0, 1.0 - p.y / res.y * 2.0, 0.0, 1.0);
  local = corner * pad;
  va = a;
  vb = b;
  vc = c;
  ve = e;
}`;

export const BUBBLES_FRAGMENT_GLSL = `#version 300 es
precision highp float;
in vec2 local;
flat in vec4 va;
flat in vec4 vb;
flat in vec4 vc;
flat in vec4 ve;
out vec4 colour;
uniform vec2 res;
uniform float time;
uniform float hue;
uniform float light;
uniform sampler2D ground;
const float PI = 3.14159265;

float hash2(vec2 p) {
  vec2 q = fract(p * vec2(123.34, 456.21));
  q += dot(q, q + 45.32);
  return fract(q.x * q.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 w = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), w.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), w.x), w.y);
}
vec2 turn(vec2 p, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}
float thicknessAt(vec2 p, float mean, float seed, float t, float life) {
  vec2 q = turn(p, t * 0.32 + (1.0 - length(p)) * 2.4 + seed);
  float n = 0.62 * vnoise(q * 1.6 + vec2(seed, t * 0.06)) + 0.38 * vnoise(q * 3.3 + vec2(1.7, 9.2 - seed));
  float d = mean * max(0.05, 0.85 + 1.7 * (n - 0.5) + 0.38 * p.y);
  d *= 1.0 + 0.5 * (vnoise(vec2(p.x * 17.0 + seed * 3.0, p.y * 1.2 - t * 0.55)) - 0.5) * smoothstep(0.7, -0.6, p.y);
  float late = smoothstep(0.7, 1.0, life) * smoothstep(0.25, -0.75, p.y);
  return d * (1.0 - 0.9 * late);
}
float beams(float d, float cosT, float lambda) {
  return 0.5 - 0.5 * cos(4.0 * PI * 1.33 * d * cosT / lambda);
}
vec3 hueTurn(vec3 c, float degrees) {
  vec3 k = vec3(0.57735);
  float a = radians(degrees);
  return c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - cos(a));
}
float box(vec2 w, vec2 half_, float soft) {
  vec2 q = abs(w) - half_;
  float outside = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0);
  return 1.0 - smoothstep(-soft, soft, outside);
}
void main() {
  float angle = atan(local.y, local.x);
  float reachOut = 1.0 + vc.x * cos(2.0 * angle) + vc.y * sin(2.0 * angle) + vc.z * cos(3.0 * angle) + vc.w * sin(3.0 * angle);
  vec2 p = local / reachOut;
  float d = length(p);
  float px = 1.5 / max(va.z * reachOut, 1.0);
  if (vb.y < -1.5) {
    float a = (1.0 - smoothstep(0.2, 1.0 + px, d)) * va.w;
    colour = vec4(vec3(0.94, 0.95, 1.0) * a * 0.85, a * 0.35);
    return;
  }
  if (d > 1.0 + px) discard;
  float alpha = va.w * (1.0 - smoothstep(1.0 - px, 1.0 + px, d));
  float torn = 0.0;
  if (vb.y >= 0.0) {
    float gap = length(p - vec2(cos(vb.z), sin(vb.z)) * 0.85);
    float hole = vb.y * 2.4;
    if (gap < hole) discard;
    torn = 1.0 - smoothstep(hole, hole + 0.07, gap);
    alpha *= 1.0 - 0.35 * vb.y;
  }
  float dd = min(d, 0.9999);
  float nz = sqrt(1.0 - dd * dd);
  vec3 n = vec3(p / max(d, 0.0001) * dd, nz);
  float cosT = sqrt(1.0 - (1.0 - nz * nz) / (1.33 * 1.33));
  float thick = thicknessAt(p, vb.w, vb.x, time, ve.x);
  vec3 film = vec3(beams(thick, cosT, 640.0), beams(thick, cosT, 535.0), beams(thick, cosT, 455.0));
  film = hueTurn(max(vec3(0.0), mix(vec3(dot(film, vec3(0.299, 0.587, 0.114))), film, 1.15)), hue);
  float fresnel = 0.02 + 0.98 * pow(1.0 - nz, 5.0);
  vec3 r = vec3(2.0 * nz * n.xy, 2.0 * nz * nz - 1.0);
  float sky = (0.08 + 1.6 * smoothstep(0.3, -0.9, r.y)) * mix(0.35, 1.0, smoothstep(-0.7, 0.1, r.z));
  float pane = box(r.xy - vec2(-0.48, -0.58), vec2(0.24, 0.17), 0.08) * step(0.0, r.z);
  pane *= 0.6 + 0.4 * smoothstep(0.1, -0.35, r.x + r.y + 1.06);
  float farSide = box(vec2(r.x - 0.42, -(r.y - 0.56)), vec2(0.075, 0.055), 0.03);
  float horizon = (1.0 - smoothstep(0.0, 0.05, abs(r.y + 0.04))) * smoothstep(-0.3, 0.4, r.z);
  vec3 behind = texture(ground, (va.xy - p * va.z * 0.85) / res).rgb;
  vec3 env = vec3(0.86, 0.92, 1.0) * (sky + horizon * 0.35) * light + behind * 1.4;
  vec3 reflected = env * film * (0.05 + 2.8 * fresnel);
  vec3 shine = (pane * 1.25 + farSide * 0.6 * nz) * mix(vec3(1.0), film * 1.7, 0.22);
  vec3 rim = smoothstep(0.93, 0.995, d) * (film * 0.3 + vec3(0.08));
  vec2 bent = (va.xy + p * va.z * (1.0 - 0.1 * dd * dd * dd)) / res;
  vec3 refracted = texture(ground, bent).rgb;
  float through = alpha * 0.8 * smoothstep(0.84, 0.985, dd);
  colour = vec4(refracted * through + (reflected + shine + rim + torn * (film * 0.5 + vec3(0.25))) * alpha, through);
}`;
