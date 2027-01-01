// Two questions an app asks in a line of its own code (moonglass-171): a name or some words, and whether it is sure. Each is
// the kit's dialog over the page, the keyboard in it and given back after, and answers as it is closed: by its button or
// Enter, or by Esc, Cancel or a press beside it, which is no.
//
//   const name = await askWords({ title: 'Rename the recipe', label: 'Name', value: was, does: 'Rename' });
//   if (await askSure({ title: 'Remove this recipe?', says: 'Its three coats go with it.', does: 'Remove', danger: true })) …
//   if (await askSure({ title: 'Delete this recipe?', says: 'It cannot be brought back.', does: 'Delete for good', forever: true })) …

import { render } from 'preact';
import { useState } from 'preact/hooks';
import { Dialog } from './dialog.tsx';
import { Field } from './fields.tsx';

export interface SureAsk {
  /** The question. */
  title: string;
  /** What follows from yes, in a sentence or two. */
  says?: string;
  /** What the button that says yes says: what it does (`Remove`), and not Yes. */
  does?: string;
  /** It takes something away: its button is `mg-button danger`, plain at rest and in the error ink pointed at or with the keyboard (decision 0190). */
  danger?: boolean;
  /** What it takes away cannot be had back: its button is red with white words (`mg-button danger filled`, decision 0197), the keyboard begins on the other, and that one says Keep it unless `cancel` says otherwise. */
  forever?: boolean;
  cancel?: string;
}

export interface WordsAsk {
  title: string;
  says?: string;
  /** The box's label. */
  label: string;
  /** What stands in it to begin with, chosen so that typing writes over it. */
  value?: string;
  placeholder?: string;
  does?: string;
  cancel?: string;
  /** Why these words will not do, in a sentence, or null: said under the box as it is sent, and it stays open. Empty ones never do. */
  refuse?: (words: string) => string | null;
}

/** Draws a question on the page's body until it is answered, and takes it away once it has left. */
export function asked<T>(none: T, draw: (open: boolean, answer: (value: T) => void) => preact.ComponentChild): Promise<T> {
  return new Promise((done) => {
    const box = document.createElement('div');
    box.className = 'mg-asked';
    document.body.append(box);
    let over = false;
    const show = (open: boolean) => render(draw(open, answer), box);
    const answer = (value: T) => {
      if (over) return;
      over = true;
      show(false);
      done(value ?? none);
      // It leaves softly, and is taken away after; one asked the while is drawn over it.
      setTimeout(() => (render(null, box), box.remove()), 600);
    };
    show(true);
  });
}

/**
 * Asks whether the person is sure, in a dialog: true only for its button or Enter. `forever` is for what cannot be had back:
 * the keyboard begins on Keep it.
 * @part
 * @also confirm, are you sure, confirm before removing, confirm before replacing, remove this, cannot be undone, yes or no
 * @use if (await askSure({ title: 'Remove this recipe?', says: 'Its three coats go with it.', does: 'Remove', danger: true })) remove();
 */
export function askSure({ title, says, does = 'OK', danger = false, forever = false, cancel = forever ? 'Keep it' : 'Cancel' }: SureAsk): Promise<boolean> {
  return asked(false, (open, answer) => (
    <Dialog
      open={open}
      look="plain"
      label={title}
      onClose={() => answer(false)}
      footer={
        <>
          <button type="button" class="mg-control mg-button" data-autofocus={forever || undefined} onClick={() => answer(false)}>
            {cancel}
          </button>
          <button type="button" class={`mg-control mg-button ${forever ? 'danger filled' : danger ? 'danger' : 'primary'}`} data-autofocus={!forever || undefined} onClick={() => answer(true)}>
            {does}
          </button>
        </>
      }
    >
      {says && <p class="mg-asked-says">{says}</p>}
    </Dialog>
  ));
}

function Words({ open, answer, ask }: { open: boolean; answer: (words: string | null) => void; ask: WordsAsk }) {
  const [words, setWords] = useState(ask.value ?? '');
  const [problem, setProblem] = useState<string | null>(null);
  const send = () => {
    const now = words.trim();
    const why = now ? (ask.refuse?.(now) ?? null) : 'Write something, or Cancel.';
    if (why) return setProblem(why);
    answer(now);
  };
  return (
    <Dialog
      open={open}
      look="plain"
      label={ask.title}
      onClose={() => answer(null)}
      footer={
        <>
          <button type="button" class="mg-control mg-button" onClick={() => answer(null)}>
            {ask.cancel ?? 'Cancel'}
          </button>
          <button type="button" class="mg-control mg-button primary" onClick={send}>
            {ask.does ?? 'OK'}
          </button>
        </>
      }
    >
      {ask.says && <p class="mg-asked-says">{ask.says}</p>}
      <Field label={ask.label} problem={problem ?? undefined}>
        <input
          spellcheck={false}
          class="mg-input"
          data-autofocus
          value={words}
          placeholder={ask.placeholder}
          onFocus={(event) => event.currentTarget.select()}
          onInput={(event) => (setWords(event.currentTarget.value), setProblem(null))}
          onKeyDown={(event) => event.key === 'Enter' && !event.isComposing && (event.preventDefault(), send())}
        />
      </Field>
    </Dialog>
  );
}

/**
 * Asks for a name or a few words, in a dialog: what was written, trimmed, or null where the person called it off.
 * @part
 * @also prompt, rename, ask for a name in a dialog, name a new thing, write a name
 * @use const name = await askWords({ title: 'Rename the recipe', label: 'Name', value: recipe.name, does: 'Rename', refuse: (name) => (taken(name) ? 'There is one called that.' : null) });
 *   if (name) rename(name);
 */
export function askWords(ask: WordsAsk): Promise<string | null> {
  return asked<string | null>(null, (open, answer) => <Words open={open} answer={answer} ask={ask} />);
}
