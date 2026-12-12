// A camera for a three.js viewport: orbit about a point (left drag), pan (right or middle drag, or Shift with the
// left), dolly (the wheel), and fly (W A S D to move, Q and E down and up, while the viewport has the keyboard; the
// left drag then turns the head). It moves only while a hand is on it and says so (`changed`, `moving`), so the
// viewport draws only then. Ported from Motorworks' rig; distances are held to `near` and `far`.

import type { PerspectiveCamera } from 'three/webgpu';
import { Spherical, Vector3 } from 'three/webgpu';

export type CameraMode = 'orbit' | 'fly';

export class CameraRig {
  readonly target = new Vector3();
  mode: CameraMode = 'orbit';
  private spherical = new Spherical(70, 1.0, 0.5);
  private held = new Set<string>();
  private dragging: { button: number; x: number; y: number; pan: boolean } | null = null;
  private readonly camera: PerspectiveCamera;
  private readonly element: HTMLElement;
  private readonly changed: () => void;
  /** Whether the last pointer press moved enough to be a drag rather than a click. */
  dragged = false;

  private readonly near: number;
  private readonly far: number;

  constructor(camera: PerspectiveCamera, element: HTMLElement, changed: () => void, bounds: { near?: number; far?: number } = {}) {
    this.camera = camera;
    this.element = element;
    this.changed = changed;
    this.near = bounds.near ?? 4;
    this.far = bounds.far ?? 220;
    element.addEventListener('pointerdown', this.down);
    element.addEventListener('wheel', this.wheel, { passive: false });
    element.addEventListener('contextmenu', (event) => event.preventDefault());
    element.addEventListener('keydown', this.keydown);
    element.addEventListener('keyup', this.keyup);
    element.addEventListener('blur', this.blur);
    this.apply();
  }

  dispose(): void {
    this.element.removeEventListener('pointerdown', this.down);
    this.element.removeEventListener('wheel', this.wheel);
    this.element.removeEventListener('keydown', this.keydown);
    this.element.removeEventListener('keyup', this.keyup);
    this.element.removeEventListener('blur', this.blur);
    window.removeEventListener('pointermove', this.move);
    window.removeEventListener('pointerup', this.up);
  }

  /** Whether the camera is moving by itself (a fly key held), so the next frame is wanted. */
  moving(): boolean {
    return [...this.held].some((key) => key !== 'shift');
  }

  /** Looks at `point` from where the camera is, a little closer. */
  frame(point: Vector3, distance = 22): void {
    this.target.copy(point);
    this.spherical.radius = distance;
    this.apply();
    this.changed();
  }

  /** Dollies nearer (a factor over 1) or further, as the wheel does. */
  zoomBy(factor: number): void {
    this.spherical.radius /= factor;
    this.apply();
    this.changed();
  }

  /** Pans by `dx`, `dy` pixels of the element, as a right drag does. */
  panBy(dx: number, dy: number): void {
    const scale = (this.spherical.radius * 1.1) / (this.element.clientHeight || 1);
    const right = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
    const up = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    this.target.addScaledVector(right, -dx * scale).addScaledVector(up, dy * scale);
    this.target.y = Math.max(0, this.target.y);
    this.apply();
    this.changed();
  }

  /** Back to a view of the whole line, `span` metres long, fitted to the viewport's width and height. */
  home(centre: Vector3, span = 120): void {
    this.target.copy(centre);
    const half = (this.camera.fov * Math.PI) / 360;
    const across = Math.atan(Math.tan(half) * Math.max(0.3, this.camera.aspect));
    const distance = Math.max(span / 2 / Math.tan(across), (span * 0.32) / Math.tan(half));
    this.spherical.set(distance * 0.9, 0.64, 0.1);
    this.apply();
    this.changed();
  }

  setMode(mode: CameraMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    this.held.clear();
    // Flying, the camera turns about a point just ahead of it, which is turning the head.
    const ahead = new Vector3().subVectors(this.target, this.camera.position).normalize();
    if (mode === 'fly') {
      this.target.copy(this.camera.position).addScaledVector(ahead, 6);
      this.spherical.radius = 6;
    } else {
      this.target.copy(this.camera.position).addScaledVector(ahead, 40);
      this.target.y = Math.max(0, this.target.y);
      this.spherical.radius = this.camera.position.distanceTo(this.target);
    }
    this.apply();
    this.changed();
  }

  /** Moves the camera by fly keys held for `dt` seconds. */
  tick(dt: number): void {
    if (!this.moving()) return;
    const speed = (this.held.has('shift') ? 60 : 22) * dt * (this.far / 220);
    const forward = new Vector3().subVectors(this.target, this.camera.position);
    forward.y = 0;
    forward.normalize();
    const right = new Vector3().crossVectors(forward, new Vector3(0, 1, 0)).normalize();
    const by = new Vector3();
    if (this.held.has('w')) by.add(forward);
    if (this.held.has('s')) by.sub(forward);
    if (this.held.has('d')) by.add(right);
    if (this.held.has('a')) by.sub(right);
    if (this.held.has('e')) by.y += 1;
    if (this.held.has('q')) by.y -= 1;
    if (by.length() === 0) return;
    by.normalize().multiplyScalar(speed);
    this.target.add(by);
    this.target.y = Math.max(0, this.target.y);
    this.apply();
  }

  private apply(): void {
    this.spherical.makeSafe();
    this.spherical.phi = Math.max(0.12, Math.min(1.5, this.spherical.phi));
    this.spherical.radius = Math.max(this.near, Math.min(this.far, this.spherical.radius));
    this.camera.position.setFromSpherical(this.spherical).add(this.target);
    this.camera.lookAt(this.target);
  }

  private down = (event: PointerEvent) => {
    this.element.focus({ preventScroll: true });
    const pan = event.button === 1 || event.button === 2 || (event.button === 0 && event.shiftKey);
    this.dragging = { button: event.button, x: event.clientX, y: event.clientY, pan };
    this.dragged = false;
    window.addEventListener('pointermove', this.move);
    window.addEventListener('pointerup', this.up);
  };

  private move = (event: PointerEvent) => {
    const d = this.dragging;
    if (!d) return;
    const dx = event.clientX - d.x;
    const dy = event.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) this.dragged = true;
    d.x = event.clientX;
    d.y = event.clientY;
    const height = this.element.clientHeight || 1;
    if (d.pan) {
      const scale = (this.spherical.radius * 1.1) / height;
      const right = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
      const up = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
      this.target.addScaledVector(right, -dx * scale).addScaledVector(up, dy * scale);
      this.target.y = Math.max(0, this.target.y);
    } else {
      this.spherical.theta -= (dx / height) * Math.PI;
      this.spherical.phi -= (dy / height) * Math.PI;
    }
    this.apply();
    this.changed();
  };

  private up = () => {
    this.dragging = null;
    window.removeEventListener('pointermove', this.move);
    window.removeEventListener('pointerup', this.up);
  };

  private wheel = (event: WheelEvent) => {
    event.preventDefault();
    this.spherical.radius *= Math.exp(event.deltaY * 0.0012);
    this.apply();
    this.changed();
  };

  private keydown = (event: KeyboardEvent) => {
    if (this.mode !== 'fly' || event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (!['w', 'a', 's', 'd', 'q', 'e', 'shift'].includes(key)) return;
    event.preventDefault();
    event.stopPropagation();
    const was = this.moving();
    this.held.add(key);
    if (!was && this.moving()) this.changed();
  };

  private blur = () => this.held.clear();

  private keyup = (event: KeyboardEvent) => {
    this.held.delete(event.key.toLowerCase());
  };
}
