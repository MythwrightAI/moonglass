// The templates' page: every template as a card with the thumbnail drawn from its layout, and one opened whole with
// `?t=<id>` (options as JSON in `?options=`). Built into dist/templates/ beside the demo.

import { render } from 'preact';
import { thumbnailSvg } from '../core/templates.ts';
import { templates } from './index.ts';
import { mountTemplate } from './kit.tsx';

const query = new URLSearchParams(location.search);
const asked = query.get('t');
const root = document.getElementById('root')!;
const template = asked ? templates.get(asked) : undefined;

if (template) {
  let options: unknown;
  try {
    options = query.get('options') ? JSON.parse(query.get('options')!) : undefined;
  } catch {
    console.warn('?options= is not JSON; the defaults are used.');
  }
  const handle = mountTemplate(template, root, { options, keep: query.get('keep') !== '0' });
  (window as unknown as Record<string, unknown>).moonglassTemplate = handle;
  (window as unknown as Record<string, unknown>).moonglassDemo = { app: handle.app };
} else {
  document.documentElement.dataset.theme = 'moon';
  render(
    <main class="tpl-gallery">
      <h1>Editor templates</h1>
      <p>Playable editor layouts to start a prototype from: drag the panels, try the keys, then export one as a single HTML file with <code>node scripts/template.mjs &lt;id&gt; --out file.html</code>.</p>
      <ul>
        {templates.list().map((one) => (
          <li key={one.id}>
            <a href={`?t=${one.id}`} data-template-card={one.id}>
              {/* The picture as an image of its own, never markup in the page (AGENTS.md, Security). */}
              <span class="tpl-thumb">
                <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(thumbnailSvg(one))}`} alt="" width={240} height={150} />
              </span>
              <b>{one.name}</b>
              <small>{one.description}</small>
              <code>{one.id}</code>
            </a>
          </li>
        ))}
      </ul>
    </main>,
    root,
  );
}
