// The part of three.js 0.187 moon glass's three.js surface and its users touch, declared by hand: the node_modules
// three is borrowed from carries no types of its own, and nothing may be installed to add them. Begun from Motorworks'
// declaration. Only what is used is declared, and loosely where three is loose; a member three lacks fails at run
// time, not here. An app that uses more of three adds to it, or declares its own beside it.

declare module 'three/webgpu' {
  export type ColorLike = Color | string | number;

  export class Vector2 {
    constructor(x?: number, y?: number);
    x: number;
    y: number;
    set(x: number, y: number): this;
  }

  export class Vector3 {
    constructor(x?: number, y?: number, z?: number);
    x: number;
    y: number;
    z: number;
    set(x: number, y: number, z: number): this;
    copy(v: Vector3): this;
    clone(): Vector3;
    add(v: Vector3): this;
    sub(v: Vector3): this;
    addScaledVector(v: Vector3, s: number): this;
    subVectors(a: Vector3, b: Vector3): this;
    multiplyScalar(s: number): this;
    setScalar(s: number): this;
    lerp(v: Vector3, t: number): this;
    length(): number;
    distanceTo(v: Vector3): number;
    normalize(): this;
    crossVectors(a: Vector3, b: Vector3): this;
    setFromMatrixColumn(m: Matrix4, index: number): this;
    setFromSpherical(s: Spherical): this;
    project(camera: Camera): this;
  }

  export class Spherical {
    constructor(radius?: number, phi?: number, theta?: number);
    radius: number;
    phi: number;
    theta: number;
    set(radius: number, phi: number, theta: number): this;
    setFromVector3(v: Vector3): this;
    makeSafe(): this;
  }

  export class Euler {
    x: number;
    y: number;
    z: number;
    set(x: number, y: number, z: number): this;
  }

  export class Matrix4 {
    elements: number[];
    compose(position: Vector3, quaternion: Quaternion, scale: Vector3): this;
    makeTranslation(x: number, y: number, z: number): this;
  }

  export class Quaternion {
    setFromEuler(e: Euler): this;
  }

  export class Color {
    constructor(color?: ColorLike);
    r: number;
    g: number;
    b: number;
    set(color: ColorLike): this;
    copy(c: Color): this;
    lerp(c: Color, t: number): this;
    lerpColors(a: Color, b: Color, t: number): this;
    multiplyScalar(s: number): this;
    getHex(): number;
    getHexString(): string;
  }

  export class Layers {
    set(channel: number): void;
  }

  export class Object3D {
    name: string;
    position: Vector3;
    rotation: Euler;
    scale: Vector3;
    quaternion: Quaternion;
    visible: boolean;
    castShadow: boolean;
    receiveShadow: boolean;
    frustumCulled: boolean;
    renderOrder: number;
    userData: Record<string, unknown>;
    parent: Object3D | null;
    children: Object3D[];
    matrixAutoUpdate: boolean;
    add(...objects: Object3D[]): this;
    remove(...objects: Object3D[]): this;
    clear(): this;
    traverse(callback: (object: Object3D) => void): void;
    lookAt(x: number | Vector3, y?: number, z?: number): void;
    updateMatrix(): void;
    updateMatrixWorld(force?: boolean): void;
    getWorldPosition(target: Vector3): Vector3;
  }

  export class Group extends Object3D {}

  export class Box3 {
    constructor();
    min: Vector3;
    max: Vector3;
    setFromObject(object: Object3D, precise?: boolean): this;
    isEmpty(): boolean;
    getSize(target: Vector3): Vector3;
    getCenter(target: Vector3): Vector3;
  }

  export class Scene extends Object3D {
    background: Color | null;
    fog: Fog | null;
  }

  export class Fog {
    constructor(color: ColorLike, near?: number, far?: number);
    color: Color;
  }

  export class Camera extends Object3D {
    matrixWorld: Matrix4;
  }

  export class PerspectiveCamera extends Camera {
    constructor(fov?: number, aspect?: number, near?: number, far?: number);
    fov: number;
    aspect: number;
    near: number;
    far: number;
    updateProjectionMatrix(): void;
    setViewOffset(fullWidth: number, fullHeight: number, x: number, y: number, width: number, height: number): void;
    clearViewOffset(): void;
  }

  export class BufferAttribute {
    constructor(array: Float32Array, itemSize: number);
    array: Float32Array;
    needsUpdate: boolean;
  }

  export class BufferGeometry {
    index: { count: number } | null;
    attributes: Record<string, { count: number } | undefined>;
    drawRange: { start: number; count: number };
    setAttribute(name: string, attribute: BufferAttribute): this;
    getAttribute(name: string): BufferAttribute;
    setDrawRange(start: number, count: number): void;
    computeBoundingSphere(): void;
    translate(x: number, y: number, z: number): this;
    rotateX(angle: number): this;
    rotateY(angle: number): this;
    rotateZ(angle: number): this;
    scale(x: number, y: number, z: number): this;
    dispose(): void;
  }

