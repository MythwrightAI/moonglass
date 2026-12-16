// The bench for parts of one's own (moonglass-159, decision 0181): a panel made by `panel.mjs new` has nothing wrong with it
// as it comes, its types and its tests with it; each fault put into it is told by its name and where it is seen: words
// that stand out of it, words cut short, a press the keyboard cannot reach, a field with no name, an error logged, one
// thrown, a type that is wrong, a test that fails, code that does not build, a state that never comes to what it is named
// for, a press that leaves the keyboard nowhere. What a state presses and drags is done for real. The second example, drawn
// by its own code, has nothing wrong either. In a browser a change of its code is drawn
// with no page loaded again and what the panel holds kept, a change that throws is said and the next one drawn. A look
// takes about 3 seconds, and is held to 8, since others may be at work here.
//
//   node test/bench.mjs     (it serves itself; the address the suite gives is not used)

import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { launch, reporter } from '../src/check/browser.mjs';

const { said, end } = reporter();
const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, `test/out/bench-${process.pid}`);
const folder = join(OUT, 'shift-handover');
const panel = (...args) => new Promise((done) => execFile(process.execPath, [join(ROOT, 'scripts/panel.mjs'), ...args], { cwd: ROOT }, (error, out, err) => done({ code: error?.code ?? 0, out: out + err })));
const file = (name) => join(folder, name);
const first = {};
const change = (name, from, to) => {
  first[name] ??= readFileSync(file(name), 'utf8');
  const text = readFileSync(file(name), 'utf8');
  if (!text.includes(from)) throw new Error(`${name} has no ${from}: the check is to be brought up with the example.`);
  writeFileSync(file(name), text.replace(from, () => to));
};
const back = () => Object.entries(first).forEach(([name, text]) => writeFileSync(file(name), text));
const until = async (check, ms = 8000) => {
  for (const ending = Date.now() + ms; Date.now() < ending; await new Promise((done) => setTimeout(done, 50))) if (await check()) return true;
  return check();
};

