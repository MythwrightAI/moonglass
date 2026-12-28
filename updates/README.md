# What each version asks of an app

A change an app has to act on, or that its people see, has a note here: `updates/<version>.json`, one file for a version. A
program reads them, so that an app is brought to a newer moon glass by one command and not by reading a changelog.

```sh
node scripts/updates.mjs 0.252.0       # what an app on that version has to hear of, in words
node scripts/update.mjs ../my-app      # the same, looked for in the app: each place by its file and line
node scripts/update.mjs ../my-app --from 0.341.0   # the same, from a version said by hand
node scripts/update.mjs ../my-app --write         # try plain moves and renames together, then apply them
node scripts/update.mjs --kept         # every note run on the lines kept for it, as ./check does
```

## Taking an app to a new version

Run the commands above from the **new** moon glass checkout with its Git history and dependencies available.
Keep the app on its old version for the first check. Give the app folder containing `tsconfig.json`.
For example, an app beside moon glass last checked at 602a39e has this `checked-with.toml` in that folder.

```toml
moonglass = "0.342.0"
commit = "602a39e"
at = "../moonglass"
```

First check that the app types on its own.

Read the version list in order within each section. Later notes can refine earlier ones. For example, 0.347.0
allows space for arrow labels, 0.351.0 says where they sit and 0.379.1 describes how the drawing fits.
Then run the app check. A whole-app reminder is of what every app meets, such as colours, scroll bars, keys and commands.
Review these too, including those with no file or line in the count.

Without `--write`, `scripts/update.mjs` only looks. It reads the app's own `checked-with.toml` for the version and the commit it is on. What
somebody has looked at is written there, under `[settled]`, and is asked again once those lines change.
If `--write` changes a line beside it, a settled place is asked again because its context changed.
A place keeps its three-line mark where its line stands once in its file. Where the three lines repeat, the command
reads a line farther on each side until the places differ, counting the file edges, and tells places on one line apart by
their order there. How many places share a line counts too, so when one is added or taken away, all of them are asked again.

Set `at` to the folder inside the app that holds moon glass, or to `../moonglass` for a sibling. Without `at`,
the command looks for a `moonglass/*` path mapping or relative imports from that sibling. It stages each compile
in a separate temporary folder. Use `--to <commit>` for a specific target and `--json` for a program.
Exit 0 means all known work is settled, 1 means work remains and 2 means the answer is incomplete. If the app's
commit is unavailable, the JSON count `left` is `null`.

An app whose record names no commit is told so, and its version is said by hand with `--from`. Many commits say one version, so it
is counted from the first of them in this repository's history: what came later under that number is listed too, and nothing is
left out. `--from` takes a commit as well, and goes before what the record says.

## Applying changes

Use `--write` against the current source, without `--to` or `--kept`. It changes only an unsettled place of a live
`moved` or `renamed` note with one of these edits.

- `edit.path` changes the module path of a moved import alone in its braces.
- `edit.words` replaces whole words inside strings and JSX text. Comments, CSS, JSON and Markdown stay on the list.

It never writes a property, an attribute, a line to keep the old behaviour, a choice or a look. Even a list already
in hand needs a person. Files reached through symbolic links and files that contain invalid UTF-8 are listed for
review and left unchanged. It also leaves settled places, dependencies, the kit and `checked-with.toml` alone.

The command parses the app and tries the edits together in a temporary compile. Existing faults are shown.
An incomplete check, a new fault, a place still found after editing or a file changed meanwhile stops the write.
It replaces each file by rename and restores earlier files if a rename fails. Review the changes and the remaining
list before updating the record yourself. With `--json`, `written` lists the file, line, old and new text and note id
for each replacement. Its length counts changes and `left` counts what still needs attention, including choices.

Zero changes written is normal when there are only decisions and manual edits. Review the edits, then
move the app’s copy or pin to the checkout you ran against (see its `package.json` and `git rev-parse HEAD`).
A moved import can fail against the old version. Type and build the app, open it with a saved layout and try
the affected controls and shortcuts.

