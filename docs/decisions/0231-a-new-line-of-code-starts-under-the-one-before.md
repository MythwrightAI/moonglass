# 0231: A new line of code starts under the one before, where the app says a step

## Status

proposed

## Date

2026-12-30

## Context

`CodeView` (0087) left Enter and Backspace to the browser, so every space at the start of a line was typed by hand, and a
phone has no Tab key. MoonForge, where people write code on a phone, built it on its own side and asked for it in the kit.

## Decision

- **`indent={n}`**, a whole number from 1 to 8, turns it on. Without one, Enter and Backspace are the browser's and Tab
  goes by two spaces, as before.
- Enter starts the new line with the spaces and tabs its line begins with, those before the caret. In Python (`lang`, or a
  name of the app's language, is `python` or `py`), after a colon that opens a block, it goes one step further in; a tab
  where the line has a tab. Backspace among a line's first spaces goes back to the whole step before. Tab and Shift+Tab
  go by the same step.
- The step is counted **from the line where the statement begins**: after a condition written over several lines, the
  block stands one step in from the `if`, not from the condition's last line.
- Enter **right after the colon of `if x: y`** makes `y` the block: the spaces between go, so it stands at the step.
- Each is one change that one undo takes back. A word still being put together, a paste and an event that cannot be
  stopped are left to the browser.

## Reasons

- **An option**: an app that does not ask keeps its box, and how far a step is belongs to the app's code.
- **By what is put in, not by the key**: a phone's keyboard often does not name the key pressed.
- **Python alone**: there a line's indentation is its meaning and a colon says a block follows. Other languages keep the
  line's indentation and nothing more; guessing at their blocks would be wrong as often as right.
- The statement's first line, since the further lines of a condition are indented to be read, and a block counted from
  them would stand deeper with each. The `y` of `if x: y` is what the block was to be; left after its spaces it would
  stand one space past the step, which Python refuses.

## Alternatives considered

- **Listening for the keys.** A phone would not be heard.
- **Going by the highlighter's colours** to find comments and texts. It knows no text in three quotes; the rules have a
  small pass of their own.
- **Each app building it**, as MoonForge did. Every app would write the same rules and meet the room below (0210) blind.

## Consequences

- The rules are pure in `src/core/newline.ts`, held by `test/newline.test.ts`; `test/newline.mjs` writes by the keys.
- Enter and the room below are one way into the box, so there is one change and one undo.
- Not done: blocks in other languages, closing brackets, a step back after `return`, a Tab button for phones.

## Where it lives

`src/core/newline.ts`, `src/core/code.ts` (`indented`), `src/preact/code.tsx` (`indent`); `demo/changes.tsx`.
