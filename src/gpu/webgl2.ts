// The WebGL2 rung (decision 0008): textures, targets (a texture and its framebuffer), samplers (WebGL2's own sampler
// objects), a full-screen pass linked from moon glass's vertex stage and the app's GLSL ES 3.0, and a target read back.
// A target's first row in memory is the picture's top row, as on WebGPU (see shader.ts), so nothing is turned over.
//
// A pass sets what it uses (the program, the framebuffer, the viewport, the units it binds, the uniform buffer at
// binding point 0) and leaves it set: an app drawing its own GL beside it sets its own state, as GL asks of everyone.

import type { ColorSpace } from './colorspace.ts';
import { tookSpace } from './colorspace.ts';
import { cannotRun, RUNG_NAMES } from './rungs.ts';
import type { Miss } from './rungs.ts';
import { GLSL_VERTEX } from './shader.ts';
import type { Lost, PassAsk, PixelSource, Sampler, SamplerAsk, Shader, Target, Texture, WebGl2Device } from './types.ts';
import { configureAgain, feedbackSaid, heldSurface, inputsSaid, notTargetSaid, sizeOf, unconfiguredSaid, uniformsOf } from './types.ts';

interface GlTexture extends Texture {
  target?: true;
  tex: WebGLTexture;
  fbo: WebGLFramebuffer | null;
  width: number;
  height: number;
}

interface Program {
  program: WebGLProgram;
  flip: WebGLUniformLocation | null;
  block: number;
  inputs: (WebGLUniformLocation | null)[];
}

