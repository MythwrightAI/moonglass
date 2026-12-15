# Adding an extension

This guide is for an agent asked to add a service to an app built on moon glass ("add Google Drive to this app").
An extension is one folder, one module. It adds things to the app only through the app's registries, and it stays
off until the person turns it on. Google Drive is the worked example below. The next service (Dropbox, OneDrive,
S3) is a copy of that pattern, and the last section lists what changes for each.

Decision [0006](decisions/0006-extensions-through-the-registries.md) says why it works this way. The code is in
`src/core/extensions.ts` (the mechanism), `src/core/files.ts` (file sources) and `src/extensions/google-drive/` (the
example).

## What an extension is

```ts
export interface Extension {
  id: string;          // 'google-drive': every id it registers is this, or begins with it and a dot
  name: string;        // 'Google Drive'
  summary: string;     // one sentence, shown before the person turns it on
  needs: {
    origins?: string[];        // every origin it reaches, its scripts' too; nothing else gets through
    asks?: Ask[];              // what the person gives: a client id, a key (secret: true is never written down)
    permissions?: Permission[]; // 'files.read' to add a file source, 'files.write' to save to it
  };
  turnOn(on: TurnedOn): void | Promise<void>;
}
```

`turnOn` is given `on`, and `on` is the only way to add anything:

| `on.` | adds | taken away when it is turned off |
|---|---|---|
| `command({ id, name, run, paletteOnly? })` | a command (the palette shows it) | yes |
| `keys([{ keys, command, context }])` | bindings in the `package` layer, so the person's own still win | yes |
| `view({ id, title, body })` | a view (and its `view.open.<id>` command) | yes, its open tab too |
| `setting({ id, name, init, choices?, hint? })` | a setting, drawn by `ExtensionsView` while it is on | yes (the value the person chose is kept) |
| `fileSource(source)` | a place files are opened from and saved to | yes |
| `whenOff(fn)` | anything else to undo: a token given back, a timer stopped | runs |
| `fetch(url, init)` | `fetch`, held to `needs.origins`, refused once it is off | |
| `script(src)` | a `<script>` from one of `needs.origins`, loaded once | removed |
| `given(askId)`, `value(settingId)` | what the person gave, and a setting's value now | |

If `turnOn` throws, everything it had added is taken away again, and the error is shown to the person as a sentence.
moon glass never reaches a network by itself. Only an extension that is on reaches anything, and only the origins
it listed.

The app offers an extension and does nothing more:

```ts
app.extensions.available.add(googleDrive());
app.extensions.useStore(storageStore(localStorage, 'my-app-extensions')); // keep what was given, secrets left out
void app.extensions.restore();                                            // turn on again those that were on
```

