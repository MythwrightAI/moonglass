// The Simulation template (moonglass-17), in a headless Chromium: the sample station at step 0, played by Space and
// paused, stepped by . and back by , to the same measures, to the end and the start by End and Home, a parameter
// changed beginning the run again and one that does not fit refused in a sentence, another seed by N and the same seed
// playing the same run, the measures' figures and chart following, the Run menu by the keys, no frame asked at rest,
// options given (parameters kept or said), and a host's page playing it by its messages: stepped back, a seed and a
// parameter given, its run said beside the state. Its shots `template-simulation`
// and `template-simulation-flat`.
//
//   node test/simulation.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { framesAsked, launch, reporter, unreachable } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const browser = await launch();
const { said, end } = reporter();
const pictures = baselines('simulation', said);
const look = (page, name) => pictures.look(page, name, { canvases: false, mask: ['.tpl-said'] });
const stepOf = (page) => page.evaluate(() => Number(document.querySelector('[data-sim-stage]').dataset.step));
const figure = (page, name) => page.evaluate((name) => document.querySelector(`[data-sim-measures] [data-measure="${name}"] .sim-figure-value`).firstChild.textContent, name);
const atStep = (page, step) => page.waitForFunction((step) => document.querySelector('[data-sim-stage]')?.dataset.step === String(step), step, { timeout: 5000 });

