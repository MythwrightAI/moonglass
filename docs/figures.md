# Moving figures

Pass the app and opt in on each drawing. With no option each change appears immediately.

```tsx
<Plot app={app} glide drawIn title="Orders" kind="area" labels={days} series={[{ name: 'Open', values }]} />
<Chart app={app} follow title="Rate" values={recent} />
<Sparkline app={app} glide label="Trend" values={recent} />
<StatTile app={app} glide label="Open orders" value={total} />
<GraphCanvas app={app} glide label="Routes" source={routes} />
```

- `glide` eases a change over 320 ms. A new reading starts where the last frame left off. Supply fresh arrays, keeping series in order. Unique labels identify samples, otherwise the index does. Scatter points match by series and x. Tips and accessible readings use the latest data. A tile counts numeric values and displays formatted strings immediately.
- `drawIn` grows the first drawing from zero. This can be used alone. `kind="area"` fills the space under a line in Plot or Chart.
- `follow` is for a line with new readings at the right. Keep a rolling window in the app, dropping the oldest sample when full. Without labels, each update at the same length advances one sample. The line slides and its scale eases over 160 ms.
- On the 2D graph, `glide` matches nodes by id when the source changes. A link like `{ from: 'mill', to: 'store', flow: true }` keeps dots moving while both ends are shown, independently of glide.

The app's frames rest when the drawing settles. Calm motion and the flat tier skip these effects. Charts with 100,000 or more samples skip transitions too.

Run `node test/figures.mjs` for the browser comparison without a server.
