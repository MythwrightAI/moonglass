// The frame's desktop chrome (decision 0049), on the demo: in a browser nothing of the desktop's is drawn; told it
// is in moonglass-window, as the window tells it (`window.moonglassDesktop` before the page's script, its `ask`
// recording what the page asks, the `moonglass-desktop` event for what changed), the kit's bar claims the
// window's top, draws the three buttons flush with the corner, the edges, and moves, maximises and resizes the window
// by asking; the buttons and edges follow the window maximised; macOS keeps its own buttons and the bar their room.
// Tab round the whole page never lands on the window's buttons, which a press leaves the keyboard where it was; the
// palette's three commands ask the window the same (moonglass-136).
// What the window adds to the page (`desktop/src/page.js`) is run as the window runs it: a person's press on a link out of
// the app, or a window the page opens as it answers one, is handed outside; a window opened by itself and
// a page in a frame hand nothing; and how to leave full screen and where a file was saved are said (moonglass-152).
// Its shot, `desktop-chrome`, is held to its baseline (decision 0026).
//
//   node test/desktop.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { readFileSync } from 'node:fs';
import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter } from '../src/check/browser.mjs';

const args = process.argv.slice(2);
const address = args.find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('desktop', said);
const browser = await launch();

/** What the window would put in a page before its own script: what it is, and an `ask` that keeps what is asked. */
const windowSays = ({ frame, platform, safeLeft }) => {
  window.asked = [];
  Object.defineProperty(window, 'moonglassDesktop', {
    value: { ask: (what) => window.asked.push(what), frame, platform, id: 'demo', version: '0.1.0', safe: { top: 0, left: safeLeft, right: 0 }, state: { maximized: false, fullscreen: false, focused: true } },
    writable: false,
  });
};
const tell = (page, detail) => page.evaluate((detail) => window.dispatchEvent(new CustomEvent('moonglass-desktop', { detail })), detail);
const asked = (page) => page.evaluate(() => window.asked.splice(0));
const chrome = (page) =>
  page.evaluate(() => ({
    root: document.documentElement.hasAttribute('data-desktop-chrome'),
    frame: document.documentElement.dataset.desktopFrame ?? null,
    maximized: document.documentElement.hasAttribute('data-desktop-maximized'),
    buttons: [...document.querySelectorAll('.mg-window-button')].map((one) => ({ label: one.getAttribute('aria-label'), box: one.getBoundingClientRect().toJSON() })),
    edges: [...document.querySelectorAll('.mg-window-edge')].map((one) => one.dataset.edge),
    region: document.querySelector('.mg-topbar')?.hasAttribute('data-drag-region') ?? false,
    padLeft: getComputedStyle(document.querySelector('.mg-topbar')).paddingLeft,
  }));

