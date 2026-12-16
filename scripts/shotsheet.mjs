#!/usr/bin/env node
// Every shot that has changed, beside its baseline, six a sheet: what is looked at before any is accepted. A check that
// finds a change leaves the new shot in `test/out/`, and takes it away once the shot matches again, so what is there is
// what has changed.
//
//   node scripts/shotsheet.mjs [name …]     all there are, or those named: writes test/out/sheets/1.png, 2.png …

import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASELINES, OUT } from '../src/check/baseline.mjs';
import { launch } from '../src/check/browser.mjs';

const given = process.argv.slice(2);
const names = (existsSync(OUT) ? readdirSync(OUT) : []).filter((one) => one.endsWith('.new.png')).map((one) => one.slice(0, -'.new.png'.length)).filter((one) => !given.length || given.includes(one)).sort();
if (!names.length) {
  console.log('No shot has changed: test/out/ holds no .new.png.');
  process.exit(0);
}
const picture = (path) => (existsSync(path) ? `<img src="data:image/png;base64,${readFileSync(path).toString('base64')}">` : '<p>None: it is a new shot.</p>');
const pair = (name) => `<section><h2>${name.replace(/[<&]/g, '')}</h2><div><figure>its baseline${picture(join(BASELINES, `${name}.png`))}</figure><figure>as it is now${picture(join(OUT, `${name}.new.png`))}</figure></div></section>`;

const sheets = join(OUT, 'sheets');
mkdirSync(sheets, { recursive: true });
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 2940, height: 1000 } });
for (let n = 0; n * 6 < names.length; n += 1) {
  const some = names.slice(n * 6, n * 6 + 6);
  await page.setContent(`<style>body{margin:12px;background:#667;color:#fff;font:14px sans-serif}h2{margin:16px 0 4px;font-size:16px}div{display:flex;gap:12px;align-items:flex-start}figure{margin:0}img{display:block;max-width:1440px}</style>${some.map(pair).join('')}`);
  await page.screenshot({ path: join(sheets, `${n + 1}.png`), fullPage: true });
  console.log(`test/out/sheets/${n + 1}.png: ${some.join(', ')}`);
}
await browser.close();
