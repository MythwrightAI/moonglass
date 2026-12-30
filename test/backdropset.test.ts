import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MoonGlass } from '../src/core/app.ts';
import { figuresSaid, isChanged, knobsOf, knobValue, optionsLaid, panelPlaced, readBackdropSet, sceneSaid, withChange, withScene } from '../src/core/backdropset.ts';
import { commandsWithoutKeys, isListed, pressOf, UNLISTED } from '../src/core/commands.ts';
import { dock, group } from '../src/core/dock.ts';
import { clashesOf } from '../src/core/hotkeys.ts';
import { BackdropControl } from '../src/backdrop/control.ts';
import type { BackdropScene } from '../src/backdrop/scene.ts';

const scene = (name: string, options: object = {}): BackdropScene => ({ name, options, build: () => assert.fail('nothing is drawn here') });
const MAKERS = { bubbles: (o: never) => scene('bubbles', o), flowers: (o: never) => scene('flowers', o), snow: (o: never) => scene('snow', o), rain: (o: never) => scene('rain', o), space: (o: never) => scene('space', o) };

test('each scene offers what it has to turn, and an app’s own scene nothing', () => {
  assert.deepEqual(knobsOf('bubbles').map((one) => one.id), ['density', 'speed', 'hue']);
  for (const one of ['flowers', 'snow', 'rain']) assert.deepEqual(knobsOf(one).map((each) => each.id), ['density', 'speed', 'wind']);
  assert.deepEqual(knobsOf('space').map((each) => each.id), ['density', 'speed']);
  assert.deepEqual(knobsOf('aurora'), []);
});

test('a scene chosen is drawn over the app’s, with its places kept clear and not its density', () => {
  const keepClear = () => [];
  const set = withChange(withScene({}, 'rain', 'flowers'), 'rain', { wind: 0.05 });
  assert.equal(sceneSaid(set, 'flowers'), 'rain');
  assert.deepEqual(optionsLaid(set, 'rain', 'flowers', { keepClear, density: 0.4, palette: 'autumn' }), { keepClear, wind: 0.05 });
  assert.deepEqual(optionsLaid(withChange({}, 'flowers', { speed: 2 }), 'flowers', 'flowers', { density: 0.4 }), { density: 0.4, speed: 2 });
});

test('another scene picked in the app’s own setting is the later word, and stands', () => {
  const set = withScene({}, 'snow', 'bubbles');
  assert.equal(sceneSaid(set, 'flowers'), 'flowers');
  assert.equal(isChanged(set, 'flowers'), false);
});

test('the app’s own scene chosen again is no change', () => {
  assert.deepEqual(withScene(withScene({}, 'snow', 'bubbles'), 'bubbles', 'bubbles'), {});
  assert.equal(isChanged({}, 'bubbles'), false);
  assert.equal(isChanged(withChange({}, 'snow', { speed: 2 }), null), true);
});

test('a knob stands where the app put it, else at the scene’s own value', () => {
  assert.equal(knobValue({ wind: 0.1 }, 'rain', 'wind'), 0.1);
  assert.equal(knobValue({}, 'rain', 'wind'), 0.12);
  assert.equal(knobValue({}, 'flowers', 'palette'), 'cherry');
});

test('what was kept is read again, and what is not known in it is left out', () => {
  const set = withChange(withScene({}, 'flowers', 'bubbles'), 'flowers', { density: 2, palette: 'autumn' });
  assert.deepEqual(readBackdropSet(JSON.stringify(set)), set);
  assert.deepEqual(readBackdropSet('{"scene":{"name":"lava","over":"bubbles"},"tier":"best","scenes":{"snow":{"density":99,"hue":4},"flowers":{"palette":"toString"}}}'), { scenes: { snow: { density: 3 } } });
  // A tier kept from before 0.201.0, when the panel had one, is let go of: nobody is left on one they cannot change.
  assert.deepEqual(readBackdropSet('{"tier":"flat"}'), {});
  for (const kept of [null, '', 'no', '3', '[]']) assert.deepEqual(readBackdropSet(kept), {});
});

test('the panel is kept wholly in the window', () => {
  const size = { width: 320, height: 240 };
  assert.deepEqual(panelPlaced({ x: -50, y: 9000 }, size, 1000, 700), { x: 8, y: 452 });
  assert.deepEqual(panelPlaced({ x: 100, y: 100 }, size, 200, 200), { x: 8, y: 8 });
});

test('the figures say how it is drawn, and that it rests where it does', () => {
  const stats = { scene: 'flowers', rung: 'webgpu', tier: 'full', state: 'running', rate: 30, cpuMs: 1.2249, waited: 0, sceneStats: { things: 24 } };
  assert.equal(figuresSaid(stats), 'WebGPU, full · 30 fps · 1.22 ms · 24 petals');
  assert.equal(figuresSaid({ ...stats, state: 'off', tier: 'flat' }), 'WebGPU, flat: off');
  assert.equal(figuresSaid({ ...stats, state: 'away' }), 'WebGPU, full: resting');
  assert.equal(figuresSaid({ ...stats, rung: 'none' }), 'Nothing here can draw it');
  assert.equal(figuresSaid({ ...stats, rung: 'opening' }), 'Opening…');
});

test('what is changed is laid over the app’s scene only while the panel holds it', () => {
  const control = new BackdropControl();
  const own = scene('bubbles', { density: 1 });
  assert.equal(control.laid(own), own);
  const letGo = control.hold(MAKERS, withScene({}, 'snow', 'bubbles'));
  assert.equal(control.laid(own).name, 'snow');
  letGo();
  assert.equal(control.laid(own), own);
});

test('the one command no list says is the backdrop’s controls, by name', () => {
  assert.deepEqual(UNLISTED, ['backdrop.controls']);
  const app = new MoonGlass(dock(group('main', [])));
  app.commands.add({ id: 'backdrop.controls', name: 'The backdrop’s controls', run: () => {} });
  app.commands.add({ id: 'other', name: 'Another', run: () => {} });
  assert.deepEqual(app.commands.list().filter((one) => !isListed(one)).map((one) => one.id), ['backdrop.controls']);
  const without = commandsWithoutKeys(app.commands.list(), app.bindings()).map((one) => one.id);
  assert.ok(without.includes('other') && !without.includes('backdrop.controls'), 'an app may give it no key');
});

test('a person’s own keys take the place of an unlisted command’s with nothing said', () => {
  const bindings = [{ keys: 'alt+shift+b', command: 'backdrop.controls', context: 'anywhere', layer: 'builtin' as const }];
  assert.deepEqual(clashesOf(bindings, 'other', 'anywhere', 'alt+shift+b', () => 0), []);
});

test('Alt and a letter that types a sign is the letter, by where it is on the keyboard', () => {
  const held = { ctrlKey: false, metaKey: false, altKey: true, shiftKey: true };
  assert.equal(pressOf({ ...held, key: 'ı', code: 'KeyB' }), 'alt+shift+b');
  assert.equal(pressOf({ ...held, key: 'B', code: 'KeyN' }), 'alt+shift+b');
  assert.equal(pressOf({ ...held, shiftKey: false, altKey: false, key: 'é', code: 'KeyE' }), 'é');
});
