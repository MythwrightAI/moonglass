// Panels in a few lines, written the way Dear ImGui is: `panel("Line", ui => { ui.slider("speed", 0, 10) })`.
//
// The build function is run whenever the panel is drawn; each call on `ui` both describes a control and hands back
// its value now, so there is no state to wire. The values are kept by the panel, by label, where anything else (a
// viewport) reads them and hears them change. The controls drawn are real HTML (the binding's); this part describes
// them only, so another binding (or an in-viewport HUD later) draws the same panel.

export interface Control {
  kind: string;
  label: string;
  value: unknown;
  options: Record<string, unknown>;
}

export interface SliderOptions {
  /** Values are rounded to it, and to as many decimals as it has. A hundredth of the range where none is given. */
  step?: number;
  init?: number;
  /** What a double click puts it back to: `init` where none is given, else `min`. */
  reset?: number;
  /** Told the value once a drag (or a key, or a double click) is done: where an editor makes its undo step. */
  released?: (value: number) => void;
}

/** `value` held to `min` and `max` and rounded to `step`, with no more decimals than the step has. */
export function rounded(value: number, min: number, max: number, step: number): number {
  const within = Math.max(min, Math.min(max, value));
  if (!(step > 0)) return within;
  const decimals = Math.min(10, (String(step).split('.')[1] ?? '').length);
  const stepped = Math.round((within - min) / step) * step + min;
  return Number(Math.max(min, Math.min(max, stepped)).toFixed(decimals));
}

export interface UI {
  heading(text: string): void;
  slider(label: string, min: number, max: number, options?: SliderOptions): number;
  toggle(label: string, init?: boolean): boolean;
  /** True in the run just after it was pressed. */
  button(label: string): boolean;
  /** True in the run just after the slider (or other control) of that label was let go. */
  released(label: string): boolean;
  choice<T extends string>(label: string, options: readonly T[], init?: T): T;
  readout(label: string, value: string | number): void;
}

type Heard = () => void;

/** A panel's values, by label. */
export class PanelState {
  private values = new Map<string, unknown>();
  private pressed = new Set<string>();
  private lettings = new Set<string>();
  private heard = new Set<Heard>();

  get<T>(label: string, otherwise: T): T {
    return (this.values.has(label) ? this.values.get(label) : otherwise) as T;
  }

  has(label: string): boolean {
    return this.values.has(label);
  }

  set(label: string, value: unknown): void {
    if (this.values.get(label) === value) return;
    this.values.set(label, value);
    this.tell();
  }

  /** Gives `label` its first value without telling anyone: a panel's build does this as it is drawn. */
  init(label: string, value: unknown): void {
    if (!this.values.has(label)) this.values.set(label, value);
  }

  press(label: string): void {
    this.pressed.add(label);
    this.tell();
  }

  /** A control was let go: a drag ended, a key moved it, a double click reset it. */
  release(label: string): void {
    this.lettings.add(label);
    this.tell();
  }

  /** Whether `label` was let go since it was last asked; asking forgets it. */
  takeRelease(label: string): boolean {
    return this.lettings.delete(label);
  }

  /** Whether `label` was pressed since it was last asked; asking forgets it. */
  takePress(label: string): boolean {
    return this.pressed.delete(label);
  }

  /** Tells whoever draws the panel to draw it again: a readout whose value is kept elsewhere changed. */
  refresh(): void {
    this.tell();
  }

  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }

  private tell(): void {
    for (const one of this.heard) one();
  }
}

export type Build = (ui: UI) => void;

export interface ImmediatePanel {
  id: string;
  title: string;
  build: Build;
  state: PanelState;
}

/** A panel written immediately; register it as a view to dock it. */
export function panel(title: string, build: Build, id = title.toLowerCase().replace(/\W+/g, '-')): ImmediatePanel {
  return { id, title, build, state: new PanelState() };
}

/** Runs a panel's build once, and hands back the controls it described, in order. */
export function describe(built: ImmediatePanel): Control[] {
  const { state } = built;
  const controls: Control[] = [];
  const kept = <T>(label: string, init: T): T => {
    state.init(label, init);
    return state.get(label, init);
  };
  const ui: UI = {
    heading(text) {
      controls.push({ kind: 'heading', label: text, value: null, options: {} });
    },
    slider(label, min, max, options = {}) {
      const step = options.step ?? (max - min) / 100;
      const value = rounded(kept(label, options.init ?? min), min, max, step);
      const reset = rounded(options.reset ?? options.init ?? min, min, max, step);
      controls.push({ kind: 'slider', label, value, options: { min, max, step, reset, released: options.released } });
      return value;
    },
    released(label) {
      return state.takeRelease(label);
    },
    toggle(label, init = false) {
      const value = kept(label, init);
      controls.push({ kind: 'toggle', label, value, options: {} });
      return value;
    },
    button(label) {
      controls.push({ kind: 'button', label, value: null, options: {} });
      return state.takePress(label);
    },
    choice(label, options, init) {
      const value = kept(label, init ?? options[0]!);
      controls.push({ kind: 'choice', label, value, options: { options } });
      return value;
    },
    readout(label, value) {
      controls.push({ kind: 'readout', label, value, options: {} });
    },
  };
  built.build(ui);
  return controls;
}
