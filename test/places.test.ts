import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MoonGlass } from '../src/core/app.ts';
import { dock, group, groupOf, split, swap, views } from '../src/core/dock.ts';
import { canStep, fillPath, leavingAsks, matchPath, openedFrom, opensApart, parked, readAddress, routeOf, setsTo, stepped, thingOf, trailOf, walked, walkOf, writeAddress } from '../src/core/address.ts';
import type { Door } from '../src/core/places.ts';

test('an address is read into its path, query and how it is shown, and written back the same', () => {
  assert.deepEqual(readAddress('/dealers/north//orders/SO-1/?from=/board&q=a+b#history'), { path: '/dealers/north/orders/SO-1', query: { from: '/board', q: 'a b' }, at: 'history' });
  assert.deepEqual(readAddress(''), { path: '/', query: {} });
  assert.equal(writeAddress({ path: '/orders/SO 1', query: { from: '/dealers/north' }, at: 'notes' }), '/orders/SO 1?from=/dealers/north#notes');
  assert.equal(writeAddress(readAddress('/a?x=1&y#b')), '/a?x=1&y#b');
  assert.equal(thingOf('/a?x=1#b'), '/a?x=1');
});

test('a pattern gives its values, refuses another path, and is filled again, its values written safely', () => {
  assert.deepEqual(matchPath('/dealers/:dealer', '/dealers/north%20motors'), { dealer: 'north motors' });
  assert.equal(matchPath('/dealers/:dealer', '/dealers'), null);
  assert.equal(matchPath('/dealers/:dealer', '/dealers/a/b'), null);
  assert.deepEqual(matchPath('/files/*path', '/files/a/b c'), { path: 'a/b c' });
  assert.equal(fillPath('/dealers/:dealer/orders/:order', { dealer: 'north motors', order: 'SO-1' }), '/dealers/north%20motors/orders/SO-1');
  assert.equal(fillPath('/dealers/:dealer', {}), null);
  assert.equal(fillPath('/files/*path', { path: 'a/b c' }), '/files/a/b%20c');
});

test('an address is read against the most particular route first: words before values, a rest last', () => {
  const routes = [{ path: '/dealers/:dealer' }, { path: '/dealers/new' }, { path: '/*rest' }, { path: '/dealers' }];
  assert.equal(routeOf(routes, '/dealers/new')?.route.path, '/dealers/new');
  assert.equal(routeOf(routes, '/dealers/north')?.route.path, '/dealers/:dealer');
  assert.equal(routeOf(routes, '/dealers')?.route.path, '/dealers');
  assert.deepEqual(routeOf(routes, '/anything/else')?.params, { rest: 'anything/else' });
  assert.equal(routeOf([{ path: '/a' }], '/b'), null);
});

test('a walk goes on dropping what was ahead, steps back and on, and changes how a thing is shown in place', () => {
  let walk = walkOf('/a');
  walk = walked(walk, '/b');
  walk = walked(walk, '/c');
  assert.deepEqual(walk, { steps: ['/a', '/b', '/c'], at: 2 });
  walk = stepped(stepped(walk, -1), -1);
  assert.equal(walk.at, 0);
  assert.equal(canStep(walk, -1), false);
  assert.deepEqual(stepped(walk, -1), walk, 'nothing further back');
  walk = walked(walk, '/d');
  assert.deepEqual(walk, { steps: ['/a', '/d'], at: 1 }, 'what was ahead is dropped');
  assert.deepEqual(walked(walk, '/d#notes'), { steps: ['/a', '/d#notes'], at: 1 }, 'the same thing shown another way is no step');
  assert.equal(walked(walk, '/d'), walk);
  const long = Array.from({ length: 60 }, (_, at) => `/${at}`).reduce((walk, address) => walked(walk, address), walkOf('/start'));
  assert.equal(long.steps.length, 50);
  assert.equal(long.steps[49], '/59');
});

