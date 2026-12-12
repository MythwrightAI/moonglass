// Google Identity Services' token flow (https://developers.google.com/identity/oauth2/web/guides/use-token-model):
// the library is loaded only when the person connects, from accounts.google.com, which the extension says it needs.
// It opens Google's own window, where the person signs in and allows the scope; the app gets an access token that
// lasts about an hour, kept in memory and never written down. No client secret: a browser app has none.

import type { TurnedOn } from '../../core/extensions.ts';

export const IDENTITY_ORIGIN = 'https://accounts.google.com';
export const IDENTITY_SCRIPT = `${IDENTITY_ORIGIN}/gsi/client`;

export interface Token {
  value: string;
  /** When it stops working, in milliseconds since the epoch. */
  expires: number;
}

/** Where tokens come from: Google's flow in a browser, a stand-in in a test. */
export interface TokenSource {
  request(): Promise<Token>;
  revoke(token: Token): Promise<void>;
}

// As much of the library's surface as is used.
interface TokenResponse {
  access_token?: string;
  expires_in?: number | string;
  error?: string;
  error_description?: string;
}
interface Gis {
  accounts: {
    oauth2: {
      initTokenClient(config: {
        client_id: string;
        scope: string;
        callback: (response: TokenResponse) => void;
        error_callback?: (error: { type: string; message?: string }) => void;
      }): { requestAccessToken(options?: { prompt?: string }): void };
      revoke(token: string, done?: () => void): void;
    };
  };
}

/** Tokens from Google Identity Services for `clientId` and `scope`; the library is loaded at the first request. */
export function gisTokens(on: TurnedOn, clientId: string, scope: () => string): TokenSource {
  const gis = async (): Promise<Gis> => {
    await on.script(IDENTITY_SCRIPT);
    const found = (globalThis as { google?: Gis }).google;
    if (!found?.accounts?.oauth2) throw new Error('Google Identity Services loaded but offered no oauth2: reload the page and connect again.');
    return found;
  };
  return {
    async request() {
      const { accounts } = await gis();
      return new Promise<Token>((done, fail) => {
        const client = accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: scope(),
          callback: (response) => {
            if (response.error || !response.access_token) {
              fail(new Error(`Google did not connect: ${response.error_description ?? response.error ?? 'no token came back'}. Try again, and allow the access asked for.`));
              return;
            }
            done({ value: response.access_token, expires: Date.now() + Number(response.expires_in ?? 3600) * 1000 });
          },
          error_callback: (error) =>
            fail(new Error(error.type === 'popup_closed' ? 'The Google window was closed before connecting: connect again and finish in that window.' : `Google did not connect (${error.type}): ${error.message ?? 'try again'}.`)),
        });
        client.requestAccessToken({ prompt: '' });
      });
    },
    async revoke(token) {
      const { accounts } = await gis();
      await new Promise<void>((done) => accounts.oauth2.revoke(token.value, done));
    },
  };
}
