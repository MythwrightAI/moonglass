// The vehicle factory demo: moon glass's registries filled by a package (this file), its dock drawn by the Preact
// binding, and the line shown twice, in 2D on the graphics ladder and in 3D on the three.js module, both drawn by the
// one frame scheduler, both following the one selection with the tree, the inspector and the tables.

import { TableViews } from './pageviews.tsx';
import { render } from 'preact';
import { useLayoutEffect, useState } from 'preact/hooks';
import { MoonGlass } from '../src/core/app.ts';
import type { Binding } from '../src/core/commands.ts';
import type { Dock, Group } from '../src/core/dock.ts';
import { dock, group, groups, openBeside, reopen, split } from '../src/core/dock.ts';
import { panel } from '../src/core/immediate.ts';
import { idOf, kindOf } from '../src/core/selection.ts';
import { lazySurface } from '../src/core/surfaces.ts';
import type { Theme, Tier } from '../src/core/tiers.ts';
import { applyTheme, applyTier, LEAST_HEADROOM, THEMES, TIERS, tierOf } from '../src/core/tiers.ts';
import { calmOf } from '../src/core/presence.ts';
import { transportCommands } from '../src/core/transport.ts';
import { bridgeSim } from '../src/core/simbridge.ts';
import { storageStore } from '../src/core/extensions.ts';
import { googleDrive } from '../src/extensions/google-drive/index.ts';
import { PATH_NAMES } from '../src/canvas/ladder.ts';
import { flowers } from '../src/backdrop/flowers/index.ts';
import { Backdrop, BackdropControls, booted, ExtensionsView, hearAddress, hearKeys, hearVim, holds, Outline, ownFromJson, ownToJson, pagedSource, Palette, SearchEverything, shareParts, ShortcutsSheet, takePart, useHeard, wearLooks, Workbench } from '../src/preact/index.ts';
import * as kit from '../src/preact/index.ts';
import type { ColourRule } from '../src/core/layouts.ts';
import type { View } from '../src/core/views.ts';
import { changeOrders, ledgerRows, orders, stations as stationRows } from './data.ts';
import { partsTable } from './parts.ts';
import { START, STAGES, STATION_KINDS } from './line/scene.ts';
import { lineSurface } from './line/surface.ts';
import { carOf, LineModel, logOf, transportOf } from './model.ts';
import { DemoFiles, OpenFile } from './files.tsx';
import { addHelp } from './help.tsx';
import { Production, OrdersBoard, ordersBoard, OrdersLanes } from './board.tsx';
import * as graphs from './graph.tsx';
import { bigGraph, SupplyGraph, supplyGraph } from './graph.tsx';
import { specComments, SpecView } from './spec.tsx';
import { AttachedView } from './attached.tsx';
import { ChartsView } from './charts.tsx';
import { pagesSource } from './pages.ts';
import { addNewOrder, NewOrderDialog } from './order.tsx';
import { DemoBar, DemoRail, Icon } from './shell.tsx';
import { FloorPlan, inspectorOf, Notes, Resources, Throughput } from './views.tsx';
import { Motion } from './motion.tsx';
import { DemoMenu, registerMenu } from './menu.tsx';
import { effectsViews } from './effects.ts';
import { addPlaces } from './places.tsx';
import { addTokens } from './tokens.tsx';
import { addSteps } from './steps.tsx';
import { addOutlines } from './outlines.tsx';
import { addRepo } from './repo.tsx';
import { addRequests } from './requests.tsx';
import { addReactions } from './reactions.tsx';
import { addSignIn } from './signin.tsx';
import { addInbox } from './inbox.tsx';
import { addReadme } from './readme.tsx';
import { addDeliveries } from './deliveries.tsx';
import { addArchive } from './archive.tsx';
import { addTeam } from './team.tsx';
import { addInspections } from './inspections.tsx';
import { addChannel } from './channel.tsx';
import { addStream } from './stream.tsx';
import { addRun } from './run.tsx';
import { addValues } from './values.tsx';
import { addChanges } from './changes.tsx';
import { addAtlas } from './atlas.tsx';
import { addMeasures } from './measures.tsx';
import { addTrials } from './trials.tsx';
import { addSpecPage } from './specpage.tsx';
import { addProperties } from './properties.tsx';
import { addDiscussion } from './discussion.tsx';
import { addRules } from './rules.tsx';
import { addWriter } from './writer.tsx';
import { addDesign } from './design.tsx';
import { addPackages } from './packages.tsx';
import { addIcons } from './icons.tsx';
import { addRecords } from './records.tsx';
import { addColumns } from './columns.tsx';
import { addLibrary } from './library.tsx';
import { addTools } from './tools.tsx';
import { addDesignWhole } from './designwhole.tsx';
import { addCardParts } from './cardparts.tsx';
import { addDesignTokens } from './designtokens.tsx';
import { addFilePage } from './filepage.tsx';
import { addSideInbox } from './inboxside.tsx';
import { addNotebook } from './notebook.tsx';
import { addLineSettings } from './linesettings.tsx';
import { addSideLines } from './sidelines.tsx';
import { addSmallParts, addViewers } from './smallparts.tsx';
import { addMenuLooks } from './menulooks.tsx';
import { addReading } from './reading.tsx';
import { addChangeNotes } from './changenotes.tsx';
import { addSketches } from './sketches.tsx';
import { addLaunch } from './launch.tsx';
import { addPageList } from './pagelist.tsx';
import { addDoing } from './doing.tsx';
import { addTimelines } from './timelines.tsx';
import { addStage } from './stage.tsx';
import { addLamps } from './language.tsx';
import { addRecipe } from './recipe.tsx';
import { addBackground } from './background.tsx';
import { addStorage } from './storage.tsx';
import { addPreviews } from './previews.tsx';
import { addCardDrawer } from './viewdrawer.tsx';
import { addQuietWords } from './quietwords.tsx';
import { addMessageFiles } from './messagefiles.tsx';
import { addFramedPages } from './framedpages.tsx';
import { addYard } from './yard.tsx';
import { addRunningPage } from './runningpage.tsx';
import { addWindowTabs } from './windowtabs.tsx';
import { addStones } from './stones.tsx';
import { addOrderTable } from './ordertable.tsx';
import { addSmallLooks } from './smalllooks.tsx';
import { addColours } from './colours.tsx';
import { addDocsPictures } from './docspictures.tsx';
import { addOwnColours } from './owncolours.tsx';
import { addPinnedLines } from './pinnedlines.tsx';
import { addLessons } from './lessons.tsx';
import { addStudy } from './study.tsx';
import { addWritingTo } from './writingto.tsx';
import { addThemes } from './themes.tsx';
import { addPlainRows } from './plainrows.tsx';
import { addSessions } from './sessions.tsx';
import { addSmallFields } from './smallfields.tsx';
import { addLongChoices } from './longchoices.tsx';
import { addWritingRow } from './writingrow.tsx';
import { addPlayed } from './played.tsx';
import { addFramedColours } from './framedcolours.tsx';
import { addSwatches } from './swatches.tsx';
import { addNamedColours } from './namedcolours.tsx';
import { addVisuals } from './visuals.tsx';
import { addTour } from './tour.tsx';
import { addFences } from './fences.tsx';
import { addWritten } from './written.tsx';
import { addBusy } from './busy.tsx';
import { addCurves } from './curves.tsx';
import { addShopNotes } from './shopnotes.tsx';
import { addLabels } from './labels.tsx';
import { addDealerMap } from './dealermap.tsx';
import { addBuildPlan } from './buildplan.tsx';
import { addBoards } from './boards.tsx';
import { addChannelLook } from './channellook.tsx';
import { addListStates } from './liststates.tsx';
import { addFaces } from './faces.tsx';
import { addLinkCards } from './linkcards.tsx';
import { addMentions } from './mentions.tsx';
import { addPanelOutlines } from './paneloutlines.tsx';
import { addTabsBlock } from './tabsblock.tsx';
import { addPageColumns } from './pagecolumns.tsx';
import { addCodeRuns } from './coderuns.tsx';
import { addDiagrams } from './diagrams.tsx';
import { addModel } from './model.tsx';
import { addPins } from './pins.tsx';
import { addSketchCanvas } from './sketchcanvas.tsx';
import { addWorkshops } from './workshops.tsx';
import { addStart } from './start.tsx';
import { ledgerServer as serverOfLedger } from './ledgerserver.ts';
import type { EffectsHook } from './effects.ts';

