// The snow and the rain on the WebGL2 rung (decision 0167): the same ground, and the sprites by an instanced program of
// the rung's own, shaped as WebGPU shapes them.

import { packSprites, SPRITE_FLOATS } from '../../core/weather.ts';
import { shader } from '../../gpu/shader.ts';
import type { Target, WebGl2Device } from '../../gpu/types.ts';
import { COPY_GLSL, GROUND_GLSL } from '../bubbles/glsl.ts';
import type { SceneSize } from '../scene.ts';
import type { SpritePainter } from './paint.ts';
import { MOST_SPRITES } from './paint.ts';
import { PLAIN_GROUND_GLSL, SPRITES_FRAGMENT_GLSL, SPRITES_VERTEX_GLSL } from './shaders.ts';

const groundShader = shader({ name: 'weather-ground', inputs: 0, uniforms: 8, glsl: GROUND_GLSL });
const plainShader = shader({ name: 'weather-plain', inputs: 0, uniforms: 8, glsl: PLAIN_GROUND_GLSL });
const copyShader = shader({ name: 'weather-copy', inputs: 1, uniforms: 0, glsl: COPY_GLSL });

function compiled(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const one = gl.createShader(type)!;
  gl.shaderSource(one, source);
  gl.compileShader(one);
  if (!gl.getShaderParameter(one, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`The weather's GLSL did not compile: ${gl.getShaderInfoLog(one)}`);
  return one;
}

export function webGl2Sprites(device: WebGl2Device): SpritePainter {
  const { gl } = device.raw;
  const program = gl.createProgram()!;
  gl.attachShader(program, compiled(gl, gl.VERTEX_SHADER, SPRITES_VERTEX_GLSL));
  gl.attachShader(program, compiled(gl, gl.FRAGMENT_SHADER, SPRITES_FRAGMENT_GLSL));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`The weather's GLSL did not link: ${gl.getProgramInfoLog(program)}`);
  const resAt = gl.getUniformLocation(program, 'res');
  const inkAt = gl.getUniformLocation(program, 'ink');
  const instances = new Float32Array(MOST_SPRITES * SPRITE_FLOATS);
  const buffer = gl.createBuffer();
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, instances.byteLength, gl.DYNAMIC_DRAW);
  for (const at of [0, 1, 2]) {
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 4, gl.FLOAT, false, SPRITE_FLOATS * 4, at * 16);
    gl.vertexAttribDivisor(at, 1);
  }
  gl.bindVertexArray(null);
  let ground: Target | null = null;
  let size: SceneSize | null = null;
  let groundKey = '';

  const paint: SpritePainter['paint'] = (sprites, ask) => {
    if (!size) return;
    const key = `${size.pixelWidth}x${size.pixelHeight}:${ask.ground.join(',')}:${ask.plain}`;
    if (key !== groundKey || !ground) {
      groundKey = key;
      const width = Math.max(1, Math.round(size.pixelWidth / 2));
      const height = Math.max(1, Math.round(size.pixelHeight / 2));
      if (!ground || ground.width !== width || ground.height !== height) {
        ground?.dispose();
        ground = device.target(width, height);
      }
      device.pass(ask.plain ? plainShader : groundShader, { into: ground, uniforms: [...ask.ground, 1, width, height, 1, 0] });
    }
    device.pass(copyShader, { into: 'screen', inputs: [ground] });
    const count = packSprites(sprites, size.ratio, instances);
    if (!count) return;
    gl.useProgram(program);
    gl.uniform2f(resAt, size.pixelWidth, size.pixelHeight);
    gl.uniform4f(inkAt, ask.ink[0], ask.ink[1], ask.ink[2], 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, instances, 0, count * SPRITE_FLOATS);
    gl.bindVertexArray(vao);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  };

  return {
    resize(next) {
      size = next;
      groundKey = '';
    },
    paint,
    async measure(sprites, ask) {
      const began = performance.now();
      paint(sprites, ask);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      return performance.now() - began;
    },
    dispose() {
      ground?.dispose();
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    },
  };
}