  export class BoxGeometry extends BufferGeometry {
    constructor(width?: number, height?: number, depth?: number);
  }
  export class CylinderGeometry extends BufferGeometry {
    constructor(radiusTop?: number, radiusBottom?: number, height?: number, radialSegments?: number);
  }
  export class SphereGeometry extends BufferGeometry {
    constructor(radius?: number, widthSegments?: number, heightSegments?: number);
  }
  export class PlaneGeometry extends BufferGeometry {
    constructor(width?: number, height?: number);
  }
  export class RingGeometry extends BufferGeometry {
    constructor(innerRadius?: number, outerRadius?: number, thetaSegments?: number);
  }

  export interface MaterialOptions {
    color?: ColorLike;
    emissive?: ColorLike;
    emissiveIntensity?: number;
    roughness?: number;
    metalness?: number;
    transparent?: boolean;
    opacity?: number;
    wireframe?: boolean;
    side?: number;
    depthWrite?: boolean;
    flatShading?: boolean;
    vertexColors?: boolean;
    toneMapped?: boolean;
  }

  export class Material {
    transparent: boolean;
    opacity: number;
    needsUpdate: boolean;
    depthWrite: boolean;
    dispose(): void;
  }
  export class MeshStandardMaterial extends Material {
    constructor(options?: MaterialOptions);
    color: Color;
    emissive: Color;
    emissiveIntensity: number;
    roughness: number;
    metalness: number;
  }
  export class MeshBasicMaterial extends Material {
    constructor(options?: MaterialOptions);
    color: Color;
  }
  export class LineBasicMaterial extends Material {
    constructor(options?: MaterialOptions);
    color: Color;
  }

  export class Mesh extends Object3D {
    constructor(geometry?: BufferGeometry, material?: Material);
    readonly isMesh: true;
    geometry: BufferGeometry;
    material: Material;
  }

  export class InstancedMesh extends Mesh {
    constructor(geometry: BufferGeometry, material: Material, count: number);
    count: number;
    instanceMatrix: { needsUpdate: boolean };
    setMatrixAt(index: number, matrix: Matrix4): void;
    setColorAt(index: number, color: Color): void;
    instanceColor: { needsUpdate: boolean } | null;
    computeBoundingSphere(): void;
    dispose(): void;
  }

  export class LineSegments extends Object3D {
    constructor(geometry?: BufferGeometry, material?: Material);
    geometry: BufferGeometry;
    material: Material;
  }

  export class GridHelper extends Object3D {
    constructor(size?: number, divisions?: number, color1?: ColorLike, color2?: ColorLike);
    material: Material;
  }

  export class Light extends Object3D {
    color: Color;
    intensity: number;
  }
  export class HemisphereLight extends Light {
    constructor(sky?: ColorLike, ground?: ColorLike, intensity?: number);
  }
  export class AmbientLight extends Light {
    constructor(color?: ColorLike, intensity?: number);
  }
  export class DirectionalLight extends Light {
    constructor(color?: ColorLike, intensity?: number);
    target: Object3D;
    shadow: {
      mapSize: Vector2;
      bias: number;
      normalBias: number;
      camera: { left: number; right: number; top: number; bottom: number; near: number; far: number; updateProjectionMatrix(): void };
    };
  }

  export interface Intersection {
    distance: number;
    object: Object3D;
    /** The instance of an `InstancedMesh` hit. */
    instanceId?: number;
  }

  export class Raycaster {
    setFromCamera(coords: Vector2, camera: Camera): void;
    intersectObjects(objects: Object3D[], recursive?: boolean): Intersection[];
    intersectObject(object: Object3D, recursive?: boolean): Intersection[];
  }

  export interface RendererOptions {
    canvas?: HTMLCanvasElement;
    antialias?: boolean;
    forceWebGL?: boolean;
    alpha?: boolean;
    powerPreference?: 'high-performance' | 'low-power';
  }

  export class WebGPURenderer {
    constructor(options?: RendererOptions);
    domElement: HTMLCanvasElement;
    backend: { isWebGPUBackend?: boolean; isWebGLBackend?: boolean };
    info: { autoReset: boolean; reset(): void; render: { drawCalls: number; triangles: number; calls: number; frameCalls: number } };
    shadowMap: { enabled: boolean; type: number };
    toneMapping: number;
    toneMappingExposure: number;
    outputColorSpace: string;
    init(): Promise<this>;
    setPixelRatio(ratio: number): void;
    setSize(width: number, height: number, updateStyle?: boolean): void;
    setClearColor(color: ColorLike, alpha?: number): void;
    render(scene: Object3D, camera: Camera): void;
    dispose(): void;
  }

  export class RenderPipeline {
    constructor(renderer: WebGPURenderer, outputNode?: unknown);
    outputNode: unknown;
    needsUpdate: boolean;
    render(): void;
    dispose(): void;
  }

  export const PCFSoftShadowMap: number;
  export const PCFShadowMap: number;
  export const ACESFilmicToneMapping: number;
  export const AgXToneMapping: number;
  export const SRGBColorSpace: string;
  export const DoubleSide: number;
}

declare module 'three/tsl' {
  import type { Camera, Object3D } from 'three/webgpu';

  export interface TextureNode {
    add(other: unknown): unknown;
  }

  export interface PassNode {
    getTextureNode(name?: string): TextureNode;
  }

  export function pass(scene: Object3D, camera: Camera, options?: { samples?: number }): PassNode;
}

declare module 'three/addons/tsl/display/BloomNode.js' {
  export function bloom(node: unknown, strength?: number, radius?: number, threshold?: number): unknown;
}