/** Opens WebGL2 on a canvas, or `null` where the canvas gives no WebGL2 context. */
export function openWebGl2(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  missed: Miss[],
  reason: string,
  attributes: WebGLContextAttributes = {},
  alphaMode: 'premultiplied' | 'opaque' = 'opaque',
  colorSpace: ColorSpace = 'srgb',
): WebGl2Device | null {
  const alpha = alphaMode === 'premultiplied';
  const gl = canvas.getContext('webgl2', { alpha, antialias: false, depth: false, stencil: false, premultipliedAlpha: alpha, ...attributes }) as WebGL2RenderingContext | null;
  if (!gl) return null;
  // Where the browser has it: one with no `drawingBufferColorSpace` draws in sRGB, as it says.
  if ('drawingBufferColorSpace' in gl) gl.drawingBufferColorSpace = colorSpace;
  const took = tookSpace((gl as { drawingBufferColorSpace?: string }).drawingBufferColorSpace);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  const vao = gl.createVertexArray();
  const ubo = gl.createBuffer();
  const programs = new Map<Shader, Program>();
  const fallback = makeSampler(gl, { filter: 'linear', wrap: 'clamp' });
  let gone = false;
  const surface = heldSurface(canvas);
  /** The fences of frames marked and not yet seen finished, oldest first. */
  const fences: WebGLSync[] = [];

  // A context taken back by the browser is told, and the canvas may be acquired again once it is restored.
  let tellLost: (lost: Lost) => void = () => {};
  const lost = new Promise<Lost>((resolve) => (tellLost = resolve));
  const onLost = (event: Event) => {
    event.preventDefault(); // without this, the browser never gives the context back
    if (gone) return;
    const again = new Promise<void>((resolve) => canvas.addEventListener('webglcontextrestored', () => resolve(), { once: true }));
    tellLost({ why: 'The WebGL2 context was lost (the GPU was reset, or the browser took it back); it will be acquired again once restored.', again });
  };
  canvas.addEventListener('webglcontextlost', onLost as EventListener);

  const compile = (type: number, source: string, name: string): WebGLShader => {
    const one = gl.createShader(type)!;
    gl.shaderSource(one, source);
    gl.compileShader(one);
    if (!gl.getShaderParameter(one, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      const said = gl.getShaderInfoLog(one);
      gl.deleteShader(one);
      throw new Error(`The shader ${name}'s GLSL did not compile: ${said}`);
    }
    return one;
  };

  const programOf = (shader: Shader): Program => {
    const kept = programs.get(shader);
    if (kept) return kept;
    if (!shader.glsl) throw new Error(cannotRun(shader, 'webgl2'));
    const program = gl.createProgram()!;
    const vertex = compile(gl.VERTEX_SHADER, GLSL_VERTEX, shader.name);
    const fragment = compile(gl.FRAGMENT_SHADER, shader.glsl, shader.name);
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(`The shader ${shader.name}'s GLSL did not link: ${gl.getProgramInfoLog(program)}`);
    }
    const block = gl.getUniformBlockIndex(program, 'U');
    if (block !== gl.INVALID_INDEX) gl.uniformBlockBinding(program, block, 0);
    const made: Program = {
      program,
      flip: gl.getUniformLocation(program, 'mgFlip'),
      block,
      inputs: Array.from({ length: shader.inputs }, (_, i) => gl.getUniformLocation(program, `input${i}`)),
    };
    programs.set(shader, made);
    return made;
  };

  const fresh = (): WebGLTexture => {
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  };
  /** A target's storage, fixed in size as a framebuffer's attachment wants, attached to its framebuffer. */
  const store = (one: GlTexture, width: number, height: number) => {
    one.tex = fresh();
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, Math.max(1, width), Math.max(1, height));
    gl.bindFramebuffer(gl.FRAMEBUFFER, one.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, one.tex, 0);
    one.width = width;
    one.height = height;
  };
  const write = (source: PixelSource, whole: boolean) => {
    if (source instanceof ImageData) {
      if (whole) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, source.width, source.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, source.data);
      else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, source.width, source.height, gl.RGBA, gl.UNSIGNED_BYTE, source.data);
    } else if (whole) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source as TexImageSource);
    else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source as TexImageSource);
  };

  const made = (width: number, height: number, isTarget: boolean): GlTexture => {
    const one: GlTexture = {
      tex: null as unknown as WebGLTexture,
      fbo: isTarget ? gl.createFramebuffer() : null,
      width,
      height,
      ...(isTarget ? { target: true as const } : {}),
      update(source) {
        const size = sizeOf(source);
        if (!one.fbo) {
          // A texture's size follows its source: texImage2D makes it whatever size it is given.
          gl.bindTexture(gl.TEXTURE_2D, one.tex);
          write(source, true);
          one.width = size.width;
          one.height = size.height;
          return;
        }
        if (size.width !== one.width || size.height !== one.height) {
          gl.deleteTexture(one.tex);
          store(one, size.width, size.height);
        }
        gl.bindTexture(gl.TEXTURE_2D, one.tex);
        write(source, false);
      },
      dispose() {
        gl.deleteTexture(one.tex);
        if (one.fbo) gl.deleteFramebuffer(one.fbo);
      },
    };
    if (isTarget) store(one, width, height);
    else one.tex = fresh();
    return one;
  };

  const device: WebGl2Device = {
    rung: 'webgl2',
    name: RUNG_NAMES.webgl2,
    reason,
    missed,
    colorSpace: took,
    canvas,
    cannot: [],
    lost,
    raw: { gl },
    size(width, height) {
      surface.size(width, height);
    },
    texture(source) {
      const size = sizeOf(source);
      const one = made(size.width, size.height, false);
      one.update(source);
      return one as Texture;
    },
    target(width, height) {
      return made(width, height, true) as Target;
    },
    sampler(ask: SamplerAsk = {}) {
      return makeSampler(gl, { filter: ask.filter ?? 'linear', wrap: ask.wrap ?? 'clamp' });
    },
    glTexture(texture) {
      return (texture as GlTexture).tex;
    },
    pass(shader, ask: PassAsk) {
      const inputs = ask.inputs ?? [];
      if (inputs.length !== shader.inputs) throw new Error(inputsSaid(shader, inputs.length));
      if (ask.into !== 'screen' && inputs.includes(ask.into)) throw new Error(feedbackSaid(shader));
      const program = programOf(shader);
      const into = ask.into === 'screen' ? null : (ask.into as GlTexture);
      if (into && !into.fbo) throw new Error(notTargetSaid(shader));
      if (!into && !surface.configured()) throw new Error(unconfiguredSaid(shader));
      gl.bindFramebuffer(gl.FRAMEBUFFER, into?.fbo ?? null);
      gl.viewport(0, 0, into?.width ?? canvas.width, into?.height ?? canvas.height);
      gl.useProgram(program.program);
      gl.uniform1f(program.flip, into ? -1 : 1);
      if (program.block !== gl.INVALID_INDEX) {
        gl.bindBuffer(gl.UNIFORM_BUFFER, ubo);
        gl.bufferData(gl.UNIFORM_BUFFER, uniformsOf(shader, ask.uniforms), gl.DYNAMIC_DRAW);
        gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo);
      }
      const sampler = ((ask.sampler as GlSampler | undefined) ?? fallback).sampler;
      inputs.forEach((input, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, (input as GlTexture).tex);
        gl.bindSampler(i, sampler);
        gl.uniform1i(program.inputs[i] ?? null, i);
      });
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.SCISSOR_TEST);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    async prepare(shader) {
      programOf(shader);
    },
    async read(target) {
      const one = target as GlTexture;
      gl.bindFramebuffer(gl.FRAMEBUFFER, one.fbo);
      const data = new Uint8Array(one.width * one.height * 4);
      gl.readPixels(0, 0, one.width, one.height, gl.RGBA, gl.UNSIGNED_BYTE, data);
      return { width: one.width, height: one.height, data };
    },
    fence() {
      const one = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!one) return; // a lost context makes none: nothing is in flight on it
      fences.push(one);
      gl.flush();
    },
    inFlight() {
      // A fence's status changes only between tasks (WebGL's rule), so this is the state as last told: never a wait.
      while (fences.length && gl.getSyncParameter(fences[0]!, gl.SYNC_STATUS) === gl.SIGNALED) gl.deleteSync(fences.shift()!);
      if (gl.isContextLost()) fences.length = 0;
      return fences.length;
    },
    configured: () => surface.configured(),
    unconfigure: () => surface.letGo(),
    dispose() {
      gone = true;
      for (const one of fences.splice(0)) gl.deleteSync(one);
      canvas.removeEventListener('webglcontextlost', onLost as EventListener);
      for (const one of programs.values()) gl.deleteProgram(one.program);
      programs.clear();
      gl.deleteBuffer(ubo);
      gl.deleteVertexArray(vao);
      fallback.dispose();
    },
  };
  configureAgain.set(device, () => surface.again());
  return device;
}

interface GlSampler extends Sampler {
  sampler: WebGLSampler;
}

function makeSampler(gl: WebGL2RenderingContext, ask: Required<SamplerAsk>): GlSampler {
  const sampler = gl.createSampler()!;
  const filter = ask.filter === 'nearest' ? gl.NEAREST : gl.LINEAR;
  const wrap = ask.wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.samplerParameteri(sampler, gl.TEXTURE_MIN_FILTER, filter);
  gl.samplerParameteri(sampler, gl.TEXTURE_MAG_FILTER, filter);
  gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_S, wrap);
  gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_T, wrap);
  return { ask, sampler, dispose: () => gl.deleteSampler(sampler) };
}
