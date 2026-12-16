// A part put into an app while it runs, and its code changed in place (moonglass-159, decision 0181): for a panel an agent
// makes or mends as a person uses the app. Every part the panel's module exports is drawn through a stand-in of its name
// that calls the newest code for it, so to Preact it is the same part, and what it holds stays as its code is changed. Code
// that asks for its state in another order than before cannot take it over, and begins anew. New code is first drawn out of
// sight: where it fails there, what stands is never touched, and the app is told why. Where it fails only over what the
// part held, the one before is drawn again, anew.
//
//   shareParts();                                              // once: the app's own Preact and kit, for modules built apart
//   const answer = await takePart(app, '/panels/handover.js'); // built by `scripts/panel.mjs build`
//   const answer = await putPart(app, { id: 'handover', title: 'Handover', component: Handover }, { Handover });

import type { ComponentChildren, ComponentType, VNode } from 'preact';
import * as preact from 'preact';
import { Component, options } from 'preact';
import * as hooks from 'preact/hooks';
import * as jsx from 'preact/jsx-runtime';
import type { MoonGlass, View } from '../core/app.ts';
import { asksFor } from '../core/live.ts';

type Draw = (props: Record<string, unknown>) => VNode | null;

const newest = new Map<string, Draw>();
const standIns = new Map<string, Draw>();
const named = new WeakMap<object, string>();
let hearing = false;

/** Has what is drawn of a known part drawn by its stand-in. Put in with the first part, so an app without any pays nothing. */
function hear(): void {
  if (hearing) return;
  hearing = true;
  const before = options.vnode;
  options.vnode = (vnode) => {
    const name = typeof vnode.type === 'function' ? named.get(vnode.type) : undefined;
    if (name) vnode.type = standIns.get(name) as unknown as ComponentType;
    before?.(vnode);
  };
}

/** The parts a module exports, as they are now: those of these names in `scope` are drawn by this code from here on. */
export function keepParts(scope: string, parts: Readonly<Record<string, unknown>>): void {
  hear();
  for (const [name, part] of Object.entries(parts)) {
    if (typeof part !== 'function' || !/^[A-Z]/.test(name)) continue;
    const known = `${scope}:${name}`;
    const was = newest.get(known);
    newest.set(known, part as Draw);
    named.set(part, known);
    // The same stand-in is the same part to Preact, which keeps its state; a new one begins anew.
    if (was && standIns.has(known) && asksFor(was) === asksFor(part as Draw)) continue;
    const standIn: Draw = (props) => newest.get(known)!(props);
    Object.defineProperty(standIn, 'name', { value: name });
    standIns.set(known, standIn);
  }
}

/**
 * Draws what is inside, and keeps the page where that throws: `failed` is told, and what was drawn is gone until the next
 * `version`, begun anew.
 */
export class LiveParts extends Component<{ version: number; failed: (error: Error) => void; children?: ComponentChildren }, { at: number | null; why: string }> {
  override state = { at: null as number | null, why: '' };
  override componentDidCatch(error: Error): void {
    this.setState({ at: this.props.version, why: error.message });
    this.props.failed(error);
  }
  render() {
    return this.state.at === this.props.version ? <p class="mg-part-failed">It failed: {this.state.why}</p> : this.props.children;
  }
}

/** A part as it stands in an app: a view of its, drawn by a component that is given the app. */
export interface PartView extends Omit<View, 'body'> {
  component: ComponentType<{ app: MoonGlass }>;
}

interface Standing {
  view: PartView;
  parts: Readonly<Record<string, unknown>>;
  version: number;
  heard: Set<() => void>;
  /** The version being tried, and who waits for how it goes. */
  trying: { failed: (error: Error) => void } | null;
}

const standing = new WeakMap<MoonGlass, Map<string, Standing>>();
const frames = () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));

/**
 * Puts a part into the app as a view, or its new code in place of the old, which keeps its place in the dock and what it
 * holds. Answers once it has been drawn, if it is shown: yes, or why it failed, the one before then standing again.
 */
