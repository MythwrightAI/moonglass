// A document written in Markdown and kept (moonglass-165): the paint shop's notes, written beside how they read, kept a moment
// after each change as an app keeps its own, and saying so.

import { useEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { MarkdownEditor } from '../src/preact/index.ts';

const NOTES = `# The paint shop

What the night shift should know before the line starts.

## Before the first car

- [x] Check the booth's filters
- [ ] Warm the oven to **180 °C**
- [ ] Mix the primer, _two parts to one_

1. Wipe the panels
2. Prime them
3. Bake for \`20 min\`

> A car with a run in its paint goes back to sanding, never on.

See [the oven's curve](#curves) for the times.`;

function ShopNotes() {
  const [notes, setNotes] = useState(NOTES);
  const [said, setSaid] = useState('Saved');
  const keeping = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (keeping.current && clearTimeout(keeping.current)), []);
  return (
    <div class="demo-changes demo-shopnotes">
      <MarkdownEditor
        label="The paint shop's notes"
        value={notes}
        view="both"
        said={said}
        height={420}
        onChange={(next) => {
          setNotes(next);
          setSaid('Saving…');
          // Kept a moment after the last change, as an app sends its own to its server.
          if (keeping.current) clearTimeout(keeping.current);
          keeping.current = setTimeout(() => setSaid('Saved'), 300);
        }}
      />
    </div>
  );
}

export function addShopNotes(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.shop-notes', name: 'Open view: Shop notes', paletteOnly: true, run: () => app.openView('shop-notes') });
  app.views.add({ id: 'shop-notes', title: 'Shop notes', glyph: 'note', home: 'main', body: { kind: 'custom', component: ShopNotes } });
}
