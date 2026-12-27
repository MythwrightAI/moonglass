// The demo's line played by a page around it, in a headless Chromium: a stand-in host page frames the built demo
// with `?sim=<word>` and speaks the host protocol (src/core/simbridge.ts, decision 0007) to it: the state said as it
// loads, toggle, step, speed and seek each answered with the state, and a message in another word left alone.
//
//   node test/sim.mjs [address]     the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
// Any word does: it is the host's, given as data.
const WORD = 'host';
const browser = await launch();
const { said, end } = reporter();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  page.on('pageerror', (error) => said(false, `the page threw: ${error.message}`));
  await page.setContent(`<!doctype html><body style="margin:0"><iframe id="sim" src="${address}/?sim=${WORD}" style="width:1200px;height:780px;border:0"></iframe>
    <script>
      window.heard = [];
      const frame = document.getElementById('sim');
      addEventListener('message', (event) => event.source === frame.contentWindow && event.data && event.data.${WORD} === 'sim' && window.heard.push(event.data.state));
      window.tell = (message) => frame.contentWindow.postMessage(message, '*');
    </script></body>`);
  const heard = () => page.evaluate(() => window.heard.length);
  const last = () => page.evaluate(() => window.heard.at(-1));
  const answered = async (message) => {
    const before = await heard();
    await page.evaluate((one) => window.tell(one), message);
    await page.waitForFunction((count) => window.heard.length > count, before);
    return last();
  };

  await page.waitForFunction(() => window.heard.length > 0, null, { timeout: 30000 });
  const first = await last();
  said(typeof first.playing === 'boolean' && Array.isArray(first.speeds) && typeof first.at === 'number', `the framed line says its state as it loads (${JSON.stringify(first)})`);

  const hello = await answered({ [WORD]: 'sim' });
  said(typeof hello.speed === 'number', 'a hello is answered with the state');
  const paused = await answered({ [WORD]: 'sim', do: first.playing ? 'toggle' : 'pause' });
  said(paused.playing === false, 'toggle pauses it');
  const stepped = await answered({ [WORD]: 'sim', do: 'step' });
  said(stepped.playing === false && stepped.at >= paused.at, `step goes one on, paused (at ${paused.at} → ${stepped.at})`);
  const fast = await answered({ [WORD]: 'sim', do: 'speed', value: 3 });
  said(fast.speed === 3, `speed 3 sets it (${fast.speed})`);
  const sought = await answered({ [WORD]: 'sim', do: 'seek', value: 0 });
  said(sought.at === 0, `seek 0 goes back to the start (${sought.at})`);
  const unknown = await answered({ [WORD]: 'sim', do: 'dance' });
  said(unknown.playing === false, 'a do it does not know is answered all the same');
  const playing = await answered({ [WORD]: 'sim', do: 'play' });
  said(playing.playing === true, 'play plays it');
  await page.evaluate(() => window.tell({ other: 'sim', do: 'pause' }));
  const quiet = await page.evaluate(() => new Promise((done) => setTimeout(() => done(window.heard.at(-1)), 400)));
  said(quiet.playing === true, 'a message in another word is left alone');
  const count = await heard();
  const later = await page.evaluate(() => new Promise((done) => setTimeout(() => done(window.heard.length), 1000)));
  said(later > count && later - count <= 6, `playing, it says its state again by itself, a few times a second (${later - count} in 1 s)`);
} finally {
  await browser.close();
}
process.exit(end('sim'));