async function open(options) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/templates/?t=simulation&keep=0${options ? `&options=${encodeURIComponent(JSON.stringify(options))}` : ''}`);
  await page.waitForSelector('[data-sim-stage]');
  await page.evaluate(() => document.activeElement?.blur());
  return { page, errors };
}

try {
  const { page, errors } = await open();
  const begun = await page.evaluate(() => ({
    step: document.querySelector('[data-sim-step]').textContent,
    bays: document.querySelectorAll('.sim-bay').length,
    figures: [...document.querySelectorAll('[data-sim-measures] .sim-figure')].map((one) => one.dataset.measure).join(','),
    params: [...document.querySelectorAll('[data-sim-params] [data-field]')].map((one) => one.dataset.field).join(','),
  }));
  said(begun.step === 'Step 120 of 400' && begun.bays === 2 && begun.figures === 'Waiting,Busy,Served,Wait' && begun.params === 'Arrivals,Service,Bays,seed,length', `it opens at ${begun.step} with the station's ${begun.bays} bays, its measures (${begun.figures}) and its parameters (${begun.params})`);
  await look(page, 'template-simulation');

  await page.keyboard.press('Home');
  await atStep(page, 0);

  // Played and paused by Space; stepped and stepped back, to the same measures.
  await page.keyboard.press('Space');
  await page.waitForFunction(() => Number(document.querySelector('[data-sim-stage]').dataset.step) >= 10, null, { timeout: 5000 });
  await page.keyboard.press('Space');
  const paused = await stepOf(page);
  await page.waitForFunction(() => document.querySelector('.mg-transport [aria-pressed], .mg-transport button') !== null);
  const still = await framesAsked(page, 600);
  const stillAt = await stepOf(page);
  said(paused >= 10 && stillAt === paused && still.asked === 0, `Space plays it (to step ${paused}) and pauses it, after which it stays and asks for no frame`);
  const served = await figure(page, 'Served');
  await page.keyboard.press('.');
  await atStep(page, paused + 1);
  const ahead = await figure(page, 'Waiting');
  await page.keyboard.press(',');
  await atStep(page, paused);
  await page.keyboard.press('.');
  await atStep(page, paused + 1);
  const again = await figure(page, 'Waiting');
  said(ahead === again && (await figure(page, 'Served')) >= served, `. steps it on and , back, replayed from the start to the same measures (Waiting ${ahead} both times)`);
  await page.keyboard.press('End');
  await atStep(page, 400);
  const points = await page.evaluate(() => document.querySelectorAll('[data-sim-measures] svg path, [data-sim-measures] svg polyline').length);
  await page.keyboard.press('Home');
  await atStep(page, 0);
  said(points > 0, `End runs it to step 400 with the chart drawn (${points} lines), Home back to the start`);

  // The same seed plays the same run; another seed by N plays another.
  await page.keyboard.press('End');
  await atStep(page, 400);
  const first = await figure(page, 'Served');
  await page.keyboard.press('n');
  await page.waitForSelector('.sim-stage-seed:text-is("Seed 2")');
  await page.keyboard.press('End');
  await atStep(page, 400);
  const second = await figure(page, 'Served');
  await page.fill('[data-sim-params] [data-field="seed"] input', '1');
  await page.press('[data-sim-params] [data-field="seed"] input', 'Enter');
  await page.waitForSelector('.sim-stage-seed:text-is("Seed 1")');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('End');
  await atStep(page, 400);
  const replayed = await figure(page, 'Served');
  said(first === replayed && first !== second, `seed 1 serves ${first} cars by step 400 each time it is played, seed 2 ${second}`);

  // A parameter changed begins the run again; one that does not fit is refused in a sentence.
  await page.fill('[data-sim-params] [data-field="Bays"] input', '3');
  await page.press('[data-sim-params] [data-field="Bays"] input', 'Enter');
  await page.waitForFunction(() => document.querySelectorAll('.sim-bay').length === 3);
  const restarted = await stepOf(page);
  await page.fill('[data-sim-params] [data-field="Bays"] input', '9');
  await page.press('[data-sim-params] [data-field="Bays"] input', 'Enter');
  await page.waitForSelector('[data-sim-params] .mg-inspect-wrong:text-is("Bays is from 1 to 6.")');
  await page.press('[data-sim-params] [data-field="Bays"] input', 'Escape');
  const kept = await page.evaluate(() => document.querySelectorAll('.sim-bay').length);
  said(restarted === 0 && kept === 3, 'a parameter changed begins the run again with it (3 bays); 9 bays is refused in a sentence and Esc keeps the 3');

  // The Run menu by the keys, every command keyed, a panel's key.
  await page.evaluate(() => document.activeElement?.blur());
  await page.click('.tpl-menu-name:has-text("Run")');
  await page.waitForSelector('.tpl-menu-list [role^="menuitem"]');
  const items = await page.locator('.tpl-menu-list [role^="menuitem"]').count();
  await page.keyboard.press('Escape');
  await page.waitForSelector('.tpl-menu-list', { state: 'detached' });
  const missing = await unreachable(page);
  said(items >= 6 && missing.length === 0, `the Run menu lists ${items} commands, Esc closes it, and every command has keys (${missing.join(', ') || 'none missing'})`);
  const tier = await page.evaluate(() => document.documentElement.dataset.tier);
  await page.keyboard.press('Alt+t');
  await page.waitForFunction(() => document.documentElement.dataset.tier === 'flat');
  said(tier === 'reduced', `Alt+T moves the look from ${tier} to flat`);
  await page.keyboard.press('Home');
  await atStep(page, 0);
  await page.waitForSelector('.tpl-said', { state: 'detached', timeout: 5000 }).catch(() => {});
  await look(page, 'template-simulation-flat');
  said(errors.length === 0, `the page threw nothing (${errors.join(' | ') || 'none'})`);
  await page.close();

  // Options: parameters kept where they fit and said where not; the speeds and length given.
  const chosen = await open({ params: { Bays: 4, Arrivals: 3 }, steps: 50, at: 0, charts: ['Waiting'] });
  await chosen.page.waitForSelector('.tpl-said');
  const told = await chosen.page.evaluate(() => document.querySelector('.tpl-said')?.textContent ?? '');
  const shape = await chosen.page.evaluate(() => [document.querySelectorAll('.sim-bay').length, document.querySelector('[data-sim-step]').textContent]);
  said(shape[0] === 4 && shape[1] === 'Step 0 of 50' && /Arrivals is from 0 to 1\./.test(told), `options given: 4 bays and 50 steps kept, Arrivals of 3 said ("${told}")`);
  await chosen.page.close();

  // A host's page plays it by its messages.
  const host = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  await host.goto(`${address}/`);
  await host.evaluate((src) => {
    window.heardSim = [];
    window.addEventListener('message', (event) => event.data?.host === 'sim' && window.heardSim.push(event.data.state));
    document.body.innerHTML = '';
    const frame = document.createElement('iframe');
    frame.id = 'sim';
    frame.style.cssText = 'width:1100px;height:700px';
    frame.src = src;
    document.body.append(frame);
  }, `${address}/templates/?t=simulation&keep=0&options=${encodeURIComponent(JSON.stringify({ word: 'host', at: 0 }))}`);
  await host.waitForFunction(() => window.heardSim.length > 0, null, { timeout: 10000 });
  const hello = await host.evaluate(() => window.heardSim.at(-1));
  await host.evaluate(() => document.getElementById('sim').contentWindow.postMessage({ host: 'sim', do: 'step' }, '*'));
  await host.waitForFunction(() => window.heardSim.at(-1)?.at > 0, null, { timeout: 5000 });
  const stepped = await host.evaluate(() => window.heardSim.at(-1));
  // A run of the contract is said beside the state: a step back comes to the same measures, a seed and a parameter begin it again.
  const ask = (said) => host.evaluate((said) => document.getElementById('sim').contentWindow.postMessage({ host: 'sim', ...said }, '*'), said);
  const heardRun = (test) => host.waitForFunction(test, null, { timeout: 5000 }).then(() => host.evaluate(() => window.heardSim.at(-1).run));
  await ask({ do: 'step' });
  await heardRun(() => window.heardSim.at(-1)?.run?.at === 2);
  await ask({ do: 'back' });
  const back = await heardRun(() => window.heardSim.at(-1)?.run?.at === 1);
  await ask({ do: 'seed', value: 9 });
  const seeded = await heardRun(() => window.heardSim.at(-1)?.run?.seed === 9);
  await ask({ do: 'set', name: 'Bays', to: 3 });
  const set = await heardRun(() => window.heardSim.at(-1)?.run?.values?.Bays === 3);
  said(
    JSON.stringify(back.measures) === JSON.stringify(stepped.run.measures) && stepped.run.length === 400 && seeded.at === 0 && set.at === 0 && set.seed === 9 && set.params.some((one) => one.name === 'Bays'),
    `a host steps its run back to the same measures (${JSON.stringify(back.measures)}), gives it seed ${seeded.seed} and sets Bays to ${set.values.Bays}, each begun again at step ${set.at}`,
  );
  await ask({ do: 'restart' });
  await host.waitForFunction(() => window.heardSim.at(-1)?.at === 0, null, { timeout: 5000 });
  said(hello.playing === false && hello.at === 0 && stepped.at > 0 && Array.isArray(stepped.speeds), `a host's page is told how it stands (at ${hello.at}), steps it by a message (at ${stepped.at.toFixed(4)}) and takes it back to its start`);
  await host.close();
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('simulation'));