import { keptStore } from '../src/core/kept.ts';
import { orderViews } from './orderviews.ts';

const storage = keptStore();
const LAYOUT_KEY = 'moonglass-demo-layout-8';
const startLayout = (): Dock =>
  dock(
    split(
      's-side',
      'row',
      { firstPx: 232 },
      group('side', ['resources']),
      split(
        's-drawer',
        'row',
        { secondPx: 310 },
        split('s-bottom', 'column', { secondPx: 250 }, stripped(group('main', ['viewport', 'viewport3d', 'effects', 'floor', 'orders', 'motion'])), group('bottom', ['stations', 'parts', 'log', 'throughput'])),
        split('s-drawer-column', 'column', { ratio: 0.52 }, group('drawer', ['line', 'effect-chain']), group('drawer-lower', ['inspector', 'notes', 'files', 'extensions'])),
      ),
    ),
  );
const saved = (): Dock | null => {
  try {
    const kept = JSON.parse(storage.read(LAYOUT_KEY) ?? 'null') as Dock | null;
    return kept && kept.root && Array.isArray(kept.closed) ? kept : null;
  } catch {
    return null;
  }
};

const app = new MoonGlass(saved() ?? startLayout());
// The demo is a dense app: each part's words are the size the part has, some under the 12 px that an app's are as it comes.
app.tokens.apply({ 'least-words': 0 });
app.listen(() => storage.write(LAYOUT_KEY, JSON.stringify(app.dock)));

const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
let tier: Tier = 'full';
/** Times the speed was set and let go: what an editor would make an undo step of. */
let speedSettings = 0;
// Once frames run short at full, auto stays a tier down: going back up would only run short again, and flicker.
let short = false;

/**
 * For a check's pictures: `?still` starts the line paused with nothing built and the shell in its place from the first
 * frame, so nothing of the demo moves by itself;
 * `?tier=` starts the tier chosen rather than auto, which settles by how fast frames are drawn.
 */
const asked = new URLSearchParams(location.search);
const startTier = asked.get('tier') ?? 'auto';
// Still from its first frame: the shell comes in at once rather than sliding up for 700 ms (decision 0054). A check
// that pressed something while it slid found it moving, and Playwright, trying again, scrolled the panel it was in.
if (asked.has('still')) document.documentElement.dataset.still = 'true';

const linePanel = panel('Line', (ui) => {
  ui.heading('Run');
  ui.toggle('paused', asked.has('still'));
  ui.slider('speed', 0, 10, { step: 0.1, init: 3 });
  if (ui.released('speed')) speedSettings += 1;
  ui.heading('Look');
  ui.choice('tier', ['auto', ...TIERS], (['auto', ...TIERS] as string[]).includes(startTier) ? (startTier as Tier | 'auto') : 'auto');
  ui.choice('theme', THEMES, 'moon');
  ui.choice('tabs', ['comfortable', 'compact'] as const, 'comfortable');
  ui.heading(`Stations · ${line.kinds.length}`);
  // A station added or removed shows in the heading above at once: the panel is drawn again after the change.
  const again = () => queueMicrotask(() => linePanel.state.refresh());
  if (ui.button('Add station') && line.kinds.length < STATION_KINDS.length) (line.kinds = STATION_KINDS.slice(0, line.kinds.length + 1)), again();
  if (ui.button('Remove station') && line.kinds.length > 1) (line.kinds = line.kinds.slice(0, -1)), again();
  ui.heading('Now');
  ui.readout('graphics', line.stats.path === 'opening' ? 'opening…' : PATH_NAMES[line.stats.path]);
  ui.readout('tier drawn', short && linePanel.state.get('tier', 'auto') === 'auto' ? `${tier} (frames ran short)` : tier);
  ui.readout('speed set', `${speedSettings} ${speedSettings === 1 ? 'time' : 'times'}${line.slowHeld ? ' · slow (held)' : ''}`);
  ui.readout('frame cost (CPU)', `${line.stats.frameMs.toFixed(2)} ms`);
});
const line = new LineModel(linePanel);
const transport = transportOf(line, linePanel);