export async function putPart(app: MoonGlass, view: PartView, parts: Readonly<Record<string, unknown>> = {}): Promise<{ ok: true } | { ok: false; why: string }> {
  const why = await failsAlone(app, view);
  if (why !== null) return { ok: false, why };
  const all = standing.get(app) ?? standing.set(app, new Map()).get(app)!;
  const was = all.get(view.id);
  const own = { View: view.component, ...parts };
  keepParts(view.id, own);
  if (!was) {
    const made: Standing = { view, parts: own, version: 1, heard: new Set(), trying: null };
    all.set(view.id, made);
    const { component: _component, ...rest } = view;
    app.views.add({ ...rest, body: { kind: 'custom', component: () => <Stood app={app} of={made} /> } } as View);
    return tried(made, null);
  }
  const before = { view: was.view, parts: was.parts };
  Object.assign(was, { view, parts: own, version: was.version + 1 });
  return tried(was, before);
}

/** Why a part fails drawn by itself out of sight, or null: its code is not known by its names yet, so it draws as it is. */
async function failsAlone(app: MoonGlass, view: PartView): Promise<string | null> {
  const room = document.createElement('div');
  room.inert = true;
  room.setAttribute('aria-hidden', 'true');
  Object.assign(room.style, { position: 'fixed', left: '-10000px', top: '0', width: '560px', height: '420px', visibility: 'hidden' });
  document.body.append(room);
  let why: string | null = null;
  const Drawn = view.component;
  try {
    preact.render(
      <LiveParts version={1} failed={(error) => (why ??= error.message)}>
        <Drawn app={app} />
      </LiveParts>,
      room,
    );
    await frames();
  } catch (error) {
    why ??= (error as Error).message;
  } finally {
    preact.render(null, room);
    room.remove();
  }
  return why;
}

/** Draws it, and puts back the one before where it throws. */
async function tried(one: Standing, before: Pick<Standing, 'view' | 'parts'> | null): Promise<{ ok: true } | { ok: false; why: string }> {
  let why: string | null = null;
  one.trying = {
    failed: (error) => {
      if (why !== null) return;
      why = error.message;
      if (!before) return;
      keepParts(one.view.id, before.parts);
      Object.assign(one, { ...before, version: one.version + 1 });
      queueMicrotask(() => one.heard.forEach((heard) => heard()));
    },
  };
  one.heard.forEach((heard) => heard());
  await frames();
  one.trying = null;
  return why === null ? { ok: true } : { ok: false, why };
}

function Stood({ app, of }: { app: MoonGlass; of: Standing }) {
  const [, again] = hooks.useState(0);
  hooks.useEffect(() => {
    const heard = () => again((n) => n + 1);
    of.heard.add(heard);
    return () => void of.heard.delete(heard);
  }, [of]);
  const Drawn = of.view.component;
  return (
    <LiveParts version={of.version} failed={(error) => of.trying?.failed(error)}>
      <Drawn app={app} />
    </LiveParts>
  );
}

/** Takes a part out of the app again, its tab with it. */
export function takeOutPart(app: MoonGlass, id: string): boolean {
  const all = standing.get(app);
  if (!all?.delete(id)) return false;
  app.views.remove(id);
  return true;
}

/** Where a module built apart (`panel.mjs build`) finds the app's own Preact and kit, so that there is one of each. */
export function shareParts(kit: Readonly<Record<string, unknown>>): void {
  (globalThis as { moonglassParts?: unknown }).moonglassParts = { preact, hooks, jsx, kit };
}

/**
 * Loads a module built by `panel.mjs build` and puts its part in. The module is code and runs as the app does: give only an
 * address the app serves itself, of a part its person or their agent made.
 */
export async function takePart(app: MoonGlass, address: string): Promise<{ ok: true } | { ok: false; why: string }> {
  const at = new URL(address, location.href);
  if (at.origin !== location.origin) return { ok: false, why: `A part is taken only from the app's own address, and ${at.origin} is not.` };
  at.searchParams.set('v', String(Date.now()));
  try {
    const { view, parts } = (await import(at.href)) as { view: PartView; parts: Record<string, unknown> };
    return await putPart(app, view, parts);
  } catch (error) {
    return { ok: false, why: `It could not be loaded: ${(error as Error).message}` };
  }
}