test('the things left are kept, the latest first, twenty at most, the rest let go of', () => {
  assert.deepEqual(parked(['/b', '/c'], '/a', '/c'), { behind: ['/a', '/b'], gone: [] });
  const many = Array.from({ length: 20 }, (_, at) => `/${at}`);
  assert.deepEqual(parked(many, '/new', '/x').gone, ['/19']);
});

test('Ctrl, Command or the middle button opens apart; a plain press goes in place', () => {
  assert.equal(opensApart({ button: 0, ctrlKey: false, metaKey: false }), false);
  assert.equal(opensApart({ button: 0, ctrlKey: true, metaKey: false }), true);
  assert.equal(opensApart({ button: 0, ctrlKey: false, metaKey: true }), true);
  assert.equal(opensApart({ button: 1, ctrlKey: false, metaKey: false }), true);
  assert.equal(opensApart({ button: 2, ctrlKey: true, metaKey: false }), false);
});

test('a trail goes up through the places above, or back through where a place was opened from, and never round', () => {
  const up = (at: string) => {
    const path = readAddress(at).path;
    return path === '/' ? null : path.split('/').slice(0, -1).join('/') || '/';
  };
  const title = (at: string) => readAddress(at).path.split('/').pop() || 'Home';
  assert.deepEqual(trailOf('/a/b', up, title).map((one) => one.title), ['Home', 'a', 'b']);
  assert.deepEqual(trailOf(openedFrom('/runs/7', '/tables/builds#all'), () => null, title).map((one) => one.address), ['/tables/builds', '/runs/7?from=/tables/builds']);
  assert.equal(trailOf('/loop', () => '/loop', title).length, 1);
});

test('coming to another workspace keeps the set showing as the one left, and shows the other or its start', () => {
  const start = (one: string) => `start of ${one}`;
  assert.deepEqual(setsTo({}, 'mine', null, 'a', start), { sets: { a: 'mine' }, show: null });
  assert.deepEqual(setsTo({ a: 'mine' }, 'mine', 'a', 'b', start), { sets: { a: 'mine', b: 'start of b' }, show: 'start of b' });
  assert.deepEqual(setsTo({ a: 'old', b: 'kept' }, 'now', 'a', 'b', start), { sets: { a: 'now', b: 'kept' }, show: 'kept' });
});

test('leaving asks only where unsaved changes would be let go of: going on or closing, never Back or another tab', () => {
  assert.equal(leavingAsks('go', true), true);
  assert.equal(leavingAsks('close', true), true);
  assert.equal(leavingAsks('step', true), false);
  assert.equal(leavingAsks('switch', true), false);
  assert.equal(leavingAsks('go', false), false);
});

test('swap puts a tab in the place of another, taking it from where else it was', () => {
  const was = dock(split('s', 'row', { ratio: 0.5 }, group('side', ['x']), group('main', ['a', 'b', 'c'], 'b')));
  const one = swap(was, 'b', 'n');
  assert.deepEqual(groupOf(one.root, 'n'), { kind: 'group', id: 'main', tabs: ['a', 'n', 'c'], active: 'n' });
  const two = swap(was, 'b', 'x');
  assert.deepEqual(views(two.root), ['a', 'x', 'c'], 'the side group, left with nothing, gives its room');
});

/** An app with a list, a made page for each of its things, and a stand-in for the browser's history. */
function made(mode: 'tabs' | 'in-place' = 'tabs') {
  const app = new MoonGlass(dock(split('s', 'row', { firstPx: 200 }, group('side', ['tree']), group('main', ['list', 'other']))));
  for (const id of ['tree', 'list', 'other']) app.views.add({ id, title: id[0]!.toUpperCase() + id.slice(1), body: { kind: 'custom', component: null } });
  app.places.mode = mode;
  app.places.routes.add({ id: 'list', path: '/list', title: () => 'List', view: 'list' });
  app.places.routes.add({ id: 'thing', path: '/list/:thing', title: (place) => `Thing ${place.params.thing}`, make: () => ({ kind: 'custom', component: null }), up: () => '/list' });
  const said: string[] = [];
  const door: Door = { push: (address, depth) => said.push(`push ${address} ${depth}`), replace: (address, depth) => said.push(`replace ${address} ${depth}`), back: () => said.push('back'), forward: () => said.push('forward'), apart: (address) => said.push(`apart ${address}`) };
  return { app, said, door, main: () => groupOf(app.dock.root, app.places.showing()!)! };
}