/** The tier drawn: the Line panel's choice, or what the path, the frames and reduced motion allow. */
const retier = () => {
  // Until the line's graphics path is known, auto draws what WebGL2 would (reduced), never full: assuming the top rung
  // drew the full look for the first half second and then dropped it on a machine without WebGPU, which read as the
  // tier changing by itself, and a `t` pressed in that half second chose the tier already showing.
  const path = line.stats.path === 'opening' ? 'webgl2' : line.stats.path;
  const chosen = linePanel.state.get<Tier | 'auto'>('tier', 'auto');
  if (chosen === 'auto' && tier === 'full' && line.stats.headroom < LEAST_HEADROOM) short = true;
  // What the app says of motion (decision 0048) over the system's wish: `on` moves, and keeps the tier, whatever it asks.
  const calm = calmOf(app.motion, calmQuery.matches);
  tier = tierOf(chosen, { path, reducedMotion: calm, headroom: short ? 0 : 1 });
  applyTier(document.documentElement, tier, calm);
  applyTheme(document.documentElement, linePanel.state.get<Theme>('theme', 'moon'));
  const moving = String(line.playing());
  if (document.documentElement.dataset.moving !== moving) document.documentElement.dataset.moving = moving;
};
linePanel.state.listen(retier);
calmQuery.addEventListener('change', () => {
  retier();
  linePanel.state.refresh();
});

// The one frame loop: the line moves on in it while it plays, and every surface draws in it. Anything shown that
// changes asks for a frame; nothing else does, so a paused factory asks the browser for no frame at all.
const { frames } = app;
frames.onFrame((dt) => line.advance(dt));
frames.keepGoing(() => line.playing());
linePanel.state.listen(frames.invalidate);
line.listen(frames.invalidate);
app.selection.listen(frames.invalidate);

const shellHeard = new Set<() => void>();
const report = (path: typeof line.stats.path, detail: string, frameMs: number, headroom: number, built: number) => {
  const changed = path !== line.stats.path || built !== line.stats.built || Math.abs(frameMs - line.stats.frameMs) > 0.05;
  Object.assign(line.stats, { path, detail, frameMs, headroom, built });
  if (line.playing()) line.sample(frameMs);
  if (changed || line.playing()) {
    retier();
    linePanel.state.refresh();
    line.tell();
    shellHeard.forEach((one) => one());
  }
};
const extras = () => ({ crew: (kind: (typeof STATION_KINDS)[number]) => line.setting(kind).crew, lamp: (kind: (typeof STATION_KINDS)[number]) => line.setting(kind).lamp });
const theme = () => linePanel.state.get<Theme>('theme', 'moon');

const surface = lineSurface({
  app,
  frames,
  selection: app.selection,
  time: () => line.time,
  stations: () => line.kinds,
  tier: () => tier,
  stage: () => STAGES[theme()],
  extras,
  listen: (heard) => line.listen(heard),
  report,
});
const surface3d = lazySurface(
  () =>
    import('./line3d.ts').then(({ lineScene3d }) =>
      lineScene3d({
        app,
        frames,
        selection: app.selection,
        time: () => line.time,
        stations: () => line.kinds,
        tier: () => tier,
        lamp: (kind) => line.setting(kind).lamp,
        neutral: () => theme() !== 'moon',
        report: () => {},
      }),
    ),
  (into) => (into.innerHTML = '<div class="mg-three-badge">loading three.js…</div>'),
);

