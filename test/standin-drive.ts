// A stand-in for the few endpoints of Google Drive's REST API v3 that the Google Drive extension calls, on this machine
// only: files.list (by parent), files.get with alt=media, a multipart files.create and a media files.update. It
// checks the bearer token, keeps files in memory, and records every request, so a test holds the extension to the
// calls it makes. No real Google is reached by anything that uses it.

import { createServer } from 'node:http';
import type { IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface StandInFile {
  id: string;
  name: string;
  mimeType: string;
  parents: string[];
  content: Buffer;
  modifiedTime: string;
}

export interface StandInDrive {
  /** Where it answers: `http://127.0.0.1:<port>`. */
  url: string;
  token: string;
  files: Map<string, StandInFile>;
  /** Each request: its method, its path with the query, and its Authorization header. */
  requests: { method: string; path: string; authorization?: string }[];
  close(): Promise<void>;
}

const body = (request: IncomingMessage) =>
  new Promise<Buffer>((done) => {
    const parts: Buffer[] = [];
    request.on('data', (part: Buffer) => parts.push(part));
    request.on('end', () => done(Buffer.concat(parts)));
  });

const meta = (file: StandInFile) => ({ id: file.id, name: file.name, mimeType: file.mimeType, size: String(file.content.length), modifiedTime: file.modifiedTime });

/** The parts of a multipart/related body: each its headers' Content-Type and its bytes. */
function parts(raw: Buffer, boundary: string): { type: string; content: Buffer }[] {
  const text = raw.toString('latin1');
  return text
    .split(`--${boundary}`)
    .slice(1, -1)
    .map((part) => {
      const split = part.indexOf('\r\n\r\n');
      const head = part.slice(0, split);
      const content = part.slice(split + 4).replace(/\r\n$/, '');
      return { type: /content-type:\s*([^\r\n;]+)/i.exec(head)?.[1] ?? '', content: Buffer.from(content, 'latin1') };
    });
}

export async function standInDrive(token = 'standin-token'): Promise<StandInDrive> {
  const files = new Map<string, StandInFile>();
  const requests: StandInDrive['requests'] = [];
  let made = 0;
  const add = (name: string, mimeType: string, content: string, parents = ['root']) => {
    made += 1;
    const file = { id: `f${made}`, name, mimeType, parents, content: Buffer.from(content), modifiedTime: new Date(Date.UTC(2026, 11, 11, 12, made)).toISOString() };
    files.set(file.id, file);
    return file;
  };
  add('notes.txt', 'text/plain', 'Line 1 needs a second welder.\n');
  const plans = add('Plans', 'application/vnd.google-apps.folder', '');
  add('layout.json', 'application/json', '{"stations":6}', [plans.id]);
  add('Budget', 'application/vnd.google-apps.spreadsheet', '');

  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    requests.push({ method: request.method ?? '', path: url.pathname + url.search, authorization: request.headers.authorization });
    const answer = (status: number, json: unknown) => {
      response.writeHead(status, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      response.end(JSON.stringify(json));
    };
    if (request.method === 'OPTIONS') {
      response.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, PATCH' });
      return response.end();
    }
    if (request.headers.authorization !== `Bearer ${token}`) return answer(401, { error: { code: 401, message: 'Request had invalid authentication credentials.' } });
    const one = /^\/(upload\/)?drive\/v3\/files(?:\/([^/]+))?$/.exec(url.pathname);
    if (!one) return answer(404, { error: { code: 404, message: `Not found: ${url.pathname}` } });
    const [, upload, id] = one;
    const raw = await body(request);
    if (!upload && request.method === 'GET' && !id) {
      const parent = /^'((?:[^'\\]|\\.)*)' in parents and trashed = false$/.exec(url.searchParams.get('q') ?? '')?.[1];
      if (parent === undefined) return answer(400, { error: { code: 400, message: 'Invalid Value' } });
      const found = [...files.values()].filter((file) => file.parents.includes(parent));
      found.sort((a, b) => Number(b.mimeType.endsWith('folder')) - Number(a.mimeType.endsWith('folder')) || a.name.localeCompare(b.name));
      return answer(200, { files: found.map(meta) });
    }
    const file = id ? files.get(decodeURIComponent(id)) : undefined;
    if (id && !file) return answer(404, { error: { code: 404, message: `File not found: ${id}.` } });
    if (!upload && request.method === 'GET' && file && url.searchParams.get('alt') === 'media') {
      if (file.mimeType.startsWith('application/vnd.google-apps.')) return answer(403, { error: { code: 403, message: 'Only files with binary content can be downloaded.' } });
      response.writeHead(200, { 'Content-Type': file.mimeType, 'Access-Control-Allow-Origin': '*' });
      return response.end(file.content);
    }
    if (upload && request.method === 'PATCH' && file && url.searchParams.get('uploadType') === 'media') {
      file.content = raw;
      file.modifiedTime = new Date().toISOString();
      return answer(200, meta(file));
    }
    if (upload && request.method === 'POST' && !id && url.searchParams.get('uploadType') === 'multipart') {
      const boundary = /boundary=([^;]+)/.exec(request.headers['content-type'] ?? '')?.[1];
      const [head, media] = boundary ? parts(raw, boundary) : [];
      if (!head || !media || head.type !== 'application/json') return answer(400, { error: { code: 400, message: 'A multipart upload has its metadata, then its media.' } });
      const said = JSON.parse(head.content.toString('utf8')) as { name: string; mimeType?: string; parents?: string[] };
      return answer(200, meta(add(said.name, said.mimeType ?? media.type, media.content.toString('utf8'), said.parents ?? ['root'])));
    }
    return answer(400, { error: { code: 400, message: `The stand-in does not answer ${request.method} ${url.pathname}${url.search}.` } });
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    token,
    files,
    requests,
    close: () => new Promise<void>((done) => server.close(() => done())),
  };
}