test('every view has an address, a made place a view of its own, and nothing is at an address no route reads', () => {
  const { app } = made();
  assert.equal(app.places.addressOf('list'), '/list');
  assert.equal(app.places.addressOf('tree'), '/tree');
  assert.equal(app.places.tabFor('/tree'), 'tree');
  assert.equal(app.places.tabFor('/list/7'), '/list/7');
  assert.equal(app.places.go('/list/7', 'tab'), true);
  assert.equal(app.views.get('/list/7')?.title, 'Thing 7');
  assert.equal(app.commands.has('view.open./list/7'), false, 'a made view is reached by its address');
  assert.match(String(app.places.go('/nothing/here')), /^Nothing is at \/nothing\/here: /);
  assert.deepEqual(app.places.trail('/list/7').map((one) => one.title), ['List', 'Thing 7']);
});

test('going here shows a place in the tab showing, Back and Forward walk it, and Alt and Up goes up the trail', () => {
  const { app, main } = made();
  app.places.go('/list', 'tab');
  app.places.go('/list/1', 'here');
  app.places.go('/list/2', 'here');
  assert.deepEqual(main().tabs, ['/list/2', 'other']);
  assert.equal(app.run('place.back'), true);
  assert.deepEqual(main().tabs, ['/list/1', 'other']);
  app.run('place.back');
  assert.deepEqual(main().tabs, ['list', 'other']);
  assert.equal(app.run('place.back'), false, 'nothing further back');
  app.run('place.forward');
  assert.equal(app.places.current(), '/list/1');
  assert.equal(app.views.has('/list/2'), false, 'a made view is let go of once no tab shows it, and made again as it comes back');
  assert.equal(app.run('place.up'), true);
  assert.equal(app.places.current(), '/list');
  assert.deepEqual(app.places.walkOf('list').steps, ['/list', '/list/1', '/list'], 'going up is a step on');
});

test('the browser is told each step, and its own Back and Forward are heard as steps of the walk', () => {
  const { app, said, door } = made();
  app.places.useDoor(door);
  app.places.go('/list/1', 'here');
  app.places.go('/list/2', 'here');
  assert.deepEqual(said, ['replace /list 0', 'push /list/1 1', 'push /list/2 2']);
  said.length = 0;
  assert.equal(app.places.step(-1), true);
  assert.deepEqual(said, ['back'], 'the browser takes the step');
  app.places.arrived('/list/1', 1);
  assert.equal(app.places.current(), '/list/1');
  app.places.arrived('/list/2', 2);
  assert.equal(app.places.current(), '/list/2');
  app.places.arrived('/list/9', null);
  assert.equal(app.places.current(), '/list/9', 'an address typed is shown in place');
  app.places.go('/other', 'tab');
  assert.equal(said.at(-1), 'push /other 3');
});

test('a tab begun again has no step behind it, and nothing is kept of where it was', () => {
  const { app, said, door } = made('in-place');
  app.places.routes.add({ id: 'list.in', path: '/in/:room', title: () => 'In', view: 'list' });
  app.places.useDoor(door);
  app.places.go('/in/orders', 'here');
  app.places.keep('/in/orders', 'draft', 'Not sent');
  app.places.go('/in/pages', 'here');
  app.places.restart('list', '/list');
  assert.equal(app.places.addressOf('list'), '/list');
  assert.equal(said.at(-1), 'replace /list 2');
  assert.equal(app.places.step(-1), false);
  assert.equal(app.places.recall('/in/orders', 'draft'), undefined);
});

