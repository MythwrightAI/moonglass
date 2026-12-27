import { dock, group } from '../../src/core/dock.ts';
import { mountTemplate } from '../../src/templates/kit.tsx';

const handle = mountTemplate({
  id: 'notebook', name: 'Notebook', description: 'One panel that stays.', words: [],
  chrome: { bar: true }, defaults: { label: '' },
  panels: [{ id: 'notes', title: 'Notes', kind: 'list', home: 'main', stays: true }],
  dock: () => dock(group('main', ['notes'])),
  parts(app) {
    app.views.add({ id: 'notes', title: 'Notes', body: { kind: 'custom', component: () => <h1 tabIndex={0}>Notes</h1> } });
    return { menus: [] };
  },
}, document.getElementById('root')!);
Object.assign(window, { moonglassTemplate: handle });
