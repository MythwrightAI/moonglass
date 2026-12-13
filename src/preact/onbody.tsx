// Something drawn on the page's body wherever it is asked for from (decision 0038): a viewer opened from a panel must
// cover the page, and a panel's box may hold what is fixed inside it. Rendered into a box of its own at the end of the
// body as its owner draws, and taken away with it.
//
//   <OnBody><Viewer … /></OnBody>

import type { ComponentChildren } from 'preact';
import { render } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';

export function OnBody({ children }: { children: ComponentChildren }) {
  const host = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const box = document.createElement('div');
    box.className = 'mg-on-body';
    document.body.append(box);
    host.current = box;
    return () => {
      render(null, box);
      box.remove();
      host.current = null;
    };
  }, []);
  useLayoutEffect(() => {
    if (host.current) render(<>{children}</>, host.current);
  });
  return null;
}