let browser;
try {
  // A log begun in its folder before it is made is no panel, and stays.
  mkdirSync(folder, { recursive: true });
  writeFileSync(file('log.txt'), 'begun\n');
  const made = await panel('new', 'shift-handover', '--in', OUT);
  said(made.code === 0 && /panel\.tsx/.test(made.out) && readFileSync(file('log.txt'), 'utf8') === 'begun\n', 'a new panel is made, and says what each of its files is; what stood in its folder is kept');
  const twice = await panel('new', 'shift-handover', '--in', OUT);
  said(twice.code === 2 && /has a .*panel\.tsx.* already: nothing was written/.test(twice.out), 'one that is there is never written over');
  const cold = await panel('look', folder);
  said(cold.code === 0 && /^5 states \(full: .*; not known yet: /m.test(cold.out) && /nothing wrong/.test(cold.out), `as it comes nothing is wrong with it (${cold.out.trim().split('\n').at(-1)})`);
  said(/one finished, by its keys: .*Enter to button\.shift-handover-row "Labels smudge/.test(cold.out), 'its keys are pressed for real, and once one is finished the next line has the keyboard');
  const warm = await panel('look', folder);
  const seconds = Number(/in ([\d.]+) s/.exec(warm.out)?.[1]);
  said(warm.code === 0 && seconds < 8, `looked at again, its pictures are there in under 8 s (${seconds} s)`);

  // Each fault by itself.
  const faults = [
    ['what stands out of it', 'panel.tsx', '<header class="shift-handover-head">', '<header class="shift-handover-head"><div style={{ width: "1200px" }}>wide</div>', /stands out of the panel: div "wide".*\[full, 320 px/],
    ['words cut short', 'panel.css', '  overflow-wrap: anywhere;', '  overflow: hidden;\n  white-space: nowrap;', /is cut short, with nothing that says it whole: span\.shift-handover-name "The guard door/],
    ['a press the keyboard cannot reach', 'panel.tsx', '<header class="shift-handover-head">', '<header class="shift-handover-head"><span onClick={() => setPlace("all")}>Again</span>', /cannot be reached by the keyboard: span "Again"/],
    ['a field with no name', 'panel.tsx', '<header class="shift-handover-head">', '<header class="shift-handover-head"><input />', /has no name for one who cannot see it: input/],
    ['an error logged', 'panel.tsx', '  if (!things)', "  console.error('bad thing');\n  if (!things)", /logged as an error: bad thing/],
    ['an error thrown in one state', 'panel.tsx', '  if (!things) return', "  if (!things) throw new Error('nothing to read');\n  if (!things) return", /it threw: nothing to read.*\[not known yet, 320 px/],
    ['a slider the keyboard cannot reach', 'panel.tsx', '<header class="shift-handover-head">', '<header class="shift-handover-head"><svg><g role="slider" aria-label="Pace" {...{ tabIndex: 0 }}><circle r={5} /></g></svg>', /cannot be reached by the keyboard: g "Pace", a slider \(write tabindex/],
    ['a press that leaves the keyboard nowhere', 'panel.tsx', '?? list).focus();', '?? list).blur();', /after Enter on button.* the keyboard is nowhere.*\[one finished, by its keys/],
    ['a state like another', 'states.tsx', ", then: async ({ press }) => (await press('guard door'), await press('Done'))", '', /it looks the same as full .*\[refused, 320 px/],
    ['a state whose steps do nothing', 'states.tsx', "(await press('guard door'), await press('Done'))", 'undefined', /changed nothing that is seen .*\[refused, 320 px/],
    ['a step that cannot be done', 'states.tsx', "press('Done')", "press('Finish')", /nothing to press says "Finish"/],
    ['a wrong type', 'logic.ts', 'export interface Thing {', 'export const wrongly: number = "one";\nexport interface Thing {', /its types are wrong:\n.*logic\.ts\(\d+,\d+\)/],
    ['a test that fails', 'logic.ts', "'just now'", "'now'", /its tests: [\s\S]*how long it has been open/],
    ['a file with nothing in it', 'sample.ts', readFileSync(file('sample.ts'), 'utf8'), '', /it does not build:\nstates\.tsx:\d+: Import "/],
    ['code that does not build', 'panel.tsx', 'export interface', 'export interfac', /it does not build:\npanel\.tsx:\d+: /],
  ];
  for (const [what, name, from, to, wanted] of faults) {
    change(name, from, to);
    const looked = await panel('look', folder);
    said(looked.code === 1 && wanted.test(looked.out), `${what} is told (${(wanted.exec(looked.out)?.[0] ?? looked.out.slice(0, 300)).replace(/\s+/g, ' ').slice(0, 130)})`);
    back();
  }

  // A table of the kit's own has nothing wrong with it: its columns' handles stand over their edges.
  change('panel.tsx', '<ul class="shift-handover-list">', `<div style={{ height: '120px' }}><TableView label="Lines" rowKey={(row) => String(row.id)} onChoose={() => {}} source={{ fields: [{ id: 'name', name: 'Line', width: 120 }, { id: 'count', name: 'Open', kind: 'number', width: 70 }], count: () => 2, read: (from, to) => [{ id: 1, name: 'Line 1', count: 2 }, { id: 2, name: 'Line 2', count: 2 }].slice(from, to) }} /></div>\n      <ul class="shift-handover-list">`);
  change('panel.tsx', 'import { Badge, Segmented, ViewDrawer }', 'import { Badge, Segmented, TableView, ViewDrawer }');
  const tabled = await panel('look', folder);
  said(tabled.code === 0, `a table in it is told no fault of its own (${tabled.out.trim().split('\n').find((one) => one.startsWith('wrong')) ?? 'nothing wrong'})`);
  back();

  // A file caught half written, as a save is for a moment, is built again once it is whole: the look never has the half.
  const whole = readFileSync(file('panel.tsx'), 'utf8');
  const caught = [];
  for (const ms of [28, 33, 40, 55]) {
    writeFileSync(file('panel.tsx'), '');
    await new Promise((done) => setTimeout(done, ms));
    writeFileSync(file('panel.tsx'), whole);
    caught.push((await panel('look', folder)).code);
  }
  said(caught.every((code) => code === 0), `a look just after a save has the whole of it (${caught.join()})`);

  // The second example, drawn by its own code: its keys and its drag are real.
  await panel('new', 'day-plan', '--drawn', '--in', OUT);
  const plan = await panel('look', join(OUT, 'day-plan'));
  await panel('stop', join(OUT, 'day-plan'));
  said(plan.code === 0 && /^6 states/m.test(plan.out) && /dragged, by its keys: .* dragged to g "Point 4 of 6"/.test(plan.out), `one drawn by its own code has nothing wrong either (${plan.out.trim().split('\n').at(-1)})`);

  // In a browser, kept as its code is changed.
  const { port } = JSON.parse(readFileSync(file('.bench/bench.json'), 'utf8'));
  browser = await launch();
  const page = await browser.newPage({ viewport: { width: 1840, height: 1000 } });
  await page.goto(`http://127.0.0.1:${port}/?set=dark`);
  const frame = page.frameLocator('iframe[title="full, 900 px"]');
  // States that take the keyboard as they come, further down, do not carry the sheet off from under the first press.
  await page.waitForFunction(() => window.states && !document.documentElement.classList.contains('coming'));
  const stands = await page.evaluate(() => ({ at: scrollY, tall: document.documentElement.scrollHeight > innerHeight }));
  said(stands.at === 0 && stands.tall, `the sheet opens at its top, whatever its states do as they come (${stands.at} px down)`);
  await frame.getByText('Coolant leak under the mill').first().click();
  await frame.locator('.mg-viewdrawer').waitFor();
  await page.evaluate(() => (window.same = true));
  const title = () => frame.locator('.shift-handover-none, .shift-handover-row').first().innerText();
  change('panel.tsx', "'Stops work'", "'Halts the line'");
  const began = performance.now();
  const drawn = await until(async () => (await title()).includes('Halts the line'));
  const took = Math.round(performance.now() - began);
  said(drawn && took < 1000 && (await frame.locator('.mg-viewdrawer').count()) === 1 && (await page.evaluate(() => window.same)), `a change is drawn as it is saved (${took} ms), with no page loaded again and the one opened still open`);
  change('panel.tsx', '  if (!things) return', "  if (things) throw new Error('mended soon');\n  if (!things) return");
  const failed = await until(async () => (await frame.locator('.mg-part-failed').count()) === 1);
  back();
  const mended = await until(async () => (await frame.locator('.shift-handover-row').count()) === 4);
  said(failed && mended, 'a change that throws is said in its place, and the next is drawn');
  change('states.tsx', '  full: {', "  'one \"more\"': { draw: () => <Sample first={[]} /> },\n  full: {");
  const more = await until(async () => (await page.locator('iframe[title="one \\"more\\", 320 px"]').count()) === 1);
  back();
  const less = await until(async () => (await page.locator('iframe[title^="one \\"more"]').count()) === 0 && (await page.locator('iframe').count()) > 0);
  said(more && less, 'a state added is there at once, whatever its name, and gone again as it is taken out');
  change('panel.tsx', 'export interface', 'export interfac');
  const told = await until(async () => /panel\.tsx:\d+/.test(await page.locator('#wrong').innerText()));
  back();
  const gone = await until(async () => (await page.locator('#wrong').innerText()) === '');
  said(told && gone, 'code that does not build is said over the page, which stands as it was, until it does');
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser?.close();
  await panel('stop', folder).catch(() => {});
  rmSync(OUT, { recursive: true, force: true });
}
process.exit(end('bench'));
