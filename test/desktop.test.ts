import { test } from 'node:test';
import assert from 'node:assert/strict';
import { askMessage, askWindow, chromeLayout, desktopOf, EDGES, isDesktop, pressAsk, told, WINDOW_COMMANDS, windowButtons } from '../src/core/desktop.ts';
import type { DesktopInfo } from '../src/core/desktop.ts';

const ipc = { postMessage: () => {} };
const said = (frame: string, more: Record<string, unknown> = {}) => ({ ipc, moonglassDesktop: { frame, platform: 'windows', id: 'argofab', version: '0.1.0', ...more } });

test('in a browser there is no desktop: nothing the window says, or no channel to it', () => {
  assert.equal(desktopOf({}), null);
  assert.equal(desktopOf(undefined), null);
  assert.equal(isDesktop({}), false);
  assert.equal(desktopOf({ moonglassDesktop: { frame: 'page' } }), null, 'a page that says it is the window, with no channel, is not');
  assert.equal(desktopOf({ ipc, moonglassDesktop: { frame: 'floating' } }), null, 'a frame the window does not say');
  assert.equal(isDesktop(globalThis), false, 'node is no window');
});

test('in the window the page reads what the window said, and fills what it left out', () => {
  const info = desktopOf(said('page', { safe: { left: 78, top: -3 }, state: { maximized: true } }));
  assert.deepEqual(info, {
    frame: 'page',
    platform: 'windows',
    id: 'argofab',
    version: '0.1.0',
    safe: { top: 0, left: 78, right: 0 },
    state: { maximized: true, fullscreen: false, focused: true },
  });
  assert.equal(desktopOf({ ipc, moonglassDesktop: { frame: 'system', platform: 'beos' } })?.platform, 'linux');
  assert.equal(isDesktop(said('system')), true);
});

test('an ask is the message the window reads', () => {
  assert.equal(askMessage('drag'), '{"window":"drag"}');
  assert.equal(askMessage({ resize: 'se' }), '{"window":{"resize":"se"}}');
  assert.equal(askMessage({ chrome: true }), '{"window":{"chrome":true}}');
});

test('the window tells the page how it is by an event, laid over what was known', () => {
  const info = desktopOf(said('system'))!;
  const now = told(info, { frame: 'page', maximized: true, safe: { left: 0, right: 0, top: 0 } });
  assert.equal(now.frame, 'page');
  assert.deepEqual(now.state, { maximized: true, fullscreen: false, focused: true });
  assert.equal(told(now, { focused: false }).state.maximized, true, 'what it does not say stays as it was');
  assert.equal(told(now, { frame: 'nonsense' }).frame, 'page');
});

test('a press in a drag region moves the window, a double press maximises, and nothing else asks anything', () => {
  const press = { button: 0, clicks: 1, inRegion: true, onControl: false };
  assert.equal(pressAsk('page', press), 'drag');
  assert.equal(pressAsk('overlay', press), 'drag');
  assert.equal(pressAsk('page', { ...press, clicks: 2 }), 'maximize');
  assert.equal(pressAsk('page', { ...press, clicks: 3 }), null);
  assert.equal(pressAsk('page', { ...press, button: 2 }), null, 'a right press is the page’s');
  assert.equal(pressAsk('page', { ...press, onControl: true }), null, 'a button in the bar is pressed, not dragged');
  assert.equal(pressAsk('page', { ...press, inRegion: false }), null);
  assert.equal(pressAsk('system', press), null, 'the system’s bar moves the window itself');
});

const info = (frame: DesktopInfo['frame'], state: Partial<DesktopInfo['state']> = {}, left = 0): DesktopInfo => ({
  frame,
  platform: 'windows',
  id: 'a',
  version: '',
  safe: { top: 0, left, right: 0 },
  state: { maximized: false, fullscreen: false, focused: true, ...state },
});

test('the chrome draws buttons and edges only where the page draws the whole top', () => {
  assert.deepEqual(chromeLayout(null), { buttons: false, edges: [], insetLeft: 0, insetRight: 0 }, 'a browser');
  assert.deepEqual(chromeLayout(info('system')), { buttons: false, edges: [], insetLeft: 0, insetRight: 0 });
  assert.deepEqual(chromeLayout(info('page')), { buttons: true, edges: EDGES, insetLeft: 0, insetRight: 0 });
  assert.deepEqual(chromeLayout(info('page'), false).buttons, false, 'an app that draws its own');
  // macOS: the system's buttons stay in their corner, and the bar leaves them room; the system resizes.
  assert.deepEqual(chromeLayout(info('overlay', {}, 78)), { buttons: false, edges: [], insetLeft: 78, insetRight: 0 });
});

test('a window that fills its screen has no edges to resize by, and full screen no buttons or room kept', () => {
  assert.deepEqual(chromeLayout(info('page', { maximized: true })).edges, []);
  assert.equal(chromeLayout(info('page', { maximized: true })).buttons, true);
  assert.deepEqual(chromeLayout(info('page', { fullscreen: true })), { buttons: false, edges: [], insetLeft: 0, insetRight: 0 });
  assert.equal(chromeLayout(info('overlay', { fullscreen: true }, 78)).insetLeft, 0);
});

test('the buttons are minimise, maximise or restore, and close, in that order', () => {
  assert.deepEqual(windowButtons({ maximized: false, fullscreen: false, focused: true }).map((one) => one.label), ['Minimise', 'Maximise', 'Close']);
  const restored = windowButtons({ maximized: true, fullscreen: false, focused: true });
  assert.deepEqual(restored.map((one) => [one.label, one.ask]), [['Minimise', 'minimize'], ['Restore', 'maximize'], ['Close', 'close']]);
});

test('the window’s three acts are commands too, asked of the window as its buttons ask, and nothing is asked in a browser', () => {
  assert.deepEqual(WINDOW_COMMANDS.map((one) => one.ask), windowButtons({ maximized: false, fullscreen: false, focused: true }).map((one) => one.ask));
  const sent: string[] = [];
  const ipc = { postMessage: (message: string) => sent.push(message) };
  for (const one of WINDOW_COMMANDS) askWindow(one.ask, { moonglassDesktop: { frame: 'page' }, ipc });
  assert.deepEqual(sent, ['minimize', 'maximize', 'close'].map((ask) => askMessage(ask as 'close')));
  askWindow('close', {});
  askWindow('close', { ipc });
  assert.equal(sent.length, 3, 'a page not in the window asks nothing');
});
