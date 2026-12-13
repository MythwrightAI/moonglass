// The backdrop layer in Preact (decision 0010): `<Backdrop scene={bubbles({ density, speed, hue })} />` mounts the
// layer as it is first drawn and takes it down with the component. A scene drawn again with other options is taken in
// place (the bubbles there stay); another scene is built in its place. It draws nothing in the component's own place:
// the canvas is the page's, behind everything (`mountBackdrop`).

import { useEffect, useRef } from 'preact/hooks';
import type { BackdropAsk, BackdropHandle } from '../backdrop/layer.ts';
import { mountBackdrop } from '../backdrop/layer.ts';

export type BackdropProps = BackdropAsk & {
  /** Handed the layer once mounted (its stats, its canvas), and null as it is taken down. */
  handle?: (layer: BackdropHandle | null) => void;
};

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
  const shown = useRef(props.scene);
  useEffect(() => {
    const { handle, ...ask } = props;
    layer.current = mountBackdrop(ask);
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
    const next = props.scene;
    if (was === next || (was.name === next.name && sameOptions(was.options, next.options))) return;
    shown.current = next;
    layer.current?.scene(next);
  }, [props.scene]);
  return null;
}