// The views, by name.
const stationOfRow = (index: number) => String(stationRows.read(index, index + 1)[0]?.station ?? '').toLowerCase();
const slots = () => line.kinds.length + 2;
const logIndexOf = (pick: string | null) => {
  if (!pick || kindOf(pick) !== 'car') return null;
  const index = Number(idOf(pick)) - (START + 1 - slots());
  return index >= 0 && index < line.built() ? index : null;
};
// Each view names its home group, where it opens when it was not open; the kit makes its `view.open.<id>` command.
app.views.add({ id: 'resources', title: 'Resources', glyph: 'tree', home: 'side', body: { kind: 'custom', component: () => <Resources app={app} line={line} /> } });
app.views.add({ id: 'viewport', title: 'Body line', glyph: 'viewport', home: 'main', body: { kind: 'surface', mount: surface } });
app.views.add({ id: 'viewport3d', title: 'Body line 3D', glyph: 'cube', home: 'main', body: { kind: 'surface', mount: surface3d } });
app.views.add({ id: 'floor', title: 'Floor plan', glyph: 'floor', home: 'main', body: { kind: 'custom', component: () => <FloorPlan app={app} line={line} /> } });
app.views.add({ id: 'stations', title: 'Stations', glyph: 'stations', home: 'bottom', body: { kind: 'table', source: stationRows, onChoose: (index) => app.selection.select(`station:${stationOfRow(index)}`, 'stations') } });
// The orders through views (decision 0031): All shared, Coupes shared with a rule, and one's own grouped by state.
const ORDER_COLOURS: ColourRule[] = [
  { rule: { field: 'state', op: 'is', value: 'Shipped' }, colour: 'green' },
  { rule: { field: 'state', op: 'is', value: 'On hold' }, colour: 'orange' },
  { rule: { field: 'state', op: 'is', value: 'Painting' }, colour: 'violet' },
];
const ORDER_VIEWS: View[] = [
  { id: 'all', name: 'All orders', shared: true },
  { id: 'coupes', name: 'Coupes', shared: true, filter: { join: 'all', rules: [{ field: 'model', op: 'is', value: 'Coupe GT' }] } },
  { id: 'by-state', name: 'By state', shared: false, group: 'state', sorts: [{ field: 'due', dir: 'up' }] },
  // A gallery and a calendar (decision 0036), each order coloured by its state.
  { id: 'cards', name: 'Cards', shared: false, layout: 'gallery', title: 'order', group: 'model', colours: ORDER_COLOURS },
  { id: 'due', name: 'Due', shared: false, layout: 'calendar', date: 'due', title: 'order', colours: ORDER_COLOURS },
];
const savedOrders = orderViews(storage, ORDER_VIEWS);
app.views.add({ id: 'orders', title: 'Orders', glyph: 'orders', home: 'main', body: { kind: 'custom', component: () => <TableViews app={app} source={orders} layoutLook={{ card: { fields: 'tags' } }} pages={new URLSearchParams(location.search).has("pages")} label="Orders" rowKey={(row) => String(row.order)} called={['order', 'orders']} {...savedOrders} table={{ cards: 560 }} today={new URLSearchParams(location.search).get('today') ?? '2026-12-13'} onOpen={(row) => app.toasts.add(`${row.order}: ${row.model}, ${row.state}`)} /> } });
// What may be done with orders chosen (decision 0034): shipped, or put on hold, which a shipped order refuses.
app.rowActions.add({ id: 'orders.ship', name: 'Mark shipped', tables: ['Orders'], run: (_rows, at) => changeOrders(at, { state: 'Shipped' }) });
app.rowActions.add({
  id: 'orders.hold',
  name: 'Put on hold',
  tables: ['Orders'],
  run: (rows, at) => {
    const shipped = rows.find((one) => one.state === 'Shipped');
    if (shipped) return `${shipped.order} has shipped: it cannot be put on hold. Choose orders not yet shipped.`;
    changeOrders(at, { state: 'On hold' });
  },
});
// Asked by the address (`?strip=none`): the main group shows one view at a time in place, with no tab strip (decision
// 0070), its views gone to by the rail, the palette and the keys.
// Asked by the address (`?ground=page`): the main group stands on the page's own ground where the look says one
// (decision 0141), its panels beside it on theirs.
function stripped(main: Group): Group {
  const asked = new URLSearchParams(location.search);
  const one: Group = asked.get('ground') === 'page' ? { ...main, ground: 'page' } : main;
  return asked.get('strip') === 'none' ? { ...one, strip: false } : one;
}
// The ledger: a million entries from a server that takes a moment, read a page at a time (decision 0034), Alt+J.
let ledgerDown = false;
// How many of the ledger's rows were fetched one by one: none, for its views.
let ledgerFetched = 0;
const ledgerServer = serverOfLedger(() => ledgerDown);
const LEDGER_VIEWS: View[] = [
  { id: 'all', name: 'All', shared: false },
  { id: 'over', name: 'Over 30', shared: false, filter: { join: 'all', rules: [{ field: 'qty', op: '>', value: '30' }] }, sorts: [{ field: 'cost', dir: 'down' }], colours: [{ colour: 'teal', rule: { field: 'qty', op: '≥', value: '38' } }] },
  { id: 'supplier', name: 'By supplier', shared: false, group: 'supplier', sorts: [{ field: 'cost', dir: 'down' }] },
];
const ledger = pagedSource({
  fields: [
    { id: 'entry', name: 'Entry', width: 110 },
    { id: 'part', name: 'Part', width: 150 },
    { id: 'supplier', name: 'Supplier', width: 160 },
    { id: 'qty', name: 'Qty', width: 70, kind: 'number' },
    { id: 'cost', name: 'Cost', width: 100, kind: 'number' },
  ],
  count: () => 1_000_000,
  fetch: (from, to) => new Promise((done, fail) => setTimeout(() => (ledgerFetched += to - from, ledgerDown ? fail(new Error('The ledger is not answering: these rows are asked for again in a moment.')) : done(ledgerRows(from, to))), 150)),
  // Its views are the server's to work out (decision 0064): the Ledger views (Alt+H) never load the rows.
  view: ledgerServer,
});
// The Ledger's views as the app keeps them: one made or removed elsewhere (from the palette) shows at once (gap 79).
let ledgerViews: View[] = LEDGER_VIEWS;
const ledgerHeard = new Set<() => void>();
const madeElsewhere = () => {
  ledgerViews = ledgerViews.some((one) => one.id === 'elsewhere') ? ledgerViews.filter((one) => one.id !== 'elsewhere') : [...ledgerViews, { id: 'elsewhere', name: 'Made elsewhere', shared: true, sorts: [{ field: 'qty', dir: 'down' }] }];
  ledgerHeard.forEach((one) => one());
};
(window as unknown as { moonglassLedgerElsewhere: unknown }).moonglassLedgerElsewhere = madeElsewhere;
app.commands.add({ id: 'ledger.elsewhere', name: 'Make or remove a Ledger view as another person would', paletteOnly: true, run: madeElsewhere });
function LedgerViews() {
  useHeard((heard) => (ledgerHeard.add(heard), () => void ledgerHeard.delete(heard)));
  return <TableViews app={app} source={ledger} pages={new URLSearchParams(location.search).has("pages")} label="Ledger views" views={ledgerViews} onOpen={(row) => app.toasts.add(`${row.entry}: ${row.part}, ${row.supplier}`)} />;
}
app.views.add({ id: 'ledgerviews', title: 'Ledger views', glyph: 'log', home: 'main', body: { kind: 'custom', component: () => <LedgerViews /> } });
app.views.add({ id: 'ledger', title: 'Ledger', glyph: 'log', home: 'main', body: { kind: 'table', source: ledger } });
// The orders as a board (decision 0030), opened with Alt+B; not in the layout the demo starts with.
const board = ordersBoard();
const watched = ordersBoard();
app.commands.add({ id: 'view.open.watch', name: 'Open view: Production', paletteOnly: true, run: () => app.openView('watch') });
app.views.add({ id: 'watch', title: 'Production', glyph: 'stations', home: 'main', body: { kind: 'custom', component: () => <Production app={app} source={watched} /> } });
app.views.add({ id: 'board', title: 'Board', glyph: 'stations', home: 'main', body: { kind: 'custom', component: () => <OrdersBoard app={app} source={board} /> } });
const lanes = ordersBoard(true);
app.views.add({ id: 'lanes', title: 'Lanes', glyph: 'stations', home: 'main', body: { kind: 'custom', component: () => <OrdersLanes app={app} source={lanes} /> } });
// A day on the body line as charts of several series (decision 0039), opened with Alt+C.
app.views.add({ id: 'charts', title: 'Charts', glyph: 'chart', home: 'main', body: { kind: 'custom', component: () => <ChartsView /> } });
// The body line's pages as a side panel's outline (decision 0044), opened with Alt+S beside the resources.
const pages = pagesSource();
let pinnedPages: string[] = ['safety'];
function PagesView() {
  const [pinned, setPinned] = useState(pinnedPages);
  return (
    <Outline
      source={pages}
      show={{ refusal: !asked.has('toastOnly') }}
      label="Pages"
      fold="chevron"
      pinned={pinned}
      onPinned={(next) => setPinned((pinnedPages = next))}
      buttons={[{ id: 'copy', label: 'Copy the link', mark: '⧉', run: (node) => app.toasts.add(`The link to ${node.name} was copied`) }]}
      onOpen={(node) => app.toasts.add(`${node.name} opened`)}
      onRefused={(said) => app.toasts.add(said, { kind: 'error' })}
    />
  );
}
app.views.add({ id: 'pages', title: 'Pages', glyph: 'tree', home: 'side', body: { kind: 'custom', component: () => <PagesView /> } });
// Files of each kind, opened in the viewer, and their progress as they are sent (decision 0038), opened with Alt+U.
app.views.add({ id: 'attached', title: 'Attachments', glyph: 'folder', home: 'main', body: { kind: 'custom', component: () => <AttachedView /> } });
// The body line's spec with comments on its words (decision 0037), opened with Alt+K.
const spec = specComments();
app.views.add({ id: 'spec', title: 'Spec', glyph: 'log', home: 'main', body: { kind: 'custom', component: () => <SpecView source={spec} /> } });
// The stations, their parts, who supplies them and the cars at each, as a graph (decision 0032), opened with Alt+L.
const bigAsked = Number(new URLSearchParams(location.search).get('graph') ?? 0);
const graph = bigAsked > 0 ? bigGraph(bigAsked) : supplyGraph();
app.views.add({ id: 'graph', title: 'Graph', glyph: 'stations', home: 'main', body: { kind: 'custom', component: () => <SupplyGraph app={app} source={graph} /> } });
// The table that edits: Enter or typing edits a cell, Enter saves and goes down, Tab right, Esc leaves it; New part adds.
const parts = partsTable();
// What the search of everything looks through (decision 0043): the orders and the parts, each with its filters.
const ORDER_STATES = ['Queued', 'On the line', 'Painting', 'Testing', 'Shipped', 'On hold'];
app.searches.add({
  id: 'orders',
  name: 'Orders',
  filters: [
    { key: 'kind', name: 'Kind', values: ['order', 'part'] },
    { key: 'state', name: 'State', values: ORDER_STATES },
    { key: 'after', name: 'Due after', date: true },
    { key: 'before', name: 'Due before', date: true },
  ],
  find: (asked) => {
    const want = (key: string) => asked.filters.find((one) => one.key === key)?.value;
    if (want('kind') && want('kind') !== 'order') return [];
    return orders
      .read(0, orders.count())
      .filter((row) => (!want('state') || row.state === want('state')) && (!want('after') || String(row.due) > want('after')!) && (!want('before') || String(row.due) < want('before')!))
      .filter((row) => holds(Object.values(row).join(' '), asked))
      .slice(0, 20)
      .map((row) => ({ id: String(row.order), title: `${row.order} · ${row.model}`, said: `${row.state}, due ${row.due}, ${row.dealer}`, kind: 'order', where: String(row.dealer), open: () => (app.openView('orders'), app.toasts.add(`${row.order}: ${row.model}, ${row.state}`)) }));
  },
});
app.searches.add({
  id: 'parts',
  name: 'Parts',
  filters: [{ key: 'kind', name: 'Kind', values: ['order', 'part'] }],
  find: (asked) => {
    const kind = asked.filters.find((one) => one.key === 'kind')?.value;
    if (kind && kind !== 'part') return [];
    return parts.source
      .read(0, parts.source.count())
      .filter((row) => holds(Object.values(row).join(' '), asked))
      .slice(0, 20)
      .map((row) => ({ id: String(row.name), title: String(row.name), said: `${row.station}, ${row.qty} held, from ${row.supplier}`, kind: 'part', where: String(row.station), open: () => (app.openView('parts'), app.toasts.add(`${row.name}: ${row.qty} held`)) }));
  },
});
app.views.add({ id: 'parts', title: 'Parts', glyph: 'orders', home: 'bottom', body: { kind: 'table', source: parts.source } });
app.views.add({ id: 'log', title: 'Cars built', glyph: 'log', home: 'bottom', body: { kind: 'table', source: logOf(line), follow: true, onChoose: (index) => app.selection.select(`car:${carOf(index, slots()).k}`, 'log'), chosen: () => logIndexOf(app.selection.current) } });
app.views.add({ id: 'throughput', title: 'Throughput', glyph: 'chart', home: 'bottom', body: { kind: 'custom', component: () => <Throughput line={line} /> } });
app.views.add({ id: 'inspector', title: 'Inspector', glyph: 'inspect', home: 'drawer-lower', body: { kind: 'props', grid: inspectorOf(app, line) }, forward: ['inspect'] });
app.views.add({ id: 'line', title: 'Line', glyph: 'line', home: 'drawer', body: { kind: 'immediate', panel: linePanel } });
// The effect chain on the GPU primitives (src/gpu, examples/effects): a view and its panel.
// Its tier is its own rung's: the person's choice, or what that rung, the frames and reduced motion allow.
const effects = effectsViews(app, (path) => tierOf(linePanel.state.get<Tier | 'auto'>('tier', 'auto'), { path, reducedMotion: calmQuery.matches, headroom: short ? 0 : 1 }), theme);
// Every kind of presence, and a dialog and a drawer that appear and leave with one line each.
app.views.add({ id: 'motion', title: 'Motion', glyph: 'motion', home: 'main', body: { kind: 'custom', component: () => <Motion /> } });
app.views.add({ id: 'notes', title: 'Notes', glyph: 'note', home: 'drawer-lower', body: { kind: 'custom', component: () => <Notes line={line} app={app} /> } });

