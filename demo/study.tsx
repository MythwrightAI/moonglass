// The demo's Study (from the palette, decisions 0207, 0209 and 0210): a course's outline whose branches grow open and shrink shut,
// a folder that is one lesson standing for it, a name too long for its room said whole in a tip; a lesson's code with room
// below its last line; and the agent over the box that asks it, with its pickers. What each tells the app is said beside it.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { OutlineNode, OutlineSource } from '../src/core/outline.ts';
import type { AgentModel, AgentPicker, AgentState } from '../src/preact/index.ts';
import { AgentLine, CodeView, Composer, Outline } from '../src/preact/index.ts';

const LESSONS: OutlineNode[] = [
  {
    id: 'shaders',
    name: 'Shaders',
    kind: 'folder',
    children: [
      { id: 'first', name: 'A first shader', kind: 'page' },
      { id: 'colour', name: 'Colour, mixed and blended over the whole of a screen at once', kind: 'page' },
      {
        id: 'light',
        name: 'Light',
        kind: 'folder',
        opens: 'light-lesson',
        children: [
          { id: 'light-1', name: 'Diffuse', kind: 'page' },
          { id: 'light-2', name: 'Specular', kind: 'page' },
        ],
      },
    ],
  },
  { id: 'memory', name: 'Memory', kind: 'folder', children: [{ id: 'levels', name: 'Its levels', kind: 'page' }] },
];

const MODELS: readonly Omit<AgentModel, 'chosen'>[] = [
  { id: 'large', name: 'Large 2', about: 'For the hardest questions', isDefault: true },
  { id: 'small', name: 'Small 2', about: 'Quick, for small things' },
];

export function addStudy(app: MoonGlass): void {
  const source: OutlineSource = { nodes: () => LESSONS };
  const opener: { open: ((which: AgentPicker) => void) | null } = { open: null };
  (window as unknown as { moonglassStudy: unknown }).moonglassStudy = { opener };
  app.commands.add({ id: 'view.open.study', name: 'Open view: Study', paletteOnly: true, run: () => app.openView('study') });
  app.commands.add({ id: 'demo.study-agent', name: 'Study: switch agent', paletteOnly: true, run: () => opener.open?.('agent') });
  function StudyView() {
    const [open, setOpen] = useState<string[]>(['shaders']);
    const [current, setCurrent] = useState<string | null>('light-lesson');
    const [code, setCode] = useState('void main() {\n  gl_FragColor = vec4(1.0);\n}');
    const [told, setTold] = useState('Nothing told yet');
    const [state, setState] = useState<AgentState>('listening');
    const [model, setModel] = useState('large');
    const [agent, setAgent] = useState('helper');
    return (
      <div class="demo-sidelines demo-study">
        <div class="demo-sidelines-panel demo-study-panel" data-side="study">
          <Outline
            source={source}
            label="Course"
            show={{ tools: false, pinned: false, recents: false }}
            fold="chevron"
            guides
            foldMotion
            expanded={open}
            onExpanded={setOpen}
            current={current}
            currentFill
            onOpen={(node) => setCurrent(node.opens ?? node.id)}
          />
        </div>
        <div class="demo-study-work">
          <CodeView text={code} lang="glsl" label="The lesson's shader" head={<span>shader.glsl</span>} editable roomBelow={3} find={false} onChange={(text) => (setCode(text), setTold(`Told ${JSON.stringify(text)}`))} />
          <p class="demo-sidelines-tokens demo-study-told" role="status">
            {told}
          </p>
          <div class="demo-study-ask">
            <AgentLine
              name={agent === 'helper' ? 'Helper' : 'Tutor'}
              title={agent === 'helper' ? 'Helper Agent' : 'Tutor Agent'}
              state={state}
              model={MODELS.find((one) => one.id === model)?.name}
              models={MODELS.map((one) => ({ ...one, chosen: one.id === model }))}
              agents={[
                { id: 'helper', name: 'Helper Agent', chosen: agent === 'helper' },
                { id: 'tutor', name: 'Tutor Agent', chosen: agent === 'tutor' },
              ]}
              switchKeys="Alt+Shift+Enter"
              disconnectKeys="Alt+Shift+Backspace"
              onOpener={(open) => (opener.open = open)}
              onModel={(id) => (setModel(id), setTold(`Model ${id}`))}
              onSwitch={(id) => (setAgent(id), setTold(`Agent ${id}`))}
              onDisconnect={() => (setState('inactive'), setTold('Disconnected'))}
            />
            <Composer label="Ask" placeholder="Ask about the lesson" look="flush" onSend={({ text }) => (setState('working'), setTold(`Asked ${text}`))} />
          </div>
        </div>
      </div>
    );
  }
  app.views.add({ id: 'study', title: 'Study', glyph: 'tree', home: 'main', body: { kind: 'custom', component: () => <StudyView /> } });
}
