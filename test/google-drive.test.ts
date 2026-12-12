// The Google Drive extension against a stand-in of Drive's API on this machine (standin-drive.ts), with a stand-in
// token source in place of Google Identity Services: nothing reaches Google.

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { MoonGlass } from '../src/core/app.ts';
import { dock, group } from '../src/core/dock.ts';
import { savingText, textOf } from '../src/core/files.ts';
import { googleDrive } from '../src/extensions/google-drive/index.ts';
import type { TokenSource } from '../src/extensions/google-drive/identity.ts';
import { standInDrive } from './standin-drive.ts';
import type { StandInDrive } from './standin-drive.ts';

let drive: StandInDrive;
before(async () => (drive = await standInDrive()));
after(() => drive.close());

const CLIENT = 'stand-in.apps.googleusercontent.com';
/** Every address the extension fetched, through the app's fetch. */
const fetched: string[] = [];

/** An app with the extension offered, its tokens from a stand-in that records what it was asked. */
function made(token = () => drive.token) {
  const asked: { clientId: string; scope: string }[] = [];
  const revoked: string[] = [];
  const tokens = (clientId: string, scope: () => string): TokenSource => ({
    request: async () => {
      asked.push({ clientId, scope: scope() });
      return { value: token(), expires: Date.now() + 3600_000 };
    },
    revoke: async (one) => void revoked.push(one.value),
  });
  const app = new MoonGlass(dock(group('main', [])));
  app.extensions.useFetch((input, init) => {
    fetched.push(String(input));
    return fetch(input, init);
  });
  app.extensions.available.add(googleDrive({ api: drive.url, tokens }));
  return { app, asked, revoked };
}