// Files, from every file source, and the extensions on offer (docs/extensions.md): Google Drive, off until the person
// turns it on with their own OAuth client id. What they gave is kept in this browser; nothing is sent anywhere until
// they connect.
const file = new OpenFile();
app.views.add({ id: 'files', title: 'Files', glyph: 'folder', home: 'drawer-lower', body: { kind: 'custom', component: () => <DemoFiles app={app} file={file} /> } });
app.views.add({ id: 'extensions', title: 'Extensions', glyph: 'plug', home: 'drawer-lower', body: { kind: 'custom', component: () => <ExtensionsView app={app} empty="No extensions are offered here. One is added in the app's own code: docs/extensions.md says how." /> } });
app.extensions.useStore(storageStore({ getItem: storage.read, setItem: storage.write }, 'moonglass-demo-extensions'));
app.extensions.available.add(googleDrive());

// The dealers and their orders as places with addresses, and two workspaces each with its own tabs (decision 0046):
// what was kept of them is read once the routes are there, so the tabs made for addresses are made again.
addPlaces(app, startLayout);
addTokens(app);
addSteps(app);
addOutlines(app);
addRepo(app);
addRequests(app);
addReactions(app);
addSignIn(app);
addInbox(app);
addReadme(app);
addDeliveries(app);
addArchive(app);
addTeam(app);
addInspections(app);
addChannel(app);
addStream(app, asked.has('still'));
addRun(app);
addValues(app);
addChanges(app);
addAtlas(app);
addMeasures(app);
addTrials(app);
addSpecPage(app);
addProperties(app);
addDiscussion(app);
addRules(app);
addWriter(app);
addDesign(app);
addPackages(app);
addIcons(app);
addRecords(app);
addColumns(app);
addLibrary(app);
addTools(app);
addDesignWhole(app);
addCardParts(app);
addDesignTokens(app);
addFilePage(app);
addSideInbox(app);
addNotebook(app);
addLineSettings(app);
addSideLines(app);
addSmallParts(app);
addViewers(app);
addMenuLooks(app);
addReading(app);
addChangeNotes(app);
addSketches(app);
addLaunch(app);
addPageList(app);
addDoing(app);
addTimelines(app);
addStage(app);
addRecipe(app);
addLamps(app);
addBackground(app);
addStorage(app);
addPreviews(app);
addCardDrawer(app);
addQuietWords(app);
addMessageFiles(app);
addFramedPages(app);
addYard(app);
addRunningPage(app);
addWindowTabs(app);
addStones(app);
addOrderTable(app);
addSmallLooks(app);
addColours(app);
addDocsPictures(app);
addOwnColours(app);
addPinnedLines(app);
addLessons(app);
addStudy(app);
addWritingTo(app);
addThemes(app);
addPlainRows(app);
addSessions(app);
addSmallFields(app);
addLongChoices(app);
addWritingRow(app);
addPlayed(app);
addFramedColours(app);
addSwatches(app);
addNamedColours(app);
addVisuals(app);
addTour(app);
addFences(app);
addWritten(app);
addBusy(app);
addCurves(app);
addShopNotes(app);
addLabels(app);
addDealerMap(app);
addBuildPlan(app);
addBoards(app);
addMentions(app);
addLinkCards(app);
addFaces(app);
addChannelLook(app);
addListStates(app);
addPanelOutlines(app);
addTabsBlock(app);
addPageColumns(app);
addCodeRuns(app);
addDiagrams(app);
addModel(app);
addPins(app);
addSketchCanvas(app);
addWorkshops(app);
addStart(app);
const PLACES_KEY = 'moonglass-demo-places-1';
try {
  app.places.restore(JSON.parse(storage.read(PLACES_KEY) ?? 'null'));
} catch {
  // Nothing kept, or what was kept is not read: the workspaces start as they would the first time.
}
app.places.listen(() => storage.write(PLACES_KEY, JSON.stringify(app.places.saved())));

