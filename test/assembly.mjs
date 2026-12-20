// Render the same loop in both parts without adding a demo panel.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { launch } from '../src/check/browser.mjs';

const loop = `.text
    li   t0, 10       # count down
loop:
    addi t0, t0, -1   ; step
    bnez t0, loop     // repeat
    ret`;
const bundle = await build({
  bundle: true, write: false,
  stdin: { resolveDir: process.cwd(), contents: `
    import { h, render } from 'preact';
    import { CodeView } from './src/preact/code.tsx';
    import { Prose } from './src/preact/prose.tsx';
    render(h(CodeView, { text: ${JSON.stringify(loop)}, lang: 'asm', label: 'RISC-V' }), document.querySelector('section'));
    render(h(Prose, { source: ${JSON.stringify('```asm\n' + loop + '\n```')} }), document.querySelector('article'));
  ` },
});
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 810, height: 280 }, deviceScaleFactor: 2 });
  await page.setContent('<main><section></section><article></article></main>');
  await page.addStyleTag({ path: 'dist/demo.css' });
  await page.addStyleTag({ content: 'main {display:grid;grid-template-columns:1fr 1fr;gap:20px;padding:20px;background:var(--mg-bg)}' });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  for (const theme of ['dark', 'light']) {
    await page.evaluate(light => document.documentElement.toggleAttribute('data-light', light), theme === 'light');
    const colours = await page.evaluate(() => ['instruction', 'register', 'label', 'number', 'comment', 'keyword'].map(kind =>
      ['section', 'article'].map(part => getComputedStyle(document.querySelector(part + ' .mg-tok-' + kind)).color)));
    for (const [view, prose] of colours) assert.equal(view, prose);
    assert.equal(new Set(colours.flat()).size, colours.length);
    await page.locator('main').screenshot({ path: 'test/out/asm-' + theme + '.png' });
    console.log(theme, colours.map(([ink]) => ink));
  }
} finally {
  await browser.close();
}
