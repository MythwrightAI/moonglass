# Play an app

Run `node moonglass/scripts/panel.mjs play src` with the same Chromium setup as
[`look`](first-app.md). Give the folder containing the app's `main.tsx`, `index.html` and
`app.css`. Put a file called `plays.json` beside them. Start with one entry.

```json
{
  "stock.mjs": { "touches": ["panels.tsx", "work.ts"], "limit": 15000 }
}
```

In `stock.mjs`, for the app made by `new --app`, open an item.

```js
export default async function ({ page, wait, see }) {
  see('looking for gloves');
  await page.getByText('Gloves, large', { exact: true }).first().click();
  await wait('gloves in the editor',
    () => page.locator('input').evaluateAll(fields => fields.map(field => field.value)),
    values => values.includes('Gloves, large'));
}
```

Add one entry per module. Each default function runs in a fresh Node process with the app
folder as its working directory. The bench builds once and opens each copy at its own
loopback `url` in a clean browser context. A play may also open the page at `url + '?…'`,
as a person following a link does. The function gets the open Playwright `page`,
its `url`, and an empty temporary directory `data` for fixtures. Write there to keep files
apart. The bench removes the directories at the end. Play scripts are trusted local code.

- `wait(name, read, matches, ms)` polls a reading until it matches (by default, until truthy).
  The reader gets the attempt number starting at zero. Either function can be async.
  A single deadline covers all attempts, including a reading that never returns.
  Waits and Playwright actions default to 5 seconds. Throw to fail immediately.
- `see(value)` records progress before a step that might get stuck. The parent reports
  the last observation and stops the process at `limit` milliseconds (default 30,000),
  including loading the page and module. A failed play leaves its peers running.
  Exit status is 0 for a pass, 1 for failed plays and 2 for setup errors.
- For an agent, have the app POST to `/agent` and give its play
  `"replies": [{"text":"Ready"}, {"text":"Saved"}]`. Each request takes the next JSON value.
  The function gets `requests`, an array of the raw request bodies in order.
  An unexpected call fails the play. The browser blocks off-origin HTTP requests.
- Give every check that measures time `"timing": true`. These run one at a time,
  each in a new browser after all the other plays finish.

## Play a change

Pass `--changed work.ts panels.tsx` after the folder with all changed paths relative to it.
Use `touches` for exact paths, including shared dependencies in every affected entry.
A changed play module selects itself. An entry without `touches` always runs.
An unknown path, a changed manifest or no filter runs everything. Leave off the filter
when the dependency lists may be incomplete.