try {
  const small = await browser.newPage({ viewport: { width: 400, height: 640 } });
  await small.addInitScript(windowSays, { frame: "page", platform: "windows", safeLeft: 0 });
  await small.goto(address + "/templates/?t=image-editor&keep=0");
  await small.waitForSelector(".mg-window-button");
  await small.evaluate(() => document.documentElement.style.setProperty("--mg-size", "1.5"));
  await small.waitForSelector(".tpl-menu-all");
  const controls = (await chrome(small)).buttons;
  said(controls.length === 3 && controls.every(({ box }) => box.left >= 0 && box.right <= 400), "all three desktop buttons fit at 400 px and 150%");
  await small.close();
  // A browser: the bar is the bar, and nothing more.
  const plain = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  await plain.goto(`${address}/?still`);
  await plain.waitForSelector('.mg-topbar');
  const inBrowser = await chrome(plain);
  said(!inBrowser.root && inBrowser.buttons.length === 0 && inBrowser.edges.length === 0 && !(await plain.$('.mg-window-slot')), 'in a browser nothing of the desktop is drawn, set or listened for');
  said(inBrowser.region, 'the bar is marked as the window’s drag region, which a browser ignores');
  await plain.close();

  // The window, opened with the system's title bar: the bar claims the top, then the window says it has.
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(windowSays, { frame: 'system', platform: 'windows', safeLeft: 0 });
  await page.goto(`${address}/?still`);
  await page.waitForSelector('.mg-topbar');
  await page.waitForTimeout(200);
  let first = await asked(page);
  let now = await chrome(page);
  said(first.some((one) => one?.chrome === true) && first.includes('state'), `the bar claims the window’s top and asks how the window is (${JSON.stringify(first)})`);
  said(now.root && now.frame === 'system' && now.buttons.length === 0 && now.edges.length === 0, 'until the window says it gave the top, the system’s bar stands and nothing is drawn');
  await tell(page, { frame: 'page', maximized: false, fullscreen: false, focused: true, safe: { top: 0, left: 0, right: 0 } });
  now = await chrome(page);
  const close = now.buttons.at(-1)?.box;
  const top = await page.locator('.mg-topbar').boundingBox();
  said(now.buttons.map((one) => one.label).join() === 'Minimise,Maximise,Close', `the three buttons are drawn (${now.buttons.map((one) => one.label).join(', ')})`);
  said(close && Math.abs(close.right - 1440) < 0.5 && Math.abs(close.top - top.y) < 0.5 && Math.abs(close.height - top.height) < 0.5, `close ends the bar flush with the window's right side, as tall as the bar (${close?.right}, ${close?.top}, ${close?.height})`);
  const fits = await page.evaluate(() => [...document.querySelectorAll('.mg-topbar > *')].every((one) => one.getBoundingClientRect().right <= window.innerWidth + 0.5));
  said(fits, 'everything of the bar stays inside the window beside the buttons');
  said(now.edges.length === 8, `eight edges and corners to resize by (${now.edges.join(' ')})`);
  await pictures.look(page, 'desktop-chrome', { clip: { x: 840, y: 0, width: 600, height: 60 }, mask: ['.mg-topbar .mg-spark', '.mg-transport'] });

  // The buttons, the bar and the edges ask the window.
  await page.click('.mg-window-button[aria-label="Maximise"]');
  await page.click('.mg-window-button[aria-label="Minimise"]');
  const bar = await page.locator('.mg-topbar').boundingBox();
  const search = await page.locator('.mg-search').boundingBox();
  const brand = await page.locator('.mg-brand').boundingBox();
  // An empty part of the bar: just past the brand's name, where nothing is pressed for itself.
  const emptyX = brand.x + brand.width + 6;
  await page.mouse.move(emptyX, bar.y + bar.height / 2);
  await page.mouse.down();
  await page.mouse.up();
  await page.mouse.dblclick(emptyX, bar.y + bar.height / 2);
  await page.mouse.click(search.x + 10, search.y + search.height / 2);
  await page.keyboard.press('Escape');
  const edge = await page.locator('.mg-window-edge[data-edge="se"]').boundingBox();
  await page.mouse.move(edge.x + edge.width / 2, edge.y + edge.height / 2);
  await page.mouse.down();
  await page.mouse.up();
  const pressed = (await asked(page)).map((one) => JSON.stringify(one));
  said(pressed.join() === '"maximize","minimize","drag","drag","maximize",{"resize":"se"}', `maximise, minimise, a press on the bar, a double press, a press on its search (nothing), the corner (${pressed.join(' ')})`);

  // The window's buttons are no stops of the page's Tab: round the whole page, from nowhere until it comes round again.
  await page.evaluate(() => document.activeElement?.blur());
  const stops = [];
  for (let i = 0; i < 400; i += 1) {
    await page.keyboard.press('Tab');
    const at = await page.evaluate(() => {
      const one = document.activeElement;
      if (!one || one === document.body) return null;
      window.tabbed ??= new Set();
      if (window.tabbed.has(one)) return 'again';
      window.tabbed.add(one);
      return one.closest('.mg-window-buttons') ? 'window' : 'page';
    });
    if (at === 'again' || (at === null && stops.length > 5)) break;
    if (at) stops.push(at);
  }
  said(stops.length > 10 && !stops.includes('window'), `Tab round the page (${stops.length} stops) never lands on the window's buttons`);
  await page.focus('.mg-search');
  const before = await page.evaluate(() => document.activeElement?.className);
  await page.click('.mg-window-button[aria-label="Maximise"]');
  const kept = await page.evaluate(() => document.activeElement?.className);
  said(before === kept && (await asked(page)).includes('maximize'), `a window button pressed leaves the keyboard where it was (${kept})`);
  for (const [name, ask] of [['Minimise the window', 'minimize'], ['Maximise or restore the window', 'maximize'], ['Close the window', 'close']]) {
    await page.keyboard.press('Control+k');
    await page.waitForSelector('.mg-palette-field');
    await page.keyboard.type(name);
    await page.waitForFunction((name) => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === name, name, { timeout: 5000 });
    await page.keyboard.press('Enter');
    const told = await page.waitForFunction((ask) => window.asked.includes(ask), ask, { timeout: 5000 }).then(() => true, () => false);
    await page.waitForSelector('.mg-palette:not([data-presence="leaving"])', { state: 'detached', timeout: 5000 });
    said(told, `the palette's "${name}" asks the window (${JSON.stringify(await asked(page))})`);
  }

  // Maximised: Restore in Maximise's place, and no edges.
  await tell(page, { maximized: true });
  now = await chrome(page);
  said(now.maximized && now.buttons[1]?.label === 'Restore' && now.edges.length === 0, `maximised, the middle button restores and the edges go (${now.buttons.map((one) => one.label).join(', ')})`);
  await tell(page, { frame: 'system' });
  now = await chrome(page);
  said(now.frame === 'system' && now.buttons.length === 0, 'the top given back to the system, the buttons go');
  said(errors.length === 0, `no errors (${errors.join('; ')})`);
  await page.close();

  // macOS: the system's buttons stay in their corner, and the bar leaves them their room.
  const mac = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  await mac.addInitScript(windowSays, { frame: 'overlay', platform: 'macos', safeLeft: 78 });
  await mac.goto(`${address}/?still`);
  await mac.waitForSelector('.mg-topbar');
  await mac.waitForTimeout(200);
  now = await chrome(mac);
  said(now.buttons.length === 0 && now.edges.length === 0 && now.padLeft === '82px', `on macOS no buttons or edges are drawn, and the bar starts past the system’s buttons (${now.padLeft})`);
  await mac.close();

  // What the window adds to the page: links out of the app, full screen, a file saved.
  const added = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  await added.addInitScript(windowSays, { frame: 'system', platform: 'linux', safeLeft: 0 });
  await added.addInitScript({ content: readFileSync(new URL('../desktop/src/page.js', import.meta.url), 'utf8') });
  await added.addInitScript({ content: readFileSync(new URL('../desktop/src/frames.js', import.meta.url), 'utf8') });
  await added.goto(`${address}/?still`);
  await added.waitForSelector('.mg-topbar');
  await added.evaluate(() => {
    const box = document.createElement('div');
    box.id = 'links';
    box.style.cssText = 'position:fixed;inset:80px auto auto 80px;z-index:99999;background:#222;padding:20px;display:grid;gap:8px';
    box.innerHTML = '<a id="out" href="https://example.com/a?b=1#c">Out</a><a id="tab" target="_blank" href="https://example.com/tab">Tab</a><a id="file" href="file:///etc/hosts">File</a><a id="own" href="#here">Own</a><a id="taken" href="https://example.com/taken">Taken</a><button id="opens">Opens</button><iframe id="frame" width="200" height="60"></iframe>';
    document.body.append(box);
    document.querySelector('#taken').onclick = (event) => event.preventDefault();
    document.querySelector('#opens').onclick = () => window.open('https://example.com/opened');
    document.querySelector('#frame').srcdoc = '<a id="inner" href="http://127.0.0.1:9/">In a frame</a>';
  });
  const handed = async () => (await asked(added)).filter((one) => one?.outside).map((one) => one.outside);
  await handed();
  await added.click('#out');
  await added.focus('#tab');
  await added.keyboard.press('Enter');
  await added.click('#opens');
  const byPress = await handed();
  said(byPress.join() === 'https://example.com/a?b=1#c,https://example.com/tab,https://example.com/opened', `a link out of the app pressed, or a window opened by a press, is handed to the system (${byPress.join('; ')})`);
  await added.click('#own');
  await added.click('#taken');
  await added.frameLocator('#frame').locator('#inner').click({ noWaitAfter: true });
  // By itself: once no press is still being answered. Waited for in the page, since what a check runs there counts as a press.
  const by = await added.evaluate(
    () =>
      new Promise((done) => {
        const every = setInterval(() => {
          if (navigator.userActivation.isActive) return;
          clearInterval(every);
          done(String(window.open('https://example.com/by-itself')));
        }, 50);
      }),
  );
  const byItself = await handed();
  const still = new URL(added.url()).origin === new URL(address).origin;
  said(byItself.length === 0 && still && by === 'null', `the app's own link, one the page answers itself, a page in a frame and a window opened with no press hand nothing (${byItself.join('; ') || 'nothing'})`);
  // A page in a sandboxed frame, and one in a frame of its own, may call no other machine; the app's page keeps what it has.
  const calls = await added.evaluate(
    () =>
      new Promise((done) => {
        const heard = [];
        const ask = "let how; try { new RTCPeerConnection(); how = 'made' } catch { how = typeof RTCPeerConnection }";
        addEventListener('message', (event) => event.data?.calls && (heard.push(event.data.calls), heard.length === 2 && done([...heard.sort(), typeof RTCPeerConnection])));
        const one = document.createElement('iframe');
        one.sandbox = 'allow-scripts';
        one.srcdoc = `<script>${ask}; top.postMessage({ calls: 'frame ' + how }, '*'); const f = document.createElement('iframe'); f.srcdoc = "<script>${ask.replaceAll('"', '&quot;')}; top.postMessage({ calls: 'frame in it ' + how }, '*')</" + "script>"; document.documentElement.append(f);</` + 'script>';
        document.body.append(one);
        setTimeout(() => done(heard), 5000);
      }),
  );
  said(calls.join() === 'frame in it undefined,frame undefined,function', `a page in a frame, and in a frame within it, makes no peer connection, and the app's page may (${calls.join(', ')})`);
  // Nor does a frame it makes and uses in the same turn, before that frame has loaded anything: in one that shares the
  // page's origin, where its window can be reached at once.
  const turn = await added.evaluate(
    () =>
      new Promise((done) => {
        addEventListener('message', (event) => Array.isArray(event.data?.turn) && done(event.data.turn));
        const one = document.createElement('iframe');
        const script = () => {
          const made = (write) => {
            const frame = document.createElement('iframe');
            if (write) frame.srcdoc = '<p>x</p>';
            document.documentElement.append(frame);
            return frame;
          };
          const evaluated = () => {
            try {
              return typeof made().contentWindow.eval('RTCPeerConnection');
            } catch (error) {
              return error.name;
            }
          };
          const written = made();
          written.contentDocument.open();
          written.contentDocument.write('<script>window.kept = typeof RTCPeerConnection</' + 'script>');
          written.contentDocument.close();
          parent.postMessage({ turn: [typeof made().contentWindow.RTCPeerConnection, typeof made(true).contentWindow.RTCPeerConnection, evaluated(), written.contentWindow.kept] }, '*');
        };
        one.srcdoc = `<script>(${script.toString().replaceAll('</script', '<\\/script')})()</` + 'script>';
        document.body.append(one);
        setTimeout(() => done(['no answer']), 5000);
      }),
  );
  said(turn.join() === 'undefined,undefined,ReferenceError,undefined', `nor does a frame it makes and uses in the same turn: plain, written into, by its own eval, by document.write (${turn.join(', ')})`);
  const note = () => added.evaluate(() => { const one = document.querySelector('.mg-window-note'); const at = one?.getBoundingClientRect(); return one ? { words: one.textContent, over: one.matches(':popover-open'), inside: at.width > 0 && at.bottom <= innerHeight && at.left >= 0 } : null; });
  await added.evaluate(() => window.dispatchEvent(new CustomEvent('moonglass-saved', { detail: { name: 'plan.csv', saved: true } })));
  const savedNote = await note();
  await added.evaluate(() => window.dispatchEvent(new CustomEvent('moonglass-saved', { detail: { name: 'plan.csv', saved: false } })));
  const failedNote = await note();
  said(savedNote?.words === 'Saved plan.csv in Downloads' && failedNote?.words === 'plan.csv could not be saved' && savedNote.inside, `a file saved is said, and one that could not be (${savedNote?.words}; ${failedNote?.words})`);
  // Where the system's dialog asked where it goes (moonglass-156): the folder chosen, or that it stayed where it was saved.
  await added.evaluate(() => window.dispatchEvent(new CustomEvent('moonglass-saved', { detail: { name: 'plan.csv', saved: true, folder: 'Plans 2027', missed: false } })));
  const chosenNote = await note();
  await added.evaluate(() => window.dispatchEvent(new CustomEvent('moonglass-saved', { detail: { name: 'plan.csv', saved: true, folder: 'Downloads', missed: true } })));
  const missedNote = await note();
  said(chosenNote?.words === 'Saved plan.csv in Plans 2027' && missedNote?.words === 'plan.csv could not be put there, so it is in Downloads', `a file put where the person said is said with its folder, and one that could not be put there where it is (${chosenNote?.words}; ${missedNote?.words})`);
  await added.evaluate(() => (document.querySelector('#opens').onclick = () => document.querySelector('#frame').requestFullscreen()));
  await added.click('#opens');
  await added.waitForFunction(() => document.fullscreenElement && /full screen/.test(document.querySelector('.mg-window-note')?.textContent ?? ''), null, { timeout: 5000 }).catch(() => {});
  const full = await note();
  await added.evaluate(() => document.exitFullscreen());
  const gone = await added.waitForFunction(() => !document.querySelector('.mg-window-note'), null, { timeout: 5000 }).then(() => true, () => false);
  said(full?.words === 'Press Esc to leave full screen' && full.over && gone, `full screen says over what fills it how to leave it, and the line goes with it (${JSON.stringify(full)})`);
  await added.close();
} finally {
  await browser.close();
}
process.exit(end('desktop'));
