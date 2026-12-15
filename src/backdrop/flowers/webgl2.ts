// The flowers on the WebGL2 rung (decisions 0015, 0176): the same ground, and the petals' triangles as the core lays them
// out, drawn by a program of the rung's own.

import { layPetals } from '../../core/flowers.ts';
import type { PetalField } from '../../core/flowers.ts';
import { PetalTriangles, VERTEX_FLOATS } from '../../core/petalmesh.ts';
import { shader } from '../../gpu/shader.ts';
import type { Target, WebGl2Device } from '../../gpu/types.ts';
import { COPY_GLSL, GROUND_GLSL } from '../bubbles/glsl.ts';
import type { SceneSize } from '../scene.ts';
import type { FlowerPainter, FlowerPaintAsk } from './paint.ts';
import { PETALS_FRAGMENT_GLSL, PETALS_VERTEX_GLSL } from './shaders.ts';

const groundShader = shader({ name: 'flowers-ground', inputs: 0, uniforms: 8, glsl: GROUND_GLSL });
const copyShader = shader({ name: 'flowers-copy', inputs: 1, uniforms: 0, glsl: COPY_GLSL });

function compiled(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const one = gl.createShader(type)!;
  gl.shaderSource(one, source);
  gl.compileShader(one);
  if (!gl.getShaderParameter(one, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`The petals' GLSL did not compile: ${gl.getShaderInfoLog(one)}`);
  return one;
}

export function webGl2Flowers(device: WebGl2Device): FlowerPainter {
  const { gl } = device.raw;
  const program = gl.createProgram()!;
  gl.attachShader(program, compiled(gl, gl.VERTEX_SHADER, PETALS_VERTEX_GLSL));
  gl.attachShader(program, compiled(gl, gl.FRAGMENT_SHADER, PETALS_FRAGMENT_GLSL));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`The petals' GLSL did not link: ${gl.getProgramInfoLog(program)}`);
  const resAt = gl.getUniformLocation(program, 'res');
  const laid = new PetalTriangles();
  const buffer = gl.createBuffer();
  const order = gl.createBuffer();
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (const [at, floats, from] of [[0, 2, 0], [1, 4, 2], [2, 3, 6]] as const) {
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, floats, gl.FLOAT, false, VERTEX_FLOATS * 4, from * 4);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
  gl.bindVertexArray(null);
  let ground: Target | null = null;
  let size: SceneSize | null = null;
  let groundKey = '';

  const paint = (field: PetalField, ask: FlowerPaintAsk) => {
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
    if (!layPetals(field, size.ratio, ask.quality, laid)) return;
    gl.useProgram(program);
    gl.uniform2f(resAt, size.pixelWidth, size.pixelHeight);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, laid.vertices, gl.STREAM_DRAW, 0, laid.vertexCount * VERTEX_FLOATS);
    gl.bindVertexArray(vao);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, laid.indices, gl.STREAM_DRAW, 0, laid.indexCount);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawElements(gl.TRIANGLES, laid.indexCount, gl.UNSIGNED_INT, 0);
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
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      return performance.now() - began;
    },
    dispose() {
      ground?.dispose();
      gl.deleteBuffer(buffer);
      gl.deleteBuffer(order);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    },
  };
}