test('what a place keeps is there as it comes back, its selection too, and is let go of with its tab', () => {
  const { app } = made();
  app.places.go('/list/1', 'tab');
  app.places.keep('/list/1', 'open', true);
  app.selection.select('part:wheel');
  app.places.go('/list/2', 'here');
  app.selection.select('part:door');
  app.places.step(-1);
  assert.equal(app.places.recall('/list/1', 'open'), true);
  assert.equal(app.selection.current, 'part:wheel');
  app.places.step(1);
  assert.equal(app.selection.current, 'part:door');
  app.places.close('/list/2');
  assert.equal(app.places.recall('/list/1', 'open'), undefined, 'closed with its tab');
  assert.equal(app.views.has('/list/2'), false);
});

test('unsaved changes ask before going on or closing; Stay stays, Discard lets them go, Save saves or says why not', async () => {
  const { app } = made();
  app.places.go('/list/1', 'tab');
  let saves = 0;
  let refuse = true;
  app.places.setUnsaved('/list/1', true, () => (refuse ? 'The server is away: try again.' : (saves++, true)));
  assert.equal(app.places.go('/list/2', 'here'), false);
  assert.equal(app.places.asking?.title, 'Thing 1');
  await app.places.answer('stay');
  assert.equal(app.places.current(), '/list/1');
  app.places.go('/list/2', 'here');
  await app.places.answer('save');
  assert.equal(app.places.asking?.refused, 'The server is away: try again.');
  refuse = false;
  await app.places.answer('save');
  assert.equal(saves, 1);
  assert.equal(app.places.current(), '/list/2');
  assert.equal(app.places.unsaved('/list/1'), false);
  app.places.setUnsaved('/list/2', true);
  assert.equal(app.places.step(-1), true, 'Back asks nothing');
  assert.equal(app.places.anyUnsaved(), true, 'the draft is kept where it was');
  app.places.step(1);
  assert.equal(app.closeTab('/list/2'), false);
  assert.equal(app.places.asking?.canSave, false, 'nothing drawn to save it with');
  await app.places.answer('discard');
  assert.equal(views(app.dock.root).includes('/list/2'), false);
  assert.equal(app.places.anyUnsaved(), false);
});

test('each workspace has its own set of tabs, kept as it was while another shows, its walks with it', () => {
  const { app } = made();
  app.places.workspaces.add({ id: 'line', name: 'Line' });
  app.places.workspaces.add({ id: 'paint', name: 'Paint', start: () => dock(group('main', ['other'])) });
  assert.equal(app.places.workspace, 'line');
  app.places.go('/list/1', 'tab');
  app.places.go('/list/2', 'here');
  app.places.switchTo('paint');
  assert.deepEqual(views(app.dock.root), ['other']);
  assert.equal(app.views.has('/list/2'), true, 'a made view stays while a set keeps it');
  app.run('workspace.next');
  assert.equal(app.places.workspace, 'line');
  assert.equal(app.places.current(), '/list/2');
  app.places.step(-1);
  assert.equal(app.places.current(), '/list/1');
  const saved = JSON.parse(JSON.stringify(app.places.saved()));
  assert.deepEqual(Object.keys(saved.sets).sort(), ['line', 'paint']);
  assert.equal(app.commands.get('workspace.paint')?.paletteOnly, true);
});

test('in place, a place opened from outside is shown where places go, and opened apart asks the browser', () => {
  const { app, said, door } = made('in-place');
  app.places.useDoor(door);
  app.places.go('/list/3');
  assert.deepEqual(groupOf(app.dock.root, '/list/3')?.tabs, ['/list/3', 'other']);
  app.places.go('/list/4', 'apart');
  assert.equal(said.at(-1), 'apart /list/4');
});
