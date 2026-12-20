// __Title__: what it is for, in a sentence a person would say. Change this one: it is a small whole app, a store room's
// items in a table, one of them open beside it, and their levels in a chart.
//
//   info.ts     its panels and how they lie     panels.tsx  what each panel draws
//   work.ts     what it holds and may do        app.css     where its own parts stand
// This file puts them together: the panels, every command with its key, the menus, and what is kept.

import { savingText, textOf } from '__KIT__/src/core/files.ts';
import { keptStore } from '__KIT__/src/core/kept.ts';
import { localFiles } from '__KIT__/src/core/localfiles.ts';
import type { ComponentType } from 'preact';
import type { Template } from '__KIT__/src/templates/kit.tsx';
import { mountTemplate } from '__KIT__/src/templates/kit.tsx';
import { info } from './info.ts';
import { Items, Levels, OneItem, rowsOf } from './panels.tsx';
import { itemsRead, Work } from './work.ts';

const kept = keptStore(); // in the browser; in a sandboxed frame only while the page is open (`lasting` says which)
const work = new Work(kept);
const files = localFiles();

const app: Template = {
  ...info,
  parts(app, _options, { bind, say }) {
    const rows = rowsOf(work);
    const panel = (id: string, draw: ComponentType) => {
      const { title, home } = info.panels.find((one) => one.id === id)!;
      app.views.add({ id, title, home, body: { kind: 'custom', component: draw } });
    };
    panel('items', () => <Items app={app} work={work} rows={rows} />);
    panel('one', () => <OneItem work={work} />);
    panel('levels', () => <Levels work={work} />);

    // What goes wrong is said where it can be read again; what went well, for a moment at the foot.
    const refuse = (why: string) => void app.toasts.add(why, { kind: 'error' });
    const remove = (id: string | null) => {
      const one = work.items.find((each) => each.id === id);
      if (!one) return say('Choose an item first.');
      work.remove(one.id);
      app.toasts.add(`${one.name || 'The item'} was removed`, { action: { label: 'Undo', run: () => void work.undo() } });
    };
    const save = async () => {
      const saved = await files.save!(savingText(JSON.stringify(work.items, null, 2), { name: '__name__.json' }));
      if (saved) say(`Saved as ${saved.name}`);
    };
    const open = async () => {
      const entry = await files.pick!(['.json']);
      const read = entry && itemsRead(await textOf(await files.open(entry)));
      if (typeof read === 'string') refuse(read);
      else if (read) work.change(read, 'Open a file');
    };

    // Every command has a key; the palette (Ctrl+K) and `?` list them by themselves.
    app.commands.add({ id: 'item.add', name: 'New item', run: () => (work.add(), app.openView('one'), void requestAnimationFrame(() => document.querySelector<HTMLElement>('.__name__-one input')?.focus())) });
    app.commands.add({ id: 'item.remove', name: 'Remove the item', run: () => remove(work.chosen) });
    app.commands.add({ id: 'file.save', name: 'Save to a file', run: () => void save().catch((error: Error) => refuse(error.message)) });
    app.commands.add({ id: 'file.open', name: 'Open a file…', run: () => void open().catch((error: Error) => refuse(error.message)) });
    app.commands.add({ id: 'edit.undo', name: 'Undo', run: () => void (work.undo() || say('There is nothing to undo.')) });
    app.commands.add({ id: 'edit.redo', name: 'Redo', run: () => void (work.undo(false) || say('There is nothing to do again.')) });
    bind({ 'alt+n': 'item.add', 'mod+s': 'file.save', 'mod+o': 'file.open' });
    // Not while something is being typed: a box has its own undo and its own Delete.
    bind({ delete: 'item.remove', 'mod+z': 'edit.undo', 'mod+shift+z': 'edit.redo' }, 'not-typing');

    app.menus.add({ id: 'item', title: 'An item', items: (id) => [{ id: 'remove', label: 'Remove', danger: true, run: () => remove(id) }] });
    if (!kept.lasting) say('What you make here is gone when the page is closed: save it to a file.');
    return {
      dispose: work.dispose,
      menus: [
        { name: 'File', items: ['file.open', 'file.save'] },
        { name: 'Edit', items: ['edit.undo', 'edit.redo', '-', 'item.add', 'item.remove'] },
      ],
    };
  },
};

const { app: running } = mountTemplate(app, document.getElementById('root')!, { shared: kept });
(window as unknown as { app: typeof running }).app = running; // for the look: it asks which commands no key reaches