// The menu, a drawer from the left: Alt+G, the rail's Menu button, or the palette (decision 0011).
registerMenu(app);

// A pick that names a view (a line of the tree) opens it.
app.selection.listen((pick) => pick && kindOf(pick) === 'view' && app.run(`view.open.${idOf(pick)}`));

// Where the keyboard is: a context a provider names, how narrow it is and when it applies.
app.contexts.add({ id: 'viewport', name: 'In a viewport', depth: 2, applies: (at) => Boolean(at?.closest('[data-view="viewport"], [data-view="viewport3d"]')) });
app.contexts.add({ id: 'table', name: 'In a table', depth: 2, applies: (at) => Boolean(at?.closest('.mg-table')) });

// The commands.
const set = (label: string, value: unknown) => linePanel.state.set(label, value);
const activeView = () => document.activeElement?.closest<HTMLElement>('[data-view]')?.dataset.view ?? groups(app.dock.root).find((one) => one.id === 'main')?.active ?? null;
app.commands.add({
  id: 'view.close',
  name: 'Close the view that has the keyboard',
  run: () => {
    const view = activeView();
    if (!view) return false;
    app.closeTab(view);
  },
});
app.commands.add({ id: 'view.reopen', name: 'Reopen the view closed last', run: () => app.setDock(reopen) });
// Commands reached from the palette alone, on purpose, are marked so: the keys check leaves them out.
app.commands.add({ id: 'layout.reset', name: 'Reset the layout', paletteOnly: true, run: () => app.setDock(() => startLayout()) });
app.commands.add({ id: 'throughput.beside', name: 'Open Throughput beside the viewport', paletteOnly: true, run: () => app.setDock((was) => openBeside(was, 'throughput', 'main', 'right', { secondPx: 360 })) });
app.commands.add({ id: 'viewport3d.beside', name: 'Open the 3D view beside the 2D one', paletteOnly: true, run: () => app.setDock((was) => openBeside(was, 'viewport3d', 'main', 'right')) });
app.commands.add({ id: 'inspector.toggle', name: 'Show or hide the Inspector', run: () => app.toggleView('inspector') });
transportCommands(app, transport);
// Embedded in a host's page that plays simulations by its keys, the line is played by it: the host's word for its
// messages is given in the address (`?sim=<word>`), never written here (decision 0007).
const simWord = new URLSearchParams(location.search).get('sim');
if (simWord) bridgeSim({ word: simWord, model: transport, figure: () => line.built() });
app.commands.add({ id: 'station.add', name: 'Add a station', run: () => linePanel.state.press('Add station') });
app.commands.add({
  id: 'station.remove',
  name: 'Remove a station',
  run: () => {
    linePanel.state.press('Remove station');
    // A toast with Undo (decision 0027): the station back if asked within its seven seconds.
    app.toasts.add('Station removed', { action: { label: 'Undo', run: () => linePanel.state.press('Add station') } });
  },
});
app.commands.add({
  id: 'server.wait',
  name: 'Show the page waiting for its server, for three seconds',
  paletteOnly: true,
  run: () => {
    app.toasts.wait('Waiting for the server…');
    setTimeout(() => app.toasts.wait(null), 3000);
  },
});
app.commands.add({ id: 'file.save', name: 'Save the open file to where it came from', run: () => file.save(app) });
app.commands.add({
  id: 'file.pick',
  name: 'Open a file from this computer',
  run: () => {
    app.openView('files');
    void app.fileSources
      .get('local')
      ?.pick?.(['.txt', '.json', '.md', 'text/plain'])
      .then((entry) => entry && app.fileSources.get('local')!.open(entry).then((opened) => file.open(opened)));
  },
});
app.commands.add({ id: 'select.none', name: 'Select nothing', run: () => (app.selection.current ? app.selection.select(null) : false) });
const tierChoices = ['auto', ...TIERS] as const;
app.commands.add({ id: 'tier.next', name: 'Next tier (auto, full, reduced, flat)', run: () => set('tier', tierChoices[(tierChoices.indexOf(linePanel.state.get('tier', 'auto')) + 1) % tierChoices.length]) });
for (const one of tierChoices) app.commands.add({ id: `tier.${one}`, name: `Tier: ${one}`, paletteOnly: true, run: () => set('tier', one) });
// How things move, said by the app over the system's wish (decision 0048), from the palette.
for (const one of ['system', 'on', 'off'] as const) app.commands.add({ id: `motion.${one}`, name: `Motion: ${one === 'system' ? 'as the system says' : one}`, paletteOnly: true, run: () => (app.setMotion(one), retier()) });
for (const one of THEMES) app.commands.add({ id: `theme.${one}`, name: `Look: ${one}`, paletteOnly: true, run: () => set('theme', one) });
// New order: a dialog of fields (decision 0028), open while the shell says.
let openOrder: (on: boolean) => void = () => {};
addNewOrder(app, (on) => openOrder(on));
addHelp(app, { theme, setTheme: (one) => set('theme', one), listen: (heard) => linePanel.state.listen(heard) });
// Light or dark and the look's words (decisions 0061 and 0158), kept as settings and worn through the tokens.
// The demo starts dark (its showcase, moon's, and the hundred and more checks drawn in it), unlike an app or template
// built on the kit, which follows the system; the person's word is kept as everywhere (decision 0158).
wearLooks(app, { theme, listen: (heard) => linePanel.state.listen(heard), init: 'dark' });
app.commands.add({ id: 'theme.next', name: 'Next look (system, moon, neutral, calm, grid iron, rosé pine, tokyo midnight)', run: () => set('theme', THEMES[(THEMES.indexOf(theme()) + 1) % THEMES.length]) });

