// Keys drawn as caps (gap 142), as Mythwright draws a command's keys: each key of a press a cap of its own, a thin `+`
// between them, the presses of a sequence apart. The words are a person's (`keysOf` writes them: `Ctrl+Shift+P`, a
// sequence `G H`); what is heard for those who cannot see it says them as words.
//
//   <KeyCaps keys="Ctrl+K" />

import { Fragment } from 'preact';
import { capsOf } from '../core/commands.ts';

/**
 * A shortcut's keys drawn as caps.
 * @also keyboard shortcut, a command with its key shown, press this key
 */
export function KeyCaps({ keys }: { keys: string }) {
  const presses = capsOf(keys);
  return (
    <span class="mg-keycaps" aria-label={presses.map((caps) => caps.join(' ')).join(', then ')}>
      {presses.map((caps, nth) => (
        <span key={nth} class="mg-keycaps-press" aria-hidden="true">
          {caps.map((cap, at) => (
            <Fragment key={at}>
              {at > 0 && <span class="mg-keycaps-plus">+</span>}
              <kbd class="mg-keycap">{cap}</kbd>
            </Fragment>
          ))}
        </span>
      ))}
    </span>
  );
}

/** Alternative keyboard shortcuts for one command, with “or” between them. */
export function KeyChoices({ all }: { all: readonly string[] }) {
  if (!all.length) return null;
  return (
    <span class="mg-keychoices">
      {all.map((keys, at) => (
        <Fragment key={at}>
          {at > 0 && <span>or</span>}
          <KeyCaps keys={keys} />
        </Fragment>
      ))}
    </span>
  );
}
