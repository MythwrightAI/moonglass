// A sign-in page (moonglass-10): what anyone sees with no session, a page of its own and not a dialog over one. Its head
// is the app's mark, name and where it is; then what is said first (the way a one-time link is had); a refusal of the
// app's, such as a link already spent, as a sentence; then the ways in the app offers (signing in, registering with an
// invitation), chosen by a Segmented, each a few fields and its button. The kit holds no authority: it hands what was
// written to the app, which asks its server, and draws the app's answer, a sentence where it refuses.
//
//   <SignIn title="Shop" mark={<Mark />} intro={<p>To begin, open the link the command line gives you.</p>}
//     ways={[{ id: 'in', label: 'Sign in', submit: 'Sign in', fields: [{ name: 'email', label: 'Email', type: 'email' }, …] }]}
//     onSubmit={(way, values) => api.signIn(values).then(() => undefined, (error) => error.message)} />

import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { focusLater } from '../core/keyboard.ts';
import { Field } from './fields.tsx';
import { Segmented } from './tabstrip.tsx';

/** A field a way in asks for. */
export interface SignInField {
  /** Its name, the key of its value handed to the app. */
  name: string;
  label: string;
  type?: 'text' | 'email' | 'password';
  /** What the browser fills it with (`username`, `current-password`, `new-password`, `name`). */
  autocomplete?: string;
  /** To be filled before the way is sent; by default true. */
  required?: boolean;
  /** The fewest characters it takes, said by the browser before it is sent. */
  minLength?: number;
}

/** A way in the app offers: signing in, registering with an invitation. */
export interface SignInWay {
  id: string;
  /** Its name in the Segmented that chooses it. */
  label: string;
  /** What is said of it beside the Segmented ("Or sign in with an email and a password."). */
  said?: ComponentChildren;
  fields: readonly SignInField[];
  /** Its button's words. */
  submit: string;
}

export interface SignInProps {
  /** The app's name, as the head's title. */
  title: ComponentChildren;
  /** The app's mark before its name. */
  mark?: ComponentChildren;
  /** What stands after its name: which installation this is. */
  beside?: ComponentChildren;
  /** What is said first: how a one-time link that signs in is had. */
  intro?: ComponentChildren;
  /** A refusal of the app's, as a sentence (a one-time link already spent); none where there is none. */
  refused?: string | null;
  ways: readonly SignInWay[];
  /** The way chosen first; by default the first. */
  way?: string;
  /**
   * What was written, handed to the app: nothing where it let them in (it goes on itself), a sentence where it
   * refused, drawn under the fields; a promise of either while it asks.
   */
  onSubmit: (way: string, values: Readonly<Record<string, string>>) => Promise<string | void> | string | void;
  /** Told the address's `#` changed while it shows: a one-time link pasted into the bar of this very page. */
  onAddress?: () => void;
  /** The button's words while the app is asked; by default "One moment". */
  waiting?: string;
  /** What the page is called to whoever hears it read out; by default "Sign in". */
  label?: string;
  /** The ways' choices' height in pixels, the row 6 px taller (gap 204: Mythwright's pills, 24 in 30); the token's by default. */
  waysHeight?: number;
}

/**
 * A sign-in page: the app's head, what is said first, a refusal, and its ways in, each answered by the app.
 * @panel
 * @also login, log in, password, account, signup
 */
export function SignIn({ title, mark, beside, intro, refused, ways, way: first, onSubmit, onAddress, waiting = 'One moment', label = 'Sign in', waysHeight }: SignInProps): JSX.Element {
  const [way, setWay] = useState(first ?? ways[0]?.id ?? '');
  const [values, setValues] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const shown = ways.find((one) => one.id === way) ?? ways[0];
  // The keyboard goes to the first field as the page is drawn, unless it went somewhere chosen meanwhile.
  useEffect(() => focusLater(() => form.current?.querySelector<HTMLInputElement>('input') ?? null), []);
  useEffect(() => {
    if (!onAddress) return;
    const heard = () => onAddress();
    window.addEventListener('hashchange', heard);
    return () => window.removeEventListener('hashchange', heard);
  }, [onAddress]);
  // Answers come back to a page that may have gone meanwhile (the app let them in and drew another).
  const live = useRef(true);
  useEffect(() => () => void (live.current = false), []);

  const send = async (event: Event) => {
    event.preventDefault();
    if (!shown || busy) return;
    const given = Object.fromEntries(shown.fields.map((one) => [one.name, values[one.name] ?? '']));
    setBusy(true);
    setProblem('');
    let said: string | void = undefined;
    try {
      said = await onSubmit(shown.id, given);
    } catch (error) {
      said = error instanceof Error ? error.message : String(error);
    }
    if (!live.current) return;
    setBusy(false);
    if (typeof said === 'string' && said) setProblem(said);
  };

  return (
    <div class="mg-signin">
      <section class="mg-signin-box" aria-label={label}>
        <div class="mg-signin-head">
          {mark && (
            <span class="mg-signin-mark" aria-hidden="true">
              {mark}
            </span>
          )}
          <h1 class="mg-signin-title">{title}</h1>
          {beside}
        </div>
        {intro && <div class="mg-signin-intro">{intro}</div>}
        {refused && (
          <p class="mg-signin-refused" role="alert">
            {refused}
          </p>
        )}
        {(ways.length > 1 || shown?.said) && (
          <div class="mg-signin-ways">
            <p class="mg-signin-said">{shown?.said}</p>
            {ways.length > 1 && (
              <Segmented
                label="How to come in"
                options={ways.map((one) => one.id)}
                names={Object.fromEntries(ways.map((one) => [one.id, one.label]))}
                value={shown?.id ?? ''}
                {...(waysHeight ? { height: waysHeight } : {})}
                onChange={(next) => {
                  setWay(next);
                  setProblem('');
                }}
              />
            )}
          </div>
        )}
        {shown && (
          <form ref={form} class="mg-signin-form" onSubmit={(event) => void send(event)} aria-label={shown.label}>
            {shown.fields.map((one) => {
              const common = {
                class: 'mg-input',
                spellcheck: false,
                name: one.name,
                autocomplete: one.autocomplete,
                required: one.required ?? true,
                minLength: one.minLength,
                value: values[one.name] ?? '',
                onInput: (event: Event) => {
                  const value = (event.currentTarget as HTMLInputElement).value;
                  setValues((was) => ({ ...was, [one.name]: value }));
                },
              };
              // Each kind its own element: Preact's types take a type as one word, never a union of them.
              return (
                <Field key={`${shown.id}:${one.name}`} label={one.label}>
                  {one.type === 'password' ? <input type="password" {...common} /> : one.type === 'email' ? <input type="email" {...common} /> : <input type="text" {...common} />}
                </Field>
              );
            })}
            {problem && (
              <p class="mg-signin-problem" role="alert">
                {problem}
              </p>
            )}
            <button class="mg-control mg-button primary mg-signin-send" type="submit" disabled={busy} aria-busy={busy || undefined}>
              {busy ? waiting : shown.submit}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
