# A backdrop behind the page

A scene drawn behind everything, on its own canvas over the whole viewport, that the pointer passes through. Bubbles
is the first scene: realistic soap bubbles that pop up, swirl in and out of the frame, and now and then pop.

```tsx
import { Backdrop } from '../moonglass/src/preact/index.ts';
import { bubbles } from '../moonglass/src/backdrop/index.ts';

<Backdrop scene={bubbles({ density: 1, speed: 1, hue: 0 })} frames={app.frames} />
```

```ts
import { bubbles, mountBackdrop } from '../moonglass/src/backdrop/index.ts';

const layer = mountBackdrop({ scene: bubbles({ density: 0.8 }) });
layer.scene(bubbles({ density: 1.2 })); // new options, the bubbles there kept
layer.dispose();
```

- `bubbles({ … })`: `density` (a share of the number the viewport's area is given, 1), `speed` (1), `hue` (degrees the
  film's colours are turned, 0), `pops` (how likely a bubble pops at the end of its life rather than fading, 0.5),
  `ground` (the colour it floats over; the page's background where none is given), `keepClear` (a function giving the
  page's content as places `{ x, y, width, height, radius }` in CSS pixels, which the bubbles flow round and never
  cross: decision 0012), `clearMargin` (how far outside a place a disc keeps, 18), `clearAlpha` (a fade near the
  places as well, 1: none), `passEvery` (the mean seconds between passers, bubbles that drift behind the content now and
  then: 75; 0 for never; decision 0013), `passAlpha` (how much of a passer shows over the content, 0.5), `seed`.
- The content's places, from the page: `rectsOf(elements, pad)` gives each element's box with its rounded corners, and
  `watchClear(layer, elements)` tells the layer whenever one changes size (and `refresh()` after a new slide), so the
  scene reads them at once instead of at its read about once a second; `layer.clearChanged()` says so by hand. A change
  of places is morphed to, never jumped to (decision 0033); while content animates (a slide's crossfade),
  `layer.holdClear(ms)` or `watchClear(layer, elements, { settle: ms })` reads them once it has come to rest.

  ```ts
  const content = () => document.querySelectorAll('.steps, .question, .choices, .visual, .field');
  const layer = mountBackdrop({ scene: bubbles({ keepClear: () => rectsOf(content()) }) });
  const watch = watchClear(layer, content);
  ```
- `mountBackdrop({ scene, frames, tier, calm, fps, restAfterBlur, ask, into, report })`: `frames` the app's frame
  scheduler (one of its own where none is given); `tier` and `calm` functions where the app keeps its own (the root's
  `data-tier` and `data-motion`, and the system's reduced motion, where not); `fps` a lower cap than 30;
  `restAfterBlur` milliseconds without the keyboard before it rests (15,000). The handle's `stats()` says the rung,
  the tier, whether it runs or why not, the frame rate and the time a frame takes.
- It follows the page's tier: full is everything at 30 frames a second, reduced fewer and slower bubbles with none
  popping at 24, flat nothing at all; reduced motion makes the bubbles near still at 4,
  and takes away what falls (flowers, snow, rain), whose ground is then drawn once and no more. It draws nothing while the tab is hidden
  or the window has been left for a while; a press, a key or a scroll on the page wakes it as `focus` does, so a window
  that tells no focus never leaves it resting. A device that cannot build the scene, or is lost at once, is let go and
  the rung below taken on a canvas of its own (decision 0045). It gives the GPU no frame while two of its own are
  still on it, so a slow or busy GPU is never left a backlog that the page's own frames wait behind, and a device it
  lets go is disposed once its frames are done (decision 0051); `stats()` says `inFlight` and how many frames it
  `waited`. The page's own background belongs on the root (`html`):
  an opaque one on `body` hides the layer.
- **Flowers**, the second scene: `flowers({ palette, density, speed, wind, blossoms, keepClear, clearMargin, seed,
  ground })`, petals curved in three dimensions fluttering down round the content (decision 0176), a few at a time; `palette` is
  `cherry` (the default), `autumn` (beech, maple and ginkgo leaves) or `wildflower` (petals of five kinds), `wind` a
  steady push across (0.04 of the shorter side a second; negative to the left), `blossoms` the share that are whole
  blossoms (0.04; autumn has none). `<Backdrop scene={flowers({ palette: 'autumn' })} />` swaps scenes in place.
- **Snow and rain**, the third and fourth (decision 0167): `snow({ density, speed, wind, gusts, keepClear, seed, ground })`,
  flakes turning on a slow wind (0.02), and `rain({ … })` with the same options, thin streaks at the wind's slant (0.12)
  with small splashes at the window's foot. Both pass behind what is read, veiled.
- **What a person may change of it** is `BackdropControls` (decision 0179), laid over what the app says and kept.
- **Inspecting** (decision 0018): click (or tap) a bubble, a petal or a flake and a targeting display reads out the
  model's own figures, a bubble's structural integrity among them, until a click on empty space, Esc, or the thing
  pops or leaves; hovering one only shows a pointer. The label keeps off the page's content and the window's edges, its
  thin grey leader (`--mg-hud-leader`) crossing no content. Nothing over the content or a control, at full only.
  `inspect: 'click'` (the default), `'hover'` or false on `mountBackdrop` (or `<Backdrop inspect={…}>`);
  `layer.inspected()` says what it shows.
- Open <http://127.0.0.1:7791/bubbles/> or <http://127.0.0.1:7791/flowers/> for the demo (`?scene=snow` or `rain` for the
  others, `?density=`, `?speed=`, `?hue=`, `?palette=`, `?wind=`, `?tier=`, `?fps=`, `?gpu=`).