and shows `<ExtensionsView app={app} />` in a view (each extension, what it needs, a field for each thing it asks,
Turn on and Turn off, and its settings; with none offered, `empty`, the app's words or what it draws) and `<FilesView app={app} onOpen={...} />` where files are opened.

## A file source

```ts
export interface FileSource {
  id: string;                    // 'google-drive'
  name: string;                  // 'Google Drive'
  ready?(): string | null;       // null when usable, else a sentence: 'Connect Google Drive first: …'
  connect?(): Promise<void>;     // signs in; run from a press, since it may open a window
  listen?(heard): () => void;    // tells FilesView it connected or was signed out
  list(folder?: string): Promise<FileEntry[]>;           // entries with folder: true are listed into
  pick?(accept?: string[]): Promise<FileEntry | null>;   // the service's own picker, if it has one
  open(entry: FileEntry): Promise<{ entry; content: Blob }>;
  save?(saving: Saving): Promise<FileEntry | null>;      // over saving.entry, or new (saving.folder)
}
```

The built-in source is `local` ("This computer", `src/core/localfiles.ts`). It uses the browser's File System
Access API where the browser offers it, and an `<input type="file">` and a download elsewhere. An app never needs to
know which source a file came from: `app.fileSources.get(entry.source)` saves it back.

## The steps

1. **Make the folder** `src/extensions/<id>/` (in an app, wherever its own code lives) with:
   - `index.ts`: the `Extension`: `needs`, and `turnOn` registering what it adds. Take options for where the
     service's API lives and where tokens come from, so a test can point both at stand-ins.
   - `<service>.ts`: the file source (or whatever it adds) over the service's documented REST API with
     `on.fetch`. Make every refusal a sentence that says what to do next.
   - `identity.ts`, if the service signs in with OAuth: the browser's token flow, loaded through `on.script` only
     when the person connects. The token stays in memory and is never written down.
2. **Say what it needs.** List every origin. Ask for the client id or key the person supplies. Never put one in the
   repository, and never ship a default. A browser app has no client secret, so never ask for one: use the
   service's token flow, or PKCE without a secret. Mark keys and passwords `secret: true`.
3. **Name everything under its id**: `google-drive.connect`, `google-drive.scope`. A name that is not under the id,
   or that is already taken, is refused.
4. **Give every command keys, or mark it `paletteOnly`** (decision 0005). The browser checks hold the demo to
   `app.unreachable()` being empty.
5. **Test it without the network.** Write a stand-in server that answers only the endpoints the extension calls
   (`test/standin-drive.ts` is about 120 lines). Turn the extension on in a `MoonGlass` with
   `{ api: standIn.url, tokens: standInTokens }`, and use `app.extensions.useFetch` to record every address it
   fetched (`test/google-drive.test.ts`). For the page, route the service's origins to the stand-in in the browser
   check, and refuse every other request (`test/extensions.mjs`).
6. **Offer it** in the app (`app.extensions.available.add(...)`) and run `./check`, then `./serve` and
   `node test/extensions.mjs`.

## The checklist

- [ ] One folder, with `index.ts` exporting a function that returns the `Extension`.
- [ ] `needs.origins` lists every origin it reaches, its sign-in library's too.
- [ ] `needs.asks` asks for what the person supplies. A check on each catches a value pasted wrong, with a sentence.
- [ ] No client id, key or token in the repository. Tokens are kept in memory only.
- [ ] `needs.permissions` has `files.read` for a file source, and `files.write` only if it saves.
- [ ] Every id is under the extension's id. Every command has keys or is `paletteOnly`.
- [ ] Nothing is loaded or fetched until the person turns it on and connects.
- [ ] Turned off, nothing of it is left: a test says so (the registries, the dock, the token given back).
- [ ] The unit tests run against a stand-in server, and the browser check refuses every request that would leave
      the machine.
- [ ] Errors are sentences that say what to do next.

## Worked example: Google Drive

`src/extensions/google-drive/`, in three files.

**`index.ts`** declares it:

```ts
needs: {
  origins: ['https://www.googleapis.com', 'https://accounts.google.com'],
  permissions: ['files.read', 'files.write'],
  asks: [{ id: 'clientId', label: 'an OAuth client id', hint: "make one in Google Cloud's console …",
           check: (v) => /^[\w-]+\.apps\.googleusercontent\.com$/.test(v) ? null : 'An OAuth client id ends in …' }],
},
turnOn(on) {
  on.setting({ id: 'google-drive.scope', name: 'Google Drive: what it may see', init: 'drive.file', choices: ['drive.file', 'drive'] });
  const tokens = gisTokens(on, on.given('clientId'), () => SCOPES[on.value('google-drive.scope')]);
  const source = driveSource({ api: 'https://www.googleapis.com', fetch: (url, init) => on.fetch(url, init), tokens });
  on.fileSource(source);
  on.command({ id: 'google-drive.connect', name: 'Google Drive: connect', paletteOnly: true, run: () => void source.connect() });
  on.command({ id: 'google-drive.disconnect', name: 'Google Drive: disconnect', paletteOnly: true, run: () => void source.disconnect() });
  on.whenOff(() => void source.disconnect());
}
```

**`identity.ts`** handles sign-in with Google Identity Services' token model. `on.script('https://accounts.google.com/gsi/client')`
loads it at the first connect. Then `google.accounts.oauth2.initTokenClient({ client_id, scope, callback })` and
`requestAccessToken()` open Google's window, and the callback receives `access_token` and `expires_in` (about an
hour). Disconnecting calls `google.accounts.oauth2.revoke(token)`.