Run the same app check with `--json` after edits. In `changes`, use the `id` once for a choice after checking
all its uses, and each `places[].mark` for other places you reviewed. Copy the exact keys from your report.
For example, these lines go after the version, commit and location in the app’s record.

```toml
[settled]
"framed-picture-fills" = "Checked the player with the controls over the picture"
"layout-group-settings app/trial.tsx 5d9f9af2" = "The saved layout reopened with its settings"
```

These entries record decisions. Make any changes to keep old behaviour yourself. JSON `left` counts each use of a choice.
The text shows both the number of choices and how many places they cover. Run the app check again against the old record
until it exits 0. Then set both `moonglass` and `commit` to the version and commit you tested. Run once more
without `--from` to check the record.

## The envelope, which every part of the factory writes alike

| Field | What it says |
|---|---|
| `version`, `commit` | The version, and the commit it came in with: two commits can say one version and differ. With no `commit`, it is the one that holds the note |
| `id` | The change's own name, never used again |
| `kind` | `renamed`, `moved`, `gone`, `going` (with `after`, a day), `means` (the same name, another meaning), `saved` (of what an app or its reader kept), `choice` or `looks` |
| `says` | What changed, in a sentence |
| `decide` | What is left to a person |
| `kept` | Files of an app from before it, whose marked lines the note has to find |
| `withdrawn` | The commit that took the change back, and a sentence. The note stays |

`looks` is for the eye alone, and an app has it as it is. One that moves a control, the keyboard's place or what can be
pressed is a `choice`, and a person makes it. A note a program does not understand is said to be unsettled, never to have no
place in an app. `about.json` names the oldest version the notes begin at.

## What is moon glass's own: `typescript`

| Field | What it says |
|---|---|
| `find` | `require`: an option made required for the search, so that the compiler names each use without it. `refuse`: an option or a function taken away for the search. `paths`: a name in another file now. `itself`: the compiler says it with nothing done. `words`: text no compiler sees, `in` these kinds of file. `whole`: what every app meets whatever it draws (below). `with`: check for a related option as described below |
| `edit` | The line to add, or the path or words to change |
| `keep` | For a choice or a look, the line that keeps the old one |

For `with`, a JSX tag is checked for the option or a spread on that tag alone. For props written separately,
the command lists the place for review if its statement takes in other props or any of the app's TypeScript
or JavaScript files mentions the option. Files inside the app's copy of moon glass do not count.

Each option asked for has a compile of its own, since two asked for at once give one complaint for both.

An `edit` that says something new of the app is right only where the app's own lines show it. `stands: () => 'here'` is right
for a list in the app's hand from the first, and says "empty" of one still being read. So the command offers the line only
where it can see that, leaves the rest to a person, and counts every line until somebody has looked at it.

## Writing one

1. In `updates/<version>.json`, omit `commit` for a new release. For a version on main, set `commit` to the commit that introduced the change on main. Name withdrawals by their main commit.
2. Put a few lines of an app from before it in `kept/<id>.tsx`, right with 0.202.0. Mark each line the note has to find:
   `// asks <id>: line` where the note's line is right there, `: person` where somebody has to look. Put one beside them that
   it must not find.
3. Run `node scripts/update.mjs --kept`.

`whole` is for what every app meets whatever it draws, such as colours, scroll bars, keys and commands. A change to
anything drawn by a part names the part, and the parts that hold it, as `words` with the `<`: an app that writes
`<TableViews` never writes `<RuleBoxes`, so follow the imports in `src/preact` and `src/templates`. Add `mountTemplate`
where a template shows the change, and what an app writes to have a thing drawn for it (`kind: 'table'` for a view's
table, `peekLink` for a side peek). `in` then names `ts` and `js` too. When in doubt, name the part. A note that reaches
too many apps is a nuisance; one that misses an app is a fault.

