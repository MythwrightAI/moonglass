// The demo's Changes (Alt+Shift+D), what a change changed and a text of code (decision 0087): the frame cell's
// settings before and after, in one column or side by side, the words that changed marked and kept runs folded, n and
// p from change to change; and the cell's script, coloured by language, read only or edited in place with its undo, a
// search and Tab indenting the lines chosen.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { CodeView, DiffView, Segmented } from '../src/preact/index.ts';

const STATIONS = ['frame', 'drivetrain', 'body', 'paint', 'wheels', 'doors', 'glass', 'trim', 'quality'];

/** A settings file of the line, long enough to fold, the same each time. */
function settings(changed: boolean): string {
  const out: string[] = ['# The body line, as the factory keeps it', '', '[line]', 'name = "Body line"', `speed = ${changed ? '3.2' : '3.0'}`, 'shift = "06:00"', ''];
  STATIONS.forEach((name, k) => {
    out.push(`[station.${name}]`, `crew = ${changed && name === 'paint' ? 4 : 3 + (k % 2)}`, `cycle = ${38 + k * 3}`, `lamp = ${changed && name === 'paint' ? 'true' : 'false'}`);
    if (changed && name === 'wheels') out.push('torque = 120');
    if (!changed && name === 'trim') out.push('note = "old clips"');
    out.push('');
  });
  return out.join('\n');
}

const BEFORE = settings(false);
const AFTER = settings(true);

const SCRIPT = Array.from({ length: 600 }, (_, k) =>
  k % 12 === 0
    ? `// Station ${k / 12 + 1}: what a car is checked for here.`
    : k % 12 === 1
      ? `export function check${k}(car: Car): Answer {`
      : k % 12 === 11
        ? '}'
        : `  if (car.torque < ${100 + (k % 30)}) return { ok: false, why: "torque under ${100 + (k % 30)} N·m" };`,
).join('\n');

function Changes() {
  const [editable, setEditable] = useState<'read' | 'edit'>('read');
  const [script, setScript] = useState(SCRIPT);
  return (
    <div class="demo-changes">
      <h2 class="demo-run-head">What the change changed</h2>
      <DiffView older={BEFORE} newer={AFTER} label="What the change changed" names={['The example', 'Yours']} tall="300px" />
      <h2 class="demo-run-head">The cell's checks</h2>
      <CodeView text={script} lang="ts" label="The cell's checks" indent={2} editable={editable === 'edit'} onChange={setScript} tall="260px" head={<Segmented label="Read or edit" options={['read', 'edit'] as const} value={editable} onChange={setEditable} names={{ read: 'Read', edit: 'Edit' }} />} />
    </div>
  );
}

/** Registers the Changes. */
export function addChanges(app: MoonGlass): void {
  app.views.add({ id: 'changes', title: 'Changes', glyph: 'list', home: 'main', body: { kind: 'custom', component: () => <Changes /> } });
}
