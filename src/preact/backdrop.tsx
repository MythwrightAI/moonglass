// The backdrop layer in Preact (decision 0010): `<Backdrop scene={bubbles({ density, speed, hue })} />` mounts the
// layer as it is first drawn and takes it down with the component. A scene drawn again with other options is taken in
// place (the bubbles there stay); another scene is built in its place. It draws nothing in the component's own place:
// the canvas is the page's, behind everything (`mountBackdrop`).

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { BackdropAsk, BackdropHandle } from '../backdrop/layer.ts';
import { mountBackdrop } from '../backdrop/layer.ts';
import type { BackdropScene } from '../backdrop/scene.ts';
import type { Tokens } from '../core/tokens.ts';
import { backdropOptions } from '../core/tokens.ts';

export type BackdropProps = BackdropAsk & {
  /** Handed the layer once mounted (its stats, its canvas), and null as it is taken down. */
  handle?: (layer: BackdropHandle | null) => void;
  /**
   * The app's layout tokens (`app.tokens`, decision 0052): the backdrop tokens it applied (density, speed, pops) are
   * laid over the scene's own options, and taken in place as they change.
   */
  tokens?: Tokens;
};

/** The scene with the backdrop tokens applied laid over its options, where it can be made again with others. */
function tokened(scene: BackdropScene, tokens: Tokens | undefined): BackdropScene {
  if (!tokens || !scene.remake) return scene;
  const set = tokens.set();
  if (!Object.keys(set).some((id) => id.startsWith('backdrop-'))) return scene;
  return scene.remake(backdropOptions(scene.options as object, set, scene.name === 'bubbles'));
}

/**
 * Options the same as before (by their JSON) are no change: a new object each render keeps the scene as it is. A
 * function among them (`keepClear`) is read where the scene was first given it, so pass one that reads what changes.
 */
function sameOptions(a: unknown, b: unknown): boolean {
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return a === b;
  }
}

export function Backdrop(props: BackdropProps) {
  const layer = useRef<BackdropHandle | null>(null);
  const [heard, setHeard] = useState(0);
  useEffect(() => props.tokens?.listen((changed) => changed.some((id) => id.startsWith('backdrop-')) && setHeard((n) => n + 1)), [props.tokens]);
  const scene = useMemo(() => tokened(props.scene, props.tokens), [props.scene, props.tokens, heard]);
  const shown = useRef(scene);
  useEffect(() => {
    const { handle, tokens: _tokens, ...ask } = props;
    layer.current = mountBackdrop({ ...ask, scene: shown.current });
    handle?.(layer.current);
    return () => {
      layer.current?.dispose();
      layer.current = null;
      handle?.(null);
    };
    // Mounted once: what changes later is the scene, taken below.
  }, []);
  useEffect(() => {
    const was = shown.current;
    const next = scene;
    if (was === next || (was.name === next.name && sameOptions(was.options, next.options))) return;
    shown.current = next;
    layer.current?.scene(next);
  }, [scene]);
  return null;
}
