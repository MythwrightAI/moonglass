// The bubbles on the WebGL2 rung (decision 0010): as on WebGPU, the ground by a pass of the shared surface into a
// target, copied to the screen, and the bubbles drawn over it instanced by a program of the rung's own (`raw.gl`),
// with simpler maths (glsl.ts). It sets the GL state it uses each frame, as the shared passes do.

import { INSTANCE_FLOATS, MOST_BUBBLES, MOST_DROPLETS, pack } from '../../core/bubbles.ts';
import type { BubbleField } from '../../core/bubbles.ts';
import { shader } from '../../gpu/shader.ts';
import type { Target, WebGl2Device } from '../../gpu/types.ts';
import type { SceneSize } from '../scene.ts';
import { BUBBLES_FRAGMENT_GLSL, BUBBLES_VERTEX_GLSL, COPY_GLSL, GROUND_GLSL } from './glsl.ts';
import type { Painter, PaintAsk } from './paint.ts';

const groundShader = shader({ name: 'bubbles-ground', inputs: 0, uniforms: 8, glsl: GROUND_GLSL });
const copyShader = shader({ name: 'bubbles-copy', inputs: 1, uniforms: 0, glsl: COPY_GLSL });

function compiled(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const one = gl.createShader(type)!;
  gl.shaderSource(one, source);
  gl.compileShader(one);
  if (!gl.getShaderParameter(one, gl.COMPILE_STATUS) && !gl.isContextLost()) {
    throw new Error(`The bubbles' GLSL did not compile: ${gl.getShaderInfoLog(one)}`);
  }
  return one;
}

export function webGl2Painter(device: WebGl2Device): Painter {
  const { gl } = device.raw;
  const program = gl.createProgram()!;
  const vertex = compiled(gl, gl.VERTEX_SHADER, BUBBLES_VERTEX_GLSL);
  const fragment = compiled(gl, gl.FRAGMENT_SHADER, BUBBLES_FRAGMENT_GLSL);
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(`The bubbles' GLSL did not link: ${gl.getProgramInfoLog(program)}`);
  }
  const at = (name: string) => gl.getUniformLocation(program, name);
  const where = { res: at('res'), time: at('time'), hue: at('hue'), light: at('light'), ground: at('ground') };

  const instances = new Float32Array((MOST_BUBBLES + MOST_DROPLETS) * INSTANCE_FLOATS);
  const buffer = gl.createBuffer();
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, instances.byteLength, gl.DYNAMIC_DRAW);
  for (const [location, offset] of [
    [0, 0],
    [1, 16],
    [2, 32],
    [3, 48],
  ] as const) {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 4, gl.FLOAT, false, INSTANCE_FLOATS * 4, offset);
    gl.vertexAttribDivisor(location, 1);
  }
  gl.bindVertexArray(null);

  let ground: Target | null = null;
  let size: SceneSize | null = null;
  let groundKey = '';

  const paint = (field: BubbleField, ask: PaintAsk) => {
    if (!size) return;
    const key = `${size.pixelWidth}x${size.pixelHeight}:${ask.ground.join(',')}`;
    if (key !== groundKey || !ground) {
      groundKey = key;
      const width = Math.max(1, Math.round(size.pixelWidth / 2));
      const height = Math.max(1, Math.round(size.pixelHeight / 2));
      if (!ground || ground.width !== width || ground.height !== height) {
        ground?.dispose();
        ground = device.target(width, height);
      }
      device.pass(groundShader, { into: ground, uniforms: [...ask.ground, 1, width, height, 1, 0] });
    }
    device.pass(copyShader, { into: 'screen', inputs: [ground] });
    const counted = pack(field, size.ratio, instances);
    const total = counted.bubbles + counted.droplets;
    if (!total) return;
    gl.useProgram(program);
    gl.uniform2f(where.res, size.pixelWidth, size.pixelHeight);
    gl.uniform1f(where.time, field.time);
    gl.uniform1f(where.hue, ask.hue);
    gl.uniform1f(where.light, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, device.glTexture(ground));
    gl.bindSampler(0, null);
    gl.uniform1i(where.ground, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, instances, 0, total * INSTANCE_FLOATS);
    gl.bindVertexArray(vao);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, total);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  };

  return {
    resize(next) {
      size = next;
      groundKey = '';
    },
    paint,
    async measure(field, ask) {
      const began = performance.now();
      paint(field, ask);
      // Reading one pixel waits for the GPU to have drawn everything before it.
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