The check refuses a note that says `whole: true` and names a component of `docs/parts.json` in its sentence. Where every
app does meet it, say why in place of `true`: `"whole": "Every page of the kit draws one."`. It sees a part only by its
name, so a sentence about "the picture viewer" or "a table" is for the writer to notice.

## What people saved

`kept/saved.json` was written by 0.202.0's own code: a layout, a person's own keys, the backdrop as set, extensions turned on,
dark or light, a sketch and a table's views, each with what that version read of it. `test/saved.test.ts` holds today's readers to
the same. It is never written again. Where one has to be read otherwise, a note of the kind `saved` says what becomes of what
people kept.

## The alarms, for a change nobody wrote a note for

`alarms.json` names a commit an app still stands on, and `./check` counts from it:

- **options** asks about new optional members, including the first on an existing type, and changes to detected defaults.
  Local types count when TypeScript keeps them in a module’s declarations to describe its exports. A type used
  only in a function body does not count. Does an app that leaves out the option get what it got before? The check also asks
  about each name no longer in its file and each class no longer in the styles. The answer is `as before` or
  the id of the note.
- **old app** runs that commit's unit tests and types its demo on the source as it stands. One that fails is named there, with
  the note that tells of it or with why no app meets it. One that is `unsteady` of itself counts neither way.

All three gates require the history they check. A failed compiler or a test runner that exits unsuccessfully
without reporting test failures fails the old app gate. Reported failures are matched by test name, so names
should be unique. A reviewer checks the written reasons.

Default detection covers exported TSX functions with single-line destructured parameters or an initial
`const { ... } = props;` in the body. It misses other ways of computing defaults. Removing an optional member
or making it required can also escape this check. Old tests only catch behaviour they exercise.
Use `./check --fast` for local checks that skip builds. Run all three gates before joining.

Once no app stands on that commit, name the next one and run both again.

## Before removing an option or function

Write a `going` note with `after` set to the last day of support (YYYY-MM-DD) and the target in
`typescript.find.refuse`, for example `src/preact/tree.tsx#TreeProps.open`. This is an example only.
Every check asks again, even past the note's commit. A withdrawal stops the warning.
Through that day in UTC the places appear separately and add nothing to `left`. From the next day each use
counts, even a place previously settled. JSON includes `after` and `overdue`. The updater never applies a
`going` edit. When the target disappears, write a later `gone` note naming the option or function
(here `open`) in `typescript.find.itself`. Without it the notes gate fails.

## Trying several apps

A nightly job can run this from the newest checkout, with a writable state folder outside the apps.

```sh
node scripts/tryapps.mjs ../editor ../shop ../reader --last ../state/tryapps.json
```

Each folder is an app with its own checked-with.toml and tsconfig.json. The command only types temporary
copies. It runs no app code and writes nothing inside an app, even temporarily. It cannot see what an app
does at runtime. Each line compares the recorded version with this checkout. Its faults are compiler
complaints absent with the recorded commit. Each shows its location and the explaining note's version,
or “no note explains it”. The exit code is the highest of the apps' 0, 1 and 2 described above.

With `--last`, the opening counts compare faults, places left and warnings with the previous run.
Each new or gone item appears once, followed by one line per app and any reasons the check was incomplete.
The first run counts everything as new. A changed line number alone does not count. A warning past its
day leaves the warnings and enters the work left once. Overdue places must be changed.

The history file contains `{"form":1,"items":[...]}`. Faults match by app, file, compiler code and message.
Places match by app, mark and type (`going` or `left`). An unreadable app keeps its last results for
comparison when it returns. The command replaces the file by rename after checking the apps. For a damaged
or incompatible file, restore a good copy or choose a fresh path. Without this flag there is no history file.

Add `--json` for all apps, their faults (`version: null` where unexplained), warnings and unsettled reasons.
With history, `new` and `gone` list the differences and `standing` counts unchanged items.
