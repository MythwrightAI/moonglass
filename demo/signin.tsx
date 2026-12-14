// The demo's Sign in (Alt+Shift+F): the page anyone sees with no session. Said first, how a one-time
// link is had; a link pasted into the bar that was spent already, refused in a sentence; signing in with an email and a
// password, or registering with an invitation, answered by a stand-in server a moment later.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { SignIn } from '../src/preact/index.ts';

/** The stand-in server: one account and one invitation, each answered after a short while, as a server would. */
const later = <T,>(value: T) => new Promise<T>((done) => setTimeout(() => done(value), 120));

function SignInPage({ app }: { app: MoonGlass }) {
  const [refused, setRefused] = useState<string | null>(null);
  return (
    <SignIn
      title="Vehicle Factory"
      waysHeight={24}
      mark={
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
          <path d="M4 16 L8 9 H16 L20 16 Z M4 16 H20 V19 H4 Z" />
        </svg>
      }
      beside={<span class="demo-signin-where">this machine</span>}
      intro={
        <p>
          To begin, run <code>factory open</code> in a terminal on this machine: it opens this page signed in.
        </p>
      }
      refused={refused}
      onAddress={() => {
        if (location.hash.startsWith('#once=')) setRefused('That link has been used already. Run the command again for a new one.');
      }}
      ways={[
        {
          id: 'in',
          label: 'Sign in',
          said: 'Or sign in with an email and a password.',
          submit: 'Sign in',
          fields: [
            { name: 'email', label: 'Email', type: 'email', autocomplete: 'username' },
            { name: 'password', label: 'Password', type: 'password', autocomplete: 'current-password' },
          ],
        },
        {
          id: 'register',
          label: 'Register',
          said: 'Or register with an invitation from the owner.',
          submit: 'Create account',
          fields: [
            { name: 'email', label: 'Email', type: 'email', autocomplete: 'username' },
            { name: 'name', label: 'Name', autocomplete: 'name' },
            { name: 'password', label: 'Password', type: 'password', autocomplete: 'new-password', minLength: 8 },
            { name: 'invite', label: 'Invitation code' },
          ],
        },
      ]}
      onSubmit={async (way, values) => {
        if (way === 'register') {
          if (values.invite !== 'INV-1') return later('That invitation has been used or has run out. Ask the owner for another.');
          return later(void app.toasts.add(`Welcome, ${values.name}`));
        }
        if (values.email !== 'owner@example.org' || values.password !== 'correct horse') return later('That email and password do not match an account here.');
        return later(void app.toasts.add('Signed in'));
      }}
    />
  );
}

/** Registers the Sign in. */
export function addSignIn(app: MoonGlass): void {
  app.views.add({ id: 'signin', title: 'Sign in', glyph: 'person', home: 'main', body: { kind: 'custom', component: () => <SignInPage app={app} /> } });
}
