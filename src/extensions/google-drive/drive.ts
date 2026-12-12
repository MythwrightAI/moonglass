// Google Drive as a file source, over Drive's REST API v3 (https://developers.google.com/drive/api/reference/rest/v3/files)
// with `fetch`: files.list to list a folder, files.get with alt=media to open, a multipart files.create to make a new
// file, and a media files.update to save over one. Four calls; nothing else of Google's is used.

import type { FileEntry, FileSource, Saving } from '../../core/files.ts';
import type { Token, TokenSource } from './identity.ts';

export const DRIVE_API = 'https://www.googleapis.com';
const FIELDS = 'id,name,mimeType,size,modifiedTime';
const FOLDER = 'application/vnd.google-apps.folder';
/** Google's own documents (Docs, Sheets, Slides) are exported, not downloaded: this source does not open them. */
const NATIVE = 'application/vnd.google-apps.';

interface DriveFile {
  id: string;
  name: string;
  mimeType?: string;
  size?: string;
  modifiedTime?: string;
}

export interface DriveOptions {
  /** Where the API is: Google's, or a stand-in in a test. */
  api: string;
  /** The extension's `fetch`, held to its origins. */
  fetch: (input: string, init?: RequestInit) => Promise<Response>;
  tokens: TokenSource;
}

export interface DriveSource extends FileSource {
  /** Gives the token back to Google and forgets it. */
  disconnect(): Promise<void>;
}

/** The `google-drive` file source. */
export function driveSource({ api, fetch, tokens }: DriveOptions): DriveSource {
  let token: Token | null = null;
  const heard = new Set<() => void>();
  const changed = () => heard.forEach((one) => one());
  const live = () => (token && token.expires > Date.now() + 30_000 ? token : null);
  const entryOf = (file: DriveFile): FileEntry => ({
    id: file.id,
    name: file.name,
    source: 'google-drive',
    type: file.mimeType,
    size: file.size === undefined ? undefined : Number(file.size),
    modified: file.modifiedTime,
    folder: file.mimeType === FOLDER || undefined,
  });

  /** One call of the API, with the token; what Google says when it refuses is made a sentence. */
  const call = async (doing: string, path: string, init: RequestInit = {}): Promise<Response> => {
    const now = live();
    if (!now) throw new Error(`Connect Google Drive first, to ${doing}.`);
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${now.value}`);
    const response = await fetch(`${api}${path}`, { ...init, headers });
    if (response.ok) return response;
    if (response.status === 401) {
      token = null;
      changed();
      throw new Error(`Google Drive signed this app out, so it could not ${doing}: connect again.`);
    }
    const said = await response
      .json()
      .then((body: { error?: { message?: string } }) => body.error?.message)
      .catch(() => undefined);
    throw new Error(`Google Drive would not ${doing} (${response.status}${said ? `: ${said}` : ''}).`);
  };

  return {
    id: 'google-drive',
    name: 'Google Drive',
    ready: () => (live() ? null : token ? 'The Google Drive connection ran out: connect again.' : 'Connect Google Drive first: Google asks you to sign in and allow this app.'),
    listen(one) {
      heard.add(one);
      return () => heard.delete(one);
    },
    async connect() {
      token = await tokens.request();
      changed();
    },
    async disconnect() {
      const was = token;
      token = null;
      changed();
      if (was) await tokens.revoke(was).catch(() => {});
    },
    async list(folder = 'root') {
      const found: FileEntry[] = [];
      let page: string | undefined;
      do {
        const query = new URLSearchParams({
          q: `'${folder.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}' in parents and trashed = false`,
          fields: `nextPageToken,files(${FIELDS})`,
          orderBy: 'folder,name',
          pageSize: '100',
          spaces: 'drive',
        });
        if (page) query.set('pageToken', page);
        const body = (await (await call('list the files', `/drive/v3/files?${query}`)).json()) as { files?: DriveFile[]; nextPageToken?: string };
        found.push(...(body.files ?? []).map(entryOf));
        page = body.nextPageToken;
      } while (page && found.length < 1000);
      return found;
    },
    async open(entry) {
      if (entry.folder) throw new Error(`"${entry.name}" is a folder: list it to see what is in it.`);
      if (entry.type?.startsWith(NATIVE)) throw new Error(`"${entry.name}" is one of Google's own documents, which Drive exports rather than hands over as a file: open it in Google Drive, or download it as a file there first.`);
      const response = await call(`open "${entry.name}"`, `/drive/v3/files/${encodeURIComponent(entry.id)}?alt=media`);
      const content = await response.blob();
      return { entry, content: entry.type && content.type !== entry.type ? new Blob([content], { type: entry.type }) : content };
    },
    async save(saving: Saving) {
      if (saving.entry?.source === 'google-drive') {
        const response = await call(`save "${saving.name}"`, `/upload/drive/v3/files/${encodeURIComponent(saving.entry.id)}?uploadType=media&fields=${FIELDS}`, {
          method: 'PATCH',
          headers: { 'Content-Type': saving.type },
          body: saving.content,
        });
        return entryOf((await response.json()) as DriveFile);
      }
      const boundary = `moonglass-${Math.random().toString(36).slice(2)}`;
      const metadata = { name: saving.name, mimeType: saving.type, ...(saving.folder ? { parents: [saving.folder] } : {}) };
      const body = new Blob([
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`,
        `--${boundary}\r\nContent-Type: ${saving.type}\r\n\r\n`,
        saving.content,
        `\r\n--${boundary}--`,
      ]);
      const response = await call(`save "${saving.name}"`, `/upload/drive/v3/files?uploadType=multipart&fields=${FIELDS}`, {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
        body,
      });
      return entryOf((await response.json()) as DriveFile);
    },
  };
}
