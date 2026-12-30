import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { join, resolve } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { inspect } from 'node:util';
import { modules } from '../../src/check/browser.mjs';

const see = value => process.send({ last: inspect(value, { breakLength: Infinity, maxStringLength: 500 }).slice(0, 1000) });

async function wait(name, read, matches = Boolean, ms = 5000) {
  if (!Number.isInteger(ms) || ms < 1 || ms > 2147483647) throw Error('Give the wait a positive limit in milliseconds.');
  let timer;
  let stopped = false;
  let last = 'no reading yet';
  see(name + ': ' + last);
  async function poll() {
    for (let n = 0; !stopped; n++) {
      const value = await read(n);
      if (stopped) return;
      last = inspect(value, { breakLength: Infinity }).slice(0, 500);
      see(name + ': ' + last);
      if (await matches(value)) return value;
      await pause(40);
    }
  }
  try {
    return await Promise.race([poll(), new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error(`Wait for ${name} expired after ${ms} ms, last reading ${last}`)), ms);
    })]);
  } finally {
    stopped = true;
    clearTimeout(timer);
  }
}

async function play({ file, endpoint, data, html, replies }) {
  const pageBytes = readFileSync(html);
  const requests = [];
  let fault;
  const server = createServer(async (request, response) => {
    if (request.url.split('?', 1)[0] === '/') return response.writeHead(200, { 'Content-Type': 'text/html' }).end(pageBytes);
    if (request.url !== '/agent' || request.method !== 'POST') return response.writeHead(404).end();
    try {
      let body = '';
      for await (const chunk of request.setEncoding('utf8')) body += chunk;
      requests.push(body);
      if (!replies.length) throw Error('Add a reply for agent request ' + requests.length);
      response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(replies.shift()));
    } catch (error) {
      fault = error;
      response.writeHead(500).end(error.message);
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}/`;
  see('opening ' + url);
  const { chromium } = await import(pathToFileURL(join(modules, 'playwright-core/index.mjs')).href);
  const browser = await chromium.connect(endpoint);
  const page = await browser.newPage({ serviceWorkers: 'block' });
  page.setDefaultTimeout(5000);
  page.on('pageerror', error => { fault = error; see(error.message); });
  await page.context().route('**/*', route => route.request().url().startsWith(url) ? route.continue() : route.abort());
  await page.goto(url);
  see(await page.locator('body').innerText());
  const { default: check } = await import(pathToFileURL(resolve(file)).href);
  await check({ page, url, data, requests, wait, see });
  if (fault) throw fault;
  await browser.close();
}

process.once('message', async options => {
  let problem = '';
  try { await play(options); }
  catch (error) { problem = error?.message || String(error) || 'play failed'; }
  process.send({ problem }, () => process.exit(problem ? 1 : 0));
});
