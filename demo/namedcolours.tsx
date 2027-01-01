// The demo's Named colours (from the palette, moonglass-450): a picture of shapes drawn in three colours with names. Each
// shape holds its colour's id, so a colour changed in the list is changed in every shape as the hand moves, and a new name
// loses nothing. The app counts the shapes, and keeps each change as one step of Undo. A shape is chosen by a press, and a
// colour's name pressed paints it. The chosen shape's own field offers the named colours first: one chosen there ties the
// shape to it, and a colour picked by hand lets go of the name.

import { useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { History } from '../src/core/history.ts';
import type { Instead, NamedColour } from '../src/preact/index.ts';
import { colourAdded, colourChanged, ColourField, colourRemoved, colourRenamed, coloursOrdered, Field, namedColour, SwatchList, usesOf } from '../src/preact/index.ts';

/** A shape in a named colour (`id`), or in a bare one (`value`). */
interface Shape {
  name: string;
  d: string;
  colour: Instead;
}

interface Picture {
  colours: readonly NamedColour[];
  shapes: readonly Shape[];
}

const FIRST: Picture = {
  colours: [
    { id: 'sky', name: 'Sky', value: '#4aa3df' },
    { id: 'sail', name: 'Sail', value: '#e8b796' },
    { id: 'hull', name: 'Hull', value: '#8a4b3c' },
  ],
  shapes: [
    { name: 'Sea', d: 'M0 150h320v50H0z', colour: { id: 'sky' } },
    { name: 'Cloud', d: 'M30 40a16 16 0 0 1 30-8 14 14 0 0 1 22 16H34a10 10 0 0 1-4-8z', colour: { id: 'sky' } },
    { name: 'Main sail', d: 'M164 30v94h74z', colour: { id: 'sail' } },
    { name: 'Fore sail', d: 'M152 46v78H98z', colour: { id: 'sail' } },
    { name: 'Flag', d: 'M160 10h30l-8 8 8 8h-30z', colour: { id: 'sail' } },
    { name: 'Boat', d: 'M84 132h164l-26 34H110z', colour: { id: 'hull' } },
  ],
};

const heldBy = (shape: Shape) => ('id' in shape.colour ? shape.colour.id : null);

function NamedColours() {
  const steps = useRef(new History<Picture>(FIRST)).current;
  const [, redraw] = useState(0);
  // A colour while the hand moves it: drawn, and no step yet.
  const [moving, setMoving] = useState<{ id: string; value: string } | null>(null);
  const [at, setAt] = useState('Boat');
  const next = useRef(1);
  const now = steps.now;
  const push = (picture: Partial<Picture>, what: string) => {
    const { colours, shapes } = { ...steps.now, ...picture };
    if (colours !== steps.now.colours || shapes !== steps.now.shapes) steps.push({ colours, shapes }, what);
    setMoving(null);
    redraw((n) => n + 1);
  };
  const undo = (back: boolean) => (back ? steps.undo() : steps.redo(), setMoving(null), redraw((n) => n + 1));
  const uses = usesOf(now.shapes.map(heldBy));
  const colours = (moving ? colourChanged(now.colours, moving.id, moving.value) : now.colours).map((one) => ({ ...one, uses: uses.get(one.id) ?? 0 }));
  // Where its named colour is gone, a shape would be drawn in none: the list never leaves one so, since it asks first.
  const drawn = (shape: Shape) => ('value' in shape.colour ? shape.colour.value : (namedColour(colours, shape.colour.id)?.value ?? 'none'));
  const painted = now.shapes.find((one) => one.name === at);
  const painting = (shape: Shape, colour: Instead) => now.shapes.map((one) => (one === shape ? { ...one, colour } : one));
  // A shape's own colour, changed by hand in its field: one step for as long as the field is being used.
  const byHand = useRef<Picture | null>(null);
  const paintBare = (shape: Shape, value: string) => {
    const next = { colours: now.colours, shapes: painting(shape, { value }) };
    if (byHand.current === steps.now) steps.replace(next, `Paint ${shape.name}`);
    else steps.push(next, `Paint ${shape.name}`);
    byHand.current = next;
    redraw((n) => n + 1);
  };
  return (
    <div class="demo-named">
      <section class="demo-named-list" aria-label="The picture's colours">
        <h3>Colours</h3>
        <SwatchList
          label="Colours of the picture"
          colours={colours}
          onShow={(id, value) => setMoving(namedColour(now.colours, id)?.value === value ? null : { id, value })}
          onChange={(id, value) => push({ colours: colourChanged(steps.now.colours, id, value) }, `Change ${namedColour(now.colours, id)?.name}`)}
          onRename={(id, name) => push({ colours: colourRenamed(steps.now.colours, id, name) }, `Rename ${namedColour(now.colours, id)?.name}`)}
          onAdd={(name, value) => push({ colours: colourAdded(steps.now.colours, { id: `new-${next.current++}`, name, value }) }, `Add ${name}`)}
          onOrder={(ids) => push({ colours: coloursOrdered(steps.now.colours, ids) }, 'Put in order')}
          onRemove={(id, instead) => push({ colours: colourRemoved(steps.now.colours, id), shapes: instead ? steps.now.shapes.map((one) => (heldBy(one) === id ? { ...one, colour: instead } : one)) : steps.now.shapes }, `Remove ${namedColour(now.colours, id)?.name}`)}
          chosen={painted ? heldBy(painted) : null}
          onPress={(id) => painted && heldBy(painted) !== id && push({ shapes: painting(painted, { id }) }, `Paint ${painted.name}`)}
        />
        <div class="demo-named-steps">
          <button type="button" class="mg-control mg-button" disabled={!steps.canUndo} onClick={() => undo(true)}>
            Undo
          </button>
          <button type="button" class="mg-control mg-button" disabled={!steps.canRedo} onClick={() => undo(false)}>
            Redo
          </button>
          <span data-said="step">{steps.list().findLast((one) => one.now)?.label}</span>
        </div>
      </section>
      <section class="demo-named-picture" aria-label="The picture">
        <svg viewBox="0 0 320 200" role="group" aria-label="A boat at sea">
          {now.shapes.map((one) => (
            <path key={one.name} d={one.d} fill={drawn(one)} data-shape={one.name} data-held={heldBy(one) ?? ''} data-chosen={one.name === at ? '' : undefined} />
          ))}
        </svg>
        <div class="demo-named-shapes" role="group" aria-label="Shape to paint">
          {now.shapes.map((one) => (
            <button key={one.name} type="button" class="mg-button chip" aria-pressed={one.name === at} onClick={() => setAt(one.name)}>
              {one.name}
            </button>
          ))}
        </div>
      </section>
      {painted && (
        <section class="demo-named-field" aria-label="The shape's colour" onFocusOut={(event) => !event.currentTarget.contains(event.relatedTarget as Node | null) && (byHand.current = null)}>
          <Field label={`Colour of the ${painted.name.toLowerCase()}`} hint="A colour with a name stays tied to it; one of its own does not">
            <ColourField
              label={`Colour of the ${painted.name.toLowerCase()}`}
              value={drawn(painted)}
              swatches={[...colours, '#ffffff', '#1b1f2a', '#d23c3c']}
              named={heldBy(painted)}
              onNamed={(id) => heldBy(painted) !== id && push({ shapes: painting(painted, { id }) }, `Paint ${painted.name}`)}
              onChange={(value) => paintBare(painted, value)}
            />
          </Field>
        </section>
      )}
    </div>
  );
}

export function addNamedColours(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.namedcolours', name: 'Open view: Named colours', paletteOnly: true, run: () => app.openView('namedcolours') });
  app.views.add({ id: 'namedcolours', title: 'Named colours', glyph: 'grid', home: 'main', body: { kind: 'custom', component: () => <NamedColours /> } });
}