// The tools: each is given its `tool.<id>` command and key by the registry. Inspecting is a context the app enters,
// which brings the Inspector forward (its view names it).
app.tools.add({ id: 'select', name: 'Select', key: 'v', glyph: 'select' });
app.tools.add({ id: 'pan', name: 'Pan', key: 'h', glyph: 'pan' });
app.tools.add({ id: 'inspect', name: 'Inspect', key: 'i', glyph: 'inspect' });
app.useTool('select');
app.listen(() => {
  if (app.tool === 'inspect') app.enter('inspect');
  else app.leave('inspect');
  document.documentElement.dataset.tool = app.tool ?? '';
});

// A held key: the line runs at a fifth of its speed while `S` is held.
const slow = (on: boolean) => () => {
  line.slowHeld = on;
  linePanel.state.refresh();
};
app.commands.add({ id: 'line.slow', name: 'Slow motion while held', run: slow(true) });
app.commands.add({ id: 'line.slow.end', name: 'End slow motion', run: slow(false), shown: () => false });

// The keymaps, in their layers: moon glass's own, then this package's. A person's own would come last and win.
const bind = (layer: Binding['layer'], context: string, pairs: Record<string, string | null>): Binding[] => Object.entries(pairs).map(([keys, command]) => ({ keys, command, context, layer }));
app.keymaps.add({ id: 'moonglass', bindings: bind('builtin', 'anywhere', { 'mod+k': 'palette.open', 'mod+shift+p': 'palette.open', 'alt+w': 'view.close', 'alt+shift+t': 'view.reopen' }) });
app.keymaps.add({
  id: 'vehicle-factory',
  bindings: [
    ...bind('package', 'anywhere', {
      'alt+1': 'view.open.resources',
      'alt+2': 'view.open.viewport',
      'alt+3': 'view.open.viewport3d',
      'alt+4': 'view.open.floor',
      'alt+5': 'view.open.stations',
      'alt+6': 'view.open.log',
      'alt+7': 'view.open.throughput',
      'alt+8': 'view.open.orders',
      'alt+9': 'view.open.inspector',
      'alt+0': 'view.open.line',
      'alt+i': 'inspector.toggle',
      'alt+n': 'view.open.notes',
      'alt+b': 'view.open.board',
      'mod+alt+b': 'view.open.lanes',
      'alt+j': 'view.open.ledger',
      'alt+k': 'view.open.spec',
      'alt+u': 'view.open.attached',
      'alt+c': 'view.open.charts',
      'alt+s': 'view.open.pages',
      'alt+l': 'view.open.graph',
      'alt+r': 'view.open.dealers',
      'alt+t': 'view.open.tokens',
      'alt+y': 'view.open.steps',
      'alt+shift+k': 'view.open.workspace',
      'alt+shift+y': 'view.open.rail',
      'alt+shift+j': 'workspace.search',
      'alt+shift+n': 'rail.add',
      'alt+q': 'view.open.inbox',
      'alt+d': 'view.open.readme',
      'alt+v': 'view.open.deliveries',
      'alt+h': 'view.open.ledgerviews',
      'alt+z': 'view.open.archive',
      'alt+a': 'view.open.handbook',
      'alt+shift+i': 'view.open.inspections',
      'alt+shift+c': 'view.open.crew',
      'alt+shift+m': 'view.open.channel',
      'alt+shift+l': 'view.open.stream',
      'alt+shift+r': 'view.open.run',
      'alt+shift+v': 'view.open.values',
      'alt+shift+d': 'view.open.changes',
      'alt+shift+a': 'view.open.atlas',
      'alt+shift+u': 'view.open.measures',
      'alt+shift+o': 'view.open.workshops',
      'alt+shift+p': 'view.open.repo',
      'alt+shift+q': 'view.open.requests',
      'alt+shift+z': 'view.open.reactions',
      'alt+shift+f': 'view.open.signin',
      'alt+shift+h': 'view.open.start',
      'alt+shift+g': 'view.open.guide',
      'alt+shift+x': 'view.open.published',
      'alt+o': 'order.new',
      'alt+p': 'view.open.parts',
      'alt+f': 'view.open.files',
      'alt+x': 'view.open.extensions',
      'alt+m': 'view.open.motion',
      'alt+e': 'view.open.effects',
      'alt+shift+e': 'view.open.effect-chain',
      'alt+shift+s': 'view.open.settings',
      'mod+s': 'file.save',
      'mod+o': 'file.pick',
      p: 'transport.play',
      ']': 'transport.faster',
      '[': 'transport.slower',
      '.': 'transport.step',
      ',': 'transport.back',
      t: 'tier.next',
      l: 'theme.next',
      'alt+=': 'station.add',
      'alt+-': 'station.remove',
      escape: 'select.none',
    }),
    { keys: 's', command: 'line.slow', up: 'line.slow.end', context: 'anywhere', layer: 'package' },
  ],
});

