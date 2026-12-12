// The Google Drive extension: docs/extensions.md's worked example. It adds a file source over Drive, two commands
// (connect and disconnect, palette-only on purpose: each is a press made once) and one setting (how much of Drive it
// asks for). The person supplies their own OAuth client id; nothing of Google's is loaded until they connect.
//
//   app.extensions.available.add(googleDrive());

import type { Extension } from '../../core/extensions.ts';
import { DRIVE_API, driveSource } from './drive.ts';
import { gisTokens, IDENTITY_ORIGIN } from './identity.ts';
import type { TokenSource } from './identity.ts';

/** The scopes it may ask for: only the files this app made or the person opened with it, or every file. */
export const SCOPES = {
  'drive.file': 'https://www.googleapis.com/auth/drive.file',
  drive: 'https://www.googleapis.com/auth/drive',
} as const;

export interface GoogleDriveOptions {
  /** Where Drive's API is answered: Google's (the default), or a stand-in in a test. */
  api?: string;
  /** Where tokens come from: Google Identity Services (the default), or a stand-in in a test. */
  tokens?: (clientId: string, scope: () => string) => TokenSource;
}

export function googleDrive(options: GoogleDriveOptions = {}): Extension {
  const api = options.api ?? DRIVE_API;
  // Every origin it reaches, said up front; the identity library's only when it is the one used.
  const origins = [new URL(api).origin, ...(options.tokens ? [] : [IDENTITY_ORIGIN])];
  return {
    id: 'google-drive',
    name: 'Google Drive',
    summary: 'Open files from Google Drive and save them back, signed in with your own Google account.',
    needs: {
      origins,
      permissions: ['files.read', 'files.write'],
      asks: [
        {
          id: 'clientId',
          label: 'an OAuth client id',
          hint: "make one in Google Cloud's console (APIs & Services, Credentials, an OAuth client of the Web application kind, with this app's address among its authorised JavaScript origins) and turn on the Google Drive API for its project.",
          check: (value) => (/^[\w-]+\.apps\.googleusercontent\.com$/.test(value) ? null : 'An OAuth client id ends in .apps.googleusercontent.com: copy the whole of it from Credentials in Google Cloud\'s console.'),
        },
      ],
    },
    turnOn(on) {
      on.setting({
        id: 'google-drive.scope',
        name: 'Google Drive: what it may see',
        init: 'drive.file',
        choices: Object.keys(SCOPES),
        hint: 'drive.file: only files this app made or you opened with it. drive: every file (Google reviews apps that ask for it before they are public). Connect again after changing it.',
      });
      const scope = () => SCOPES[on.value<keyof typeof SCOPES>('google-drive.scope') ?? 'drive.file'];
      const clientId = on.given('clientId');
      const tokens = options.tokens ? options.tokens(clientId, scope) : gisTokens(on, clientId, scope);
      const source = driveSource({ api, fetch: (input, init) => on.fetch(input, init), tokens });
      on.fileSource(source);
      on.command({ id: 'google-drive.connect', name: 'Google Drive: connect', paletteOnly: true, run: () => void source.connect?.().catch((error: Error) => console.error(error.message)) });
      on.command({ id: 'google-drive.disconnect', name: 'Google Drive: disconnect', paletteOnly: true, run: () => void source.disconnect() });
      on.whenOff(() => void source.disconnect());
    },
  };
}