test('Google Drive says what it reaches and may do, and asks for an OAuth client id, refusing one that is not', async () => {
  const { app } = made();
  const extension = app.extensions.available.get('google-drive')!;
  assert.deepEqual(extension.needs.origins, [drive.url]);
  assert.deepEqual(extension.needs.permissions, ['files.read', 'files.write']);
  assert.deepEqual(googleDrive().needs.origins, ['https://www.googleapis.com', 'https://accounts.google.com'], 'with Google’s own sign-in, its origin is said too');
  await assert.rejects(app.extensions.turnOn('google-drive', {}), /Google Drive needs an OAuth client id before it can be turned on: make one in Google Cloud's console/);
  await assert.rejects(app.extensions.turnOn('google-drive', { clientId: '12345' }), /An OAuth client id ends in .apps.googleusercontent.com/);
  assert.equal(app.fileSources.has('google-drive'), false);
});

test('turned on, Drive is a file source that asks to be connected first, and connecting asks for the chosen scope with the client id given', async () => {
  const { app, asked } = made();
  const sent = drive.requests.length;
  await app.extensions.turnOn('google-drive', { clientId: CLIENT });
  const source = app.fileSources.get('google-drive')!;
  assert.equal(source.ready!(), 'Connect Google Drive first: Google asks you to sign in and allow this app.');
  await assert.rejects(source.list(), { message: 'Connect Google Drive first, to list the files.' });
  assert.equal(drive.requests.length, sent, 'nothing is sent before connecting');
  let told = 0;
  source.listen!(() => (told += 1));
  app.settingValues.set('google-drive.scope', 'drive');
  await source.connect!();
  assert.equal(source.ready!(), null);
  assert.equal(told, 1, 'whoever shows it is told it connected');
  assert.deepEqual(asked, [{ clientId: CLIENT, scope: 'https://www.googleapis.com/auth/drive' }]);
  assert.deepEqual(app.unreachable().filter((one) => one.id.startsWith('google-drive')), [], 'its commands are palette-only on purpose (decision 0005)');
});

test('it lists a folder with the token, folders first, and lists into a folder', async () => {
  const { app } = made();
  await app.extensions.turnOn('google-drive', { clientId: CLIENT });
  const source = app.fileSources.get('google-drive')!;
  await source.connect!();
  const top = await source.list();
  assert.deepEqual(top.map((one) => [one.name, Boolean(one.folder)]), [['Plans', true], ['Budget', false], ['notes.txt', false]]);
  const call = drive.requests.at(-1)!;
  assert.equal(call.authorization, `Bearer ${drive.token}`);
  assert.equal(new URL(call.path, drive.url).searchParams.get('q'), "'root' in parents and trashed = false");
  const plans = top.find((one) => one.folder)!;
  assert.deepEqual((await source.list(plans.id)).map((one) => one.name), ['layout.json']);
});

test('it opens a file, saves over it, and saves a new one into a folder, through the documented calls', async () => {
  const { app } = made();
  await app.extensions.turnOn('google-drive', { clientId: CLIENT });
  const source = app.fileSources.get('google-drive')!;
  await source.connect!();
  const notes = (await source.list()).find((one) => one.name === 'notes.txt')!;
  const opened = await source.open(notes);
  assert.equal(await textOf(opened), 'Line 1 needs a second welder.\n');
  assert.equal(opened.content.type, 'text/plain');
  assert.match(drive.requests.at(-1)!.path, new RegExp(`^/drive/v3/files/${notes.id}\\?alt=media$`));

  const saved = await source.save!(savingText('Line 1 has its second welder.\n', opened.entry));
  assert.equal(saved?.id, notes.id);
  assert.equal(drive.files.get(notes.id)!.content.toString(), 'Line 1 has its second welder.\n');
  assert.equal(drive.requests.at(-1)!.method, 'PATCH');

  const plans = (await source.list()).find((one) => one.folder)!;
  const made2 = await source.save!(savingText('{"stations":7}', { name: 'next.json', type: 'application/json', folder: plans.id }));
  assert.equal(made2?.name, 'next.json');
  assert.deepEqual(drive.files.get(made2!.id)!.parents, [plans.id]);
  assert.equal(drive.files.get(made2!.id)!.content.toString(), '{"stations":7}');
  assert.deepEqual((await source.list(plans.id)).map((one) => one.name), ['layout.json', 'next.json']);
});

test("Google's own documents and folders are not opened, each with a sentence saying what to do", async () => {
  const { app } = made();
  await app.extensions.turnOn('google-drive', { clientId: CLIENT });
  const source = app.fileSources.get('google-drive')!;
  await source.connect!();
  const top = await source.list();
  await assert.rejects(source.open(top.find((one) => one.name === 'Budget')!), /"Budget" is one of Google's own documents, which Drive exports rather than hands over as a file/);
  await assert.rejects(source.open(top.find((one) => one.name === 'Plans')!), { message: '"Plans" is a folder: list it to see what is in it.' });
});

test('a token Drive refuses signs the source out, and it asks to be connected again', async () => {
  const { app } = made(() => 'a-token-drive-refuses');
  await app.extensions.turnOn('google-drive', { clientId: CLIENT });
  const source = app.fileSources.get('google-drive')!;
  await source.connect!();
  await assert.rejects(source.list(), { message: 'Google Drive signed this app out, so it could not list the files: connect again.' });
  assert.match(source.ready!()!, /^Connect Google Drive first/);
});

test('turned off, Drive is gone from the file sources with its commands and setting, and its token is given back', async () => {
  const { app, revoked } = made();
  await app.extensions.turnOn('google-drive', { clientId: CLIENT });
  const source = app.fileSources.get('google-drive')!;
  await source.connect!();
  app.extensions.turnOff('google-drive');
  assert.deepEqual(app.fileSources.list().map((one) => one.id), ['local']);
  assert.equal(app.commands.has('google-drive.connect') || app.settings.has('google-drive.scope'), false);
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(revoked, [drive.token]);
  await assert.rejects(source.list(), /Connect Google Drive first/);
});

test('everything the extension fetched went to the stand-in, to the four calls it makes and nowhere else', () => {
  assert.ok(fetched.length > 5);
  assert.deepEqual(fetched.filter((one) => !one.startsWith(`${drive.url}/drive/v3/files`) && !one.startsWith(`${drive.url}/upload/drive/v3/files`)), []);
});