/** The bar across the top, drawn again only when what it shows changed. */
function Bar() {
  useHeard((heard) => {
    shellHeard.add(heard);
    const unlisten = linePanel.state.listen(heard);
    return () => {
      shellHeard.delete(heard);
      unlisten();
    };
  });
  return <DemoBar app={app} transport={transport} status={() => ({ path: line.stats.path === 'opening' ? 'opening…' : PATH_NAMES[line.stats.path], tier, built: line.stats.built, frames: line.frameSamples })} />;
}

/** The dock, at the density the Line panel chose. */
function Dock() {
  const chosen = () => linePanel.state.get<'comfortable' | 'compact'>('tabs', 'comfortable');
  // Drawn again only when the density changes, not at each of the panel's read-outs.
  const [density, setDensity] = useState(chosen);
  useLayoutEffect(() => linePanel.state.listen(() => setDensity(chosen())), []);
  return <Workbench app={app} icon={(glyph) => <Icon name={glyph} />} density={density} />;
}

/** What the backdrop's controls (Alt+Shift+B, decision 0179) put on where the demo draws none. */
const PETALS = flowers();

function Shell() {
  const [ordering, setOrdering] = useState(false);
  const [petals, setPetals] = useState(false);
  openOrder = setOrdering;
  return (
    <div class="shell">
      <DemoRail app={app} />
      <div class="shell-main">
        <Bar />
        <Dock />
      </div>
      <DemoMenu app={app} panel={linePanel} built={() => line.built()} />
      {petals && <Backdrop scene={PETALS} frames={app.frames} tokens={app.tokens} />}
      <BackdropControls app={app} turnOn={(what) => (what === 'backdrop' ? setPetals(true) : app.setMotion('on'))} />
      <Palette app={app} ids keysAs="caps" foot="Find by name or ID" />
      <SearchEverything kinds={[{ value: 'order', name: 'Orders' }, { value: 'part', name: 'Parts' }]} count over="Production records" foot="Search orders and parts" app={app} today={new URLSearchParams(location.search).get('today') ?? '2026-12-13'} />
      <ShortcutsSheet app={app} keysAs="caps" unbound={false} order={['anywhere', 'table']}
        foot="Change keys in Help and settings."
        more={[{ title: 'Notes composer', rows: [
          { name: 'Post note', keys: ['Enter'] },
          { name: 'Insert line break', keys: ['Shift+Enter'] },
        ] }]} />
      <NewOrderDialog app={app} open={ordering} setOpen={setOrdering} />
    </div>
  );
}

retier();
hearKeys(app);
// The address in the bar after its `#` (any server serves the demo), followed as places are shown; `?inplace` shows one
// thing at a time where places go, as a web page does.
hearAddress(app, { mode: asked.has('inplace') ? 'in-place' : 'tabs' });
// For the browser check: it holds every command to having keys (`app.unreachable()`), as an app's own check would.
// A part an agent makes is taken in as the demo runs (decision 0181): `moonglassDemo.take('/part.js')`.
shareParts(kit);
(window as unknown as { moonglassDemo: { watched: typeof watched; app: MoonGlass; take: (address: string) => ReturnType<typeof takePart>; booted: () => void; effects: EffectsHook; graph: typeof graph; graphSettled: () => typeof graphs.graphSettled; ledger: typeof ledger; ledgerDown: (down: boolean) => void; ledgerServer: typeof ledgerServer; ledgerFetched: () => number } }).moonglassDemo = { watched, app, take: (address) => takePart(app, address), booted: () => booted({ sheets: ['mg-booting-lines-sheet'] }), effects, graph, graphSettled: () => graphs.graphSettled, ledger, ledgerDown: (down) => void (ledgerDown = down), ledgerServer, ledgerFetched: () => ledgerFetched };
// A person's own keys (decision 0040), kept in this browser where it allows: read once the page's commands are made.
render(<Shell />, document.getElementById('root')!);
// The loading screen goes as the first view is drawn whole (gap 147), but where the address holds it for a check.
if (new URLSearchParams(location.search).get('booting') !== 'hold') requestAnimationFrame(() => booted({ sheets: ['mg-booting-lines-sheet'] }));
// Vim mode in the boxes written in (decision 0041), off until turned on in Help and settings.
hearVim(app);
queueMicrotask(() => {
  try {
    const kept = storage.read('moonglass-demo-keys');
    if (kept) app.setOwnKeys(ownFromJson(kept, [], [], false).own);
    app.listen(() => storage.write('moonglass-demo-keys', ownToJson(app.ownKeys())));
  } catch {
    // A browser that keeps nothing keeps the keys for this page only.
  }
});
void app.extensions.restore();
frames.invalidate();
