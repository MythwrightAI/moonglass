// Run with node test/adapter.mjs. Both origins are fulfilled locally without a server.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { launch } from '../src/check/browser.mjs';

const bundle = await build({ entryPoints: ['src/gpu/adapter.ts'], bundle: true, globalName: 'kit', write: false });
for (const webgpu of [true, false]) {
  const browser = await launch({ webgpu });
  try {
    const page = await browser.newPage();
    await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: '<body></body>' }));
    for (const origin of webgpu ? ['http://127.0.0.1'] : ['http://127.0.0.1', 'http://insecure.test']) {
      await page.goto(origin);
      await page.addScriptTag({ content: bundle.outputFiles[0].text });
      const { exposed, answer } = await page.evaluate(async () => ({
        exposed: !!navigator.gpu, answer: await kit.gpuAdapterInfo(),
      }));
      console.log(webgpu ? 'WEBGPU_FLAGS' : 'No flags', origin, { exposed, answer });
      if (webgpu) {
        assert.equal(answer.vendor, 'google');
        assert.equal(answer.architecture, 'swiftshader');
        assert.equal(answer.isFallbackAdapter, true);
        assert.ok(answer.limits.maxTextureDimension2D > 0);
      } else {
        // Some Chromium versions expose the API on loopback even when they offer no adapter.
        if (origin === 'http://insecure.test') assert.equal(exposed, false);
        assert.equal(answer.miss.kind, exposed ? 'no-adapter' : 'no-api');
      }
    }
  } finally {
    await browser.close();
  }
}