**`drive.ts`** is the file source, four calls of Drive's REST API v3, each with `Authorization: Bearer <token>`:

| does | request |
|---|---|
| list a folder | `GET /drive/v3/files?q='<folder>' in parents and trashed = false&fields=nextPageToken,files(id,name,mimeType,size,modifiedTime)&orderBy=folder,name&pageSize=100`, following `nextPageToken` |
| open | `GET /drive/v3/files/<id>?alt=media` |
| save over | `PATCH /upload/drive/v3/files/<id>?uploadType=media` with the content |
| save new | `POST /upload/drive/v3/files?uploadType=multipart`, a `multipart/related` body: the JSON metadata (`name`, `mimeType`, `parents`), then the content |

A 401 forgets the token and asks the person to connect again. Google's own documents
(`application/vnd.google-apps.*`) are refused with a sentence, because Drive exports them rather than handing them
over as files.

**What the person does once:** in Google Cloud's console, they turn on the Google Drive API for a project and make
an OAuth client of the *Web application* kind, with the app's address among its authorised JavaScript origins. For
the demo, they open it at `http://localhost:7791` and add that address, because Google takes plain `http` only for
`localhost`. They paste the client id into Extensions, Google Drive, and turn it on. Then they open Files, choose
Google Drive and press Connect.

**Scopes:** the default, `drive.file`, sees only the files this app made or the person opened with it, so a new
connection lists only those. `drive` sees every file, and Google reviews an app that asks for it before the app is
public. The setting chooses between them. A Picker, which would let the person hand over any file under
`drive.file`, needs an API key as well, and is left out.

**Tests:** `test/standin-drive.ts` answers those four calls on `127.0.0.1`. `test/google-drive.test.ts` turns the
extension on against it with stand-in tokens and checks listing, folders, opening, both saves, the refusals, the
sign-out on 401, turning off and the token given back, and that nothing was fetched anywhere else.
`test/extensions.mjs` does the same in the demo through its Extensions and Files views.

## The next one

Copy `src/extensions/google-drive/` to `src/extensions/<service>/`, and change:

- **`index.ts`:** the id, name and summary; `needs.origins` (the API's and the sign-in's); `asks` (Dropbox: an
  app key; OneDrive: an application (client) id from Entra; S3: a bucket, a region, and either a pre-signed URL
  service or keys marked `secret: true`); its settings (a root folder, a scope).
- **`identity.ts`:** the token flow. Dropbox and OneDrive both use OAuth 2 with PKCE in the browser (no library
  needed: open the authorise URL, then exchange the code at the token endpoint with `on.fetch`). Microsoft also
  offers MSAL.js, loaded through `on.script` as GIS is. S3 has no sign-in: it signs requests (SigV4) or uses URLs a
  server pre-signed.
- **`<service>.ts`:** the four calls. Dropbox: `POST /2/files/list_folder` (and `/continue`),
  `POST content.dropboxapi.com/2/files/download`, `/2/files/upload` (`mode: overwrite` to save over). OneDrive
  (Microsoft Graph): `GET /me/drive/items/<id>/children`, `GET …/content`, `PUT …/content`. S3: `GET ?list-type=2`,
  `GET /<key>`, `PUT /<key>`.
- **The stand-in:** answer the same calls in a copy of `test/standin-drive.ts`, and route the new origins to it in
  the browser check.

What does not change: `FileSource`, `on.*`, `ExtensionsView`, `FilesView`, how it is kept and restored, and the
checklist.
