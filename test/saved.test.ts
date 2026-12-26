// What a person saved with 0.202.0, the oldest version an app is brought over from (moonglass-250): the layout of a template, their own
// keys, the backdrop as they set it, the extensions they turned on, dark or light, shapes on a slate and a table's views.
// `updates/kept/saved.json` was written by 0.202.0's own code, with what it read of each itself, and is never written again. Where one
// is read otherwise now, people lose what they kept: either it is mended, or a note of the kind `saved` says what becomes of it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readBackdropSet } from '../src/core/backdropset.ts';
import { storageStore } from '../src/core/extensions.ts';
import { ownFromJson } from '../src/core/hotkeys.ts';
import { appearanceOf } from '../src/core/looks.ts';
import { readShapes } from '../src/core/sketch.ts';
import { readLayout } from '../src/core/templates.ts';
import type { TemplateLayout } from '../src/core/templates.ts';
import type { View } from '../src/core/views.ts';
import { viewedSource } from '../src/core/views.ts';
import type { Field, Row } from '../src/core/windowed.ts';

interface Saved {
  layout: TemplateLayout;
  panels: string[];
  keys: string;
  backdrop: string;
  extensions: string;
  appearances: string[];
  shapes: unknown[];
  table: { fields: Field[]; rows: Row[] };
  views: View[];
}
const { saved, reads } = JSON.parse(readFileSync(join(import.meta.dirname, '../updates/kept/saved.json'), 'utf8')) as { saved: Saved; reads: Record<string, unknown> };
const plain = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

test("a layout, one's own keys, the backdrop, the extensions, dark or light and a sketch of 0.202.0 are read as it read them", () => {
  const keys = ownFromJson(saved.keys, [], [], false);
  const now = {
    layout: readLayout(saved.layout, saved.layout.template, saved.panels),
    keys: [keys.own, keys.problems],
    backdrop: readBackdropSet(saved.backdrop),
    extensions: storageStore({ getItem: () => saved.extensions, setItem: () => {} }, 'kept').read(),
    appearances: saved.appearances.map((one) => appearanceOf(one)),
    shapes: readShapes(saved.shapes),
  };
  for (const [what, value] of Object.entries(now)) assert.deepEqual(plain(value), reads[what], `${what}: kept with 0.202.0 and read otherwise now`);
});

test("a table's views of 0.202.0 show the rows they showed, in their order, bands and colours", () => {
  const { fields, rows } = saved.table;
  const source = { fields, count: () => rows.length, read: (from: number, to: number) => rows.slice(from, to) };
  const now = saved.views.map((one) => {
    const shown = viewedSource(source, one);
    return { id: one.id, columns: shown.fields.map((field) => field.id), shows: Array.from({ length: shown.count() }, (_, at) => [shown.bandAt(at) ?? shown.read(at, at + 1)[0]!.order, shown.colourAt(at)]) };
  });
  assert.ok(now.length >= 15, 'every way of comparing, a filter in a filter, sorts, bands, columns and colours');
  for (const [at, one] of (reads.views as typeof now).entries()) assert.deepEqual(now[at], one, `the view "${one.id}"`);
});
