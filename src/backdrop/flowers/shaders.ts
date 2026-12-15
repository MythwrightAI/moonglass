// The flowers' shaders (decisions 0015, 0176), written here for moon glass: the petals come already turned, lit and laid
// out as triangles (`src/core/petalmesh.ts`), the same on every rung, so a shader only puts each where it stands and draws
// its colour, a little darker along a vein (`veinAt` says the same in the core). The ground the bubbles float over
// (`../bubbles/wgsl.ts`, `glsl.ts`) is the flowers' too.

/** place = (x, y) in device pixels, ink = (r, g, b, a) already times its alpha, vein = (phase, strength, from a midrib). */
export const PETALS_WGSL = /* wgsl */ `
struct U { res: vec4f };
@group(0) @binding(0) var<uniform> u: U;

struct V {
  @builtin(position) pos: vec4f,
  @location(0) ink: vec4f,
  @location(1) vein: vec3f,
};

@vertex fn vs(@location(0) place: vec2f, @location(1) ink: vec4f, @location(2) vein: vec3f) -> V {
  var o: V;
  o.pos = vec4f(place.x / u.res.x * 2.0 - 1.0, 1.0 - place.y / u.res.y * 2.0, 0.0, 1.0);
  o.ink = ink;
  o.vein = vein;
  return o;
}

@fragment fn fs(v: V) -> @location(0) vec4f {
  let wave = 0.5 + 0.5 * cos(v.vein.x * 6.2831853);
  let dark = 1.0 - v.vein.y * (pow(wave, 6.0) + 1.6 * exp(-v.vein.z * v.vein.z * 900.0));
  return vec4f(v.ink.rgb * dark, v.ink.a);
}
`;

export const PETALS_VERTEX_GLSL = `#version 300 es
layout(location = 0) in vec2 place;
layout(location = 1) in vec4 ink;
layout(location = 2) in vec3 vein;
uniform vec2 res;
out vec4 inked;
out vec3 veined;
void main() {
  gl_Position = vec4(place.x / res.x * 2.0 - 1.0, 1.0 - place.y / res.y * 2.0, 0.0, 1.0);
  inked = ink;
  veined = vein;
}`;

export const PETALS_FRAGMENT_GLSL = `#version 300 es
precision highp float;
in vec4 inked;
in vec3 veined;
out vec4 colour;
void main() {
  float wave = 0.5 + 0.5 * cos(veined.x * 6.2831853);
  float dark = 1.0 - veined.y * (pow(wave, 6.0) + 1.6 * exp(-veined.z * veined.z * 900.0));
  colour = vec4(inked.rgb * dark, inked.a);
}`;
