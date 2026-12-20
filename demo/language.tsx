import type { MoonGlass } from '../src/core/app.ts';
import { CodeView, Prose, type CodeLanguage, type CodeTokenKind } from '../src/preact/index.ts';

const example = 'dawn:\n  light r1 amber\n  linger r1\n  jump dawn\n';
const words = new Map([
  ['light', 'Set a lamp to the named colour.'],
  ['linger', 'Hold the lamp for one beat.'],
  ['jump', 'Continue at the named label.'],
  ['amber', 'A warm orange light.'],
]);

function word(text: string, at: number) {
  return /\w*$/.exec(text.slice(0, at))![0] + /^\w*/.exec(text.slice(at))![0];
}

const lamp: CodeLanguage = {
  names: ['lamp', 'lights'],
  tokens(line) {
    return line.split(/(\w+:?)/).filter(Boolean).map(text => {
      const kind: CodeTokenKind = text.endsWith(':') ? 'label' : text === 'jump' ? 'jump' :
        /^r\d+$/.test(text) ? 'register' : /^(light|linger)$/.test(text) ? 'instruction' :
        /^\w/.test(text) ? 'name' : 'plain';
      return { text, kind };
    });
  },
  offers(text, at) {
    const prefix = /\w*$/.exec(text.slice(0, at))![0];
    return [...words].filter(([name]) => name.startsWith(prefix)).map(([name, detail]) => ({ name, detail, insert: name }));
  },
  says(text, at) {
    const title = word(text, at);
    const detail = words.get(title) ?? (/^r\d+$/.test(title) ? 'A lamp register.' :
      title && text.includes(title + ':') ? 'A label where a sequence begins.' : undefined);
    return detail && title ? { title, detail } : null;
  },
  goes(text, at) {
    const name = word(text, at);
    if (name) return text.search(new RegExp('^' + name + ':', 'm'));
  },
};

function Lamps() {
  return <div class="demo-changes">
    <h2 class="demo-run-head">Lamp sequences</h2>
    <p>Type li or press Ctrl+Space for instructions. Rest on a word or press F1 to read about it.</p>
    <CodeView text={example} label="Lamp program" editable language={lamp} />
    <p>Ctrl+click dawn after jump or press F12 there to find its label. Return with Alt+Left.</p>
    <Prose source={'```lights\n' + example + '```'} languages={[lamp]} />
  </div>;
}

export function addLamps(app: MoonGlass) {
  app.commands.add({ id: 'view.open.lamps', name: 'Open view: Lamps', paletteOnly: true, run: () => app.openView('lamps') });
  app.views.add({ id: 'lamps', title: 'Lamps', glyph: 'list', home: 'main', body: { kind: 'custom', component: Lamps } });
}
