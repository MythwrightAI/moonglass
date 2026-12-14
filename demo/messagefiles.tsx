// The demo's Message files (from the palette): a message's files as Mythwright's channels draw them (gap 203). A picture
// drawn as itself, opened in the viewer's plain look near the top with Add to project… in its line; a note as a quiet
// chip with its paper clip, name and size, Add to project… beside it until it is a project's file.

import { useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { Viewable } from '../src/preact/index.ts';
import { Attachments } from '../src/preact/index.ts';

/** A drawing of the line's paint booth, 240 by 160, made here. */
function booth(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 240;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d8dee6';
  ctx.fillRect(0, 0, 240, 160);
  ctx.fillStyle = '#5b7083';
  ctx.fillRect(20, 60, 200, 70);
  ctx.fillStyle = '#e2b04a';
  ctx.fillRect(40, 80, 60, 30);
  ctx.fillStyle = '#2f3b46';
  ctx.fillRect(130, 40, 70, 90);
  return canvas.toDataURL('image/png');
}

function MessageFiles({ app }: { app: MoonGlass }) {
  const files = useMemo<Viewable[]>(
    () => [
      { name: 'paint-booth.png', type: 'image/png', size: 48210, url: booth() },
      { name: 'booth-notes.txt', type: 'text/plain', size: 310, file: new Blob(['Humidity at 61%.\n'], { type: 'text/plain' }) },
    ],
    [],
  );
  const [placed, setPlaced] = useState<Record<number, string>>({});
  return (
    <div class="demo-smallparts">
      <section class="demo-smallparts-part demo-message-files" data-part="message-files" aria-label="A message's files">
        <p class="demo-quiet-message">The booth after the base coat, and the readings.</p>
        <Attachments
          items={files}
          label="Attached to Rowan's message"
          look="message"
          note={(i) => placed[i]}
          onOpen={(i) => (placed[i] && i > 0 ? (app.toasts.add(`${placed[i]} opened beside the channel`), true) : false)}
          acts={(i) =>
            placed[i]
              ? null
              : [{ label: 'Add to project…', tip: "Write it among a project's files", run: () => (setPlaced({ ...placed, [i]: `body-line/files/${files[i]!.name}` }), app.toasts.add(`${files[i]!.name} added to body-line`)) }]
          }
        />
      </section>
    </div>
  );
}

export function addMessageFiles(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.message-files', name: 'Open view: Message files', paletteOnly: true, run: () => app.openView('message-files') });
  app.views.add({ id: 'message-files', title: 'Message files', glyph: 'folder', home: 'main', body: { kind: 'custom', component: () => <MessageFiles app={app} /> } });
}
