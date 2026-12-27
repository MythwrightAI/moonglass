// The inspector of what is chosen on a design canvas, as Mythwright's Design page draws it (road step 10, gap 111; its
// `views/designinspector.tsx` and `views/designfields.tsx`): a title, a refusal of the last change, the app's own lines,
// then parts under their headings, each a list of fields: a label 4.6 rem wide beside its box, two side by side where
// they go together, every box 26 px tall. A box of words writes as it is left or Enter is pressed in it (Esc puts back
// what it said); a choice writes as it is chosen. What the app answers is its own: a sentence refusing it is shown under
// the field, the words kept. A field marked as an override says so, with its Reset.
//
//   <Inspector title="Button" parts={[{ title: 'Size', fields: [width, height] }, { title: 'Type', fields: [[size, weight]] }]}
//     onChange={(id, value) => app.set(id, value)} onReset={(id) => app.reset(id)} />
//
// `look="details"` draws a record's properties as Mythwright's details list (gap 118, decision 0113): no title and no
// headings, a 96 px column of labels beside values said as plain words that are a box only while they are written in,
// and the stamps (Created, Last edited) lines of the same list, `fixed`, never a box.
//
//   <Inspector look="details" parts={[{ title: 'Fields', fields }, { title: 'Stamps', fields: stamps }]} onChange={write} />
//
// A day (`kind: 'date'`, moonglass-226) is typed, or chosen in a month its small calendar opens; one that cannot be read is said
// under it in a sentence and not written.
//
// A part there says `headed` to have its title over it, with a line above (moonglass-245).
//
// The app's news of a change the box itself sent never writes over what is typed since, however soon or late it comes and
// whatever is answered first (moonglass-382); any other value is written in. A box with nothing typed since comes to say what
// the app holds once every change is answered and the newest has come, a choice as soon as the newest has.
//
// An app that says which thing these details are of (`thing`, moonglass-384) has letters typed here kept when somebody else
// writes the field: a line under the box says what they wrote, Enter or leaving keeps one's own, Esc takes theirs. Another
// `thing` takes nothing over: every field begins anew. Without it, their value is written in over the letters.
//
// A text of many lines (`kind: 'lines'`, moonglass-244) stands whole, its box as tall as its words: Enter begins a line, and it is
// written as it is left, or by Ctrl+Enter.
//
// There a choice is a coloured tag, as in the table it was opened from (moonglass-209), in the tone its option says or its
// name comes to; options that say `tone: null` are plain words from the browser's own list.

import { useTextChange } from './textchange.ts';
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { dateInWords, type ReaderClock } from '../core/moments.ts';
import { useKeptEsc, useSentText } from './savedtext.ts';
import { theirsSaid } from '../core/textchange.ts';
import { mac } from './palette.tsx';
import { tooltip } from '../core/tooltip.ts';
import { ask } from '../core/cells.ts';
import { readColour } from '../core/field.ts';
import { fieldWrites, linesWrite } from '../core/layers.ts';
import { DateField, TagBox } from './fields.tsx';
import { Swatch } from './swatch.tsx';
import type { TagOption } from './tagselect.tsx';
import { ChoiceTag, TagSelect } from './tagselect.tsx';

/** A field written as words. Existing apps may extend it and read every value as a string. */
export interface InspectField {
  id: string;
  label: string;
  value: string;
  kind?: 'text' | 'choice' | 'colour' | 'date' | 'lines';
  /** Plain days stay as kept unless asked for in words. Times always read in words. */
  dayAs?: 'kept' | 'words';
  hours?: ReaderClock['hours'];
  /** A day that cannot be cleared. */
  required?: boolean;
  /** Why a day cannot be chosen, or null where it can. */
  unavailable?: (day: string) => string | null;
  options?: readonly TagOption[];
  /** Words offered as it is typed in (a datalist): the tokens of its type. */
  offers?: readonly string[];
  placeholder?: string;
  /** What the swatch of a colour shows, where the value is a name the browser cannot draw (a token). */
  swatch?: string;
  /** Said at the end of the box, faint: `%`. */
  suffix?: string;
  /** Marked as an override, its label in the override's ink, with a Reset under it. */
  marked?: boolean;
  /** A note under it, faint. */
  note?: string;
  /** A choice beside the box, in a third column (a size's fixed, hug or fill). */
  beside?: InspectField;
  /** Said as words and never written: a stamp, as Created or Last edited by. */
  fixed?: boolean;
}

// These controls give their whole value to their own callback.
type Detail = Pick<InspectField, 'id' | 'label' | 'fixed' | 'note' | 'placeholder' | 'offers'> & (
  | { kind: 'tags'; value: readonly string[]; onChange: (tags: string[]) => Answer | Promise<Answer> }
  | { kind: 'switch'; value: boolean; onChange: (on: boolean) => Answer | Promise<Answer> }
);

type Entry = InspectField | Detail;

/** A line of the app's words among the fields, in the faint ink: a node's kind and id under its Name (gap 120). */
export interface InspectLine {
  id: string;
  line: ComponentChildren;
}

export interface InspectPart {
  /** Its heading; a part with none stands first with no heading and no rule over it: a node's own fields (gap 120). */
  title?: string;
  /** In a details list, its title drawn over it with a line above (moonglass-245); left out, the title is only its name in the code. */
  headed?: boolean;
  /** Its fields, a pair as two side by side, and lines of words among them. */
  fields: readonly (Entry | readonly [Entry, Entry] | InspectLine)[];
}

/** What a change is answered with: a sentence refusing it, or nothing. */
type Answer = string | null | void;

export interface InspectorProps {
  /**
   * Which thing these are the details of, an id. With it, somebody else's change leaves typed letters and the box says so,
   * and another thing takes nothing over (moonglass-384). Left out, their value is written in over the letters.
   */
  thing?: string;
  /** What is chosen: its name, "2 selected", "Nothing selected"; a details list has none. */
  title?: ComponentChildren;
  /** The design canvas's inspector (the usual), or a record's properties as Mythwright's details list. */
  look?: 'inspector' | 'details';
  parts: readonly InspectPart[];
  /** A field written: the app writes it, or answers with a sentence why not. */
  onChange: (id: string, value: string) => Answer | Promise<Answer>;
  onReset?: (id: string) => void;
  /** Whether the person may write here: false draws every box read only. */
  writes?: boolean;
  /** The reader's day today (`2026-12-19`), which a calendar opens at and marks; the day in UTC where none is said. */
  today?: string;
  /** The last change refused by the app as a whole, said under the title. */
  refused?: string | null;
  /** Said where nothing is chosen. */
  empty?: ComponentChildren;
  /** The app's own lines between the title and the parts: a name, what kind of thing it is, a breakpoint. */
  children?: ComponentChildren;
}

let made = 0;

const TYPED = 'input, textarea, select';
const STOPS = `${TYPED}, button:not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])`;

type FieldProps = { field: Entry; /** What the whole list says now: another thing opened, or a value changed, makes it another. */ about: string; writes: boolean; today?: string; onChange: InspectorProps['onChange']; onReset?: InspectorProps['onReset']; offersOf: (field: InspectField) => string | undefined; details: boolean; /** The thing these are of, and whether it is still the one shown: a box taken away sends nothing. */ thing?: string; alive: () => boolean };

function Field(props: FieldProps) {
  const { field, writes, about } = props;
  const [wrong, setWrong] = useState<string | null>(null);
  const request = useRef(0);
  // An answer belongs to what the list says as it is asked: another record may have this field with the same value. The app
  // drawing the same again, to show that it is saving, takes nothing away.
  useLayoutEffect(() => {
    request.current++;
    setWrong(null);
  }, [about]);
  if (field.kind !== 'tags' && field.kind !== 'switch') return <Words {...props} field={field} />;
  const closed = !writes || field.fixed;
  const answer = async (write: () => Answer | Promise<Answer>) => {
    if (!props.alive()) return;
    const turn = ++request.current;
    const { why } = await ask(async () => (await write()) || undefined);
    if (turn === request.current) setWrong(why ?? null);
    return why;
  };
  return (
    <div class="mg-inspect-field" data-field={field.id}>
      <div class="mg-inspect-row" data-kind={field.kind} onKeyDown={(event) => event.stopPropagation()}>
        <span class="mg-inspect-label">{field.label}</span>
        <span class="mg-inspect-control">
          {field.kind === 'switch' ? (
            <button type="button" class="mg-prop-switch" role="switch" aria-label={field.label} aria-checked={field.value} disabled={closed} onClick={() => void answer(() => field.onChange(!field.value))}>
              <span />
            </button>
          ) : closed ? (
            field.value.length ? field.value.map(tag => <ChoiceTag key={tag} option={tag} />) : 'Empty'
          ) : (
            <TagBox label={field.label} tags={field.value} all={field.offers} placeholder={field.placeholder} onChange={(tags) => answer(() => field.onChange(tags))} />
          )}
        </span>
      </div>
      {wrong && <p class="mg-inspect-wrong" role="alert">{wrong}</p>}
      {!wrong && field.note && <p class="mg-inspect-note">{field.note}</p>}
    </div>
  );
}

function dateLabel(field: InspectField) {
  if (field.kind !== 'date' || (field.value.length === 10 && field.dayAs !== 'words')) return undefined;
  return dateInWords(field.value, field.hours);
}

function Words({ field, writes, today, onChange, onReset, offersOf, details, thing, alive }: FieldProps & { field: InspectField }) {
  const [text, setText] = useState(field.value);
  const lines = useTextChange<HTMLTextAreaElement>(text);
  const holder = useRef<HTMLSpanElement>(null);
  const [wrong, setWrong] = useState<string | null>(null);
  // What a day's box is given: the day sent last, so that the app's news of it changes nothing there.
  const [given, giveDay] = useState<{ value: string; takenBack?: { said: string; typed: string } }>({ value: field.value });
  const heard = useRef(field.value);
  const saying = useRef(text);
  saying.current = text;
  // Whether the box's words are a value's: nothing is typed there that Enter would tell of it.
  const says = (value: string) => {
    if (field.kind === 'choice') return saying.current === value;
    const words = holder.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>(':scope > input, :scope > .mg-inspect-lines > textarea, .mg-datefield > input')?.value;
    if (words === undefined) return false;
    if (field.kind === 'date') return words === value || words === dateLabel({ ...field, value });
    return (field.kind === 'lines' ? linesWrite : fieldWrites)(words, value) === null;
  };
  const write = (value: string) => {
    setText(value);
    giveDay({ value });
  };
  const sent = useSentText(field.value, says, field.kind === 'choice');
  // What the app says it is now, written in as it changes where it is somebody else's and nothing is typed, or no thing
  // is said.
  useLayoutEffect(() => {
    if (heard.current === field.value) return;
    const before = heard.current;
    heard.current = field.value;
    const news = thing === undefined ? sent.hear(field.value) : sent.meet(before, field.value);
    if (news.write !== null) write(news.write);
    // A day's box is told what the app holds even where its words stay: they are compared with it as it is left.
    else if (thing !== undefined && !news.own && field.kind === 'date') giveDay({ value: field.value, takenBack: { said: '\u0000', typed: '\u0000' } });
    if (!news.own) setWrong(null);
  }, [field.value]);
  const theirs = sent.theirs();
  const lineId = useRef('');
  if (!lineId.current) lineId.current = `mg-theirs-${++made}`;
  const described = theirs === null ? undefined : lineId.current;
  // With their value said under it, Esc is the box's own, not a dialog's round it.
  const typedIn = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => void (typedIn.current = holder.current?.querySelector(':scope > input, :scope > .mg-inspect-lines > textarea, .mg-datefield > input') ?? null));
  useKeptEsc(typedIn, () => sent.theirs() !== null);
  const latest = sent.latest;
  const commit = async (said: string, typed = false) => {
    if (!alive()) return;
    const last = latest();
    const next = field.kind === 'choice' ? (said === last ? null : said) : (field.kind === 'lines' ? linesWrite : fieldWrites)(said, last);
    // Saying what the app holds, the box has nothing left to tell of theirs.
    if (next === null) return sent.agree();
    // Listed before the app is asked: its news may come before its answer.
    const answered = sent.send(next);
    const words = typed ? holder.current?.querySelector('input')?.value : undefined;
    giveDay({ value: next });
    const { why } = await ask(async () => (await onChange(field.id, next)) || undefined);
    const done = answered(why !== undefined);
    if (done.write !== null) write(done.write);
    // Only the newest change's answer says or clears the reason.
    if (!done.newest || sent.theirs() !== null) return;
    setWrong(why ?? null);
    if (why === undefined || field.kind !== 'date') return;
    // A refused day goes back: one typed to the words typed for it, one chosen to the day before.
    const back = latest();
    giveDay({ value: back, takenBack: { said: next, typed: words ?? back } });
  };
  const box = (one: InspectField, own: boolean) => {
    const tagged = details && one.kind === 'choice' && (one.options ?? []).some((option) => option.tone !== null);
    if (one.fixed && tagged && one.value) return <ChoiceTag option={one.value} {...one.options!.find((option) => option.value === one.value)} />;
    const date = dateLabel(one);
    if (one.fixed && date) return <span class="mg-inspect-said mg-date-words" {...tooltip(date)}>{date}</span>;
    if (one.fixed) return <span class={`mg-inspect-said${one.kind === 'lines' ? ' is-lines' : ''}`}>{one.value || (details ? 'Empty' : '')}</span>;
    const set = own ? commit : (said: string) => alive() && said !== one.value && void onChange(one.id, said);
    if (tagged) return <TagSelect label={one.label} field={own ? undefined : one.id} value={own ? text : one.value} options={one.options!} none={one.placeholder} disabled={!writes} onPick={(said) => (own && setText(said), set(said))} />;
    if (one.kind === 'choice')
      return (
        <select aria-label={one.label} data-field={own ? undefined : one.id} value={own ? text : one.value} disabled={!writes} onChange={(event) => (own && setText(event.currentTarget.value), set(event.currentTarget.value))} onKeyDown={(event) => event.stopPropagation()}>
          {!(one.options ?? []).some((option) => option.value === '') && <option value="">{one.placeholder ?? '—'}</option>}
          {(one.options ?? []).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label ?? option.value}
            </option>
          ))}
        </select>
      );
    const putBack = () => {
      setText(latest());
      setWrong(null);
      sent.agree();
    };
    // Leaving keeps one's own also where it says what the box held before theirs came, which the browser calls no change.
    const left = (said: string) => sent.theirs() !== null && void commit(said);
    if (one.kind === 'lines')
      return (
        // Its height is that of the same words laid out behind it, so that it is never made short to be measured.
        <span class="mg-inspect-lines" data-words={`${text || (one.placeholder ?? (details ? 'Empty' : ''))}\u200b`}>
          <textarea
            aria-label={one.label}
            rows={1}
            {...lines}
            placeholder={one.placeholder ?? (details ? 'Empty' : undefined)}
            readOnly={!writes}
            spellcheck={false}
            onInput={(event) => setText(event.currentTarget.value)}
            onChange={(event) => commit(event.currentTarget.value)}
            onBlur={(event) => left(event.currentTarget.value)}
            aria-describedby={described}
            onKeyDown={(event) => {
              event.stopPropagation();
              if (event.isComposing) return;
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) (event.preventDefault(), commit(event.currentTarget.value));
              if (event.key === 'Escape') (theirs !== null && event.preventDefault(), putBack());
            }}
          />
        </span>
      );
    return (
      <input
        aria-label={one.label}
        value={!writes && date ? date : text}
        {...(!writes && date && tooltip(date))}
        placeholder={one.placeholder ?? (details ? 'Empty' : undefined)}
        list={offersOf(one)}
        readOnly={!writes}
        spellcheck={false}
        onInput={(event) => setText(event.currentTarget.value)}
        onChange={(event) => commit(event.currentTarget.value)}
        onBlur={(event) => left(event.currentTarget.value)}
        aria-describedby={described}
        onKeyDown={(event) => {
          event.stopPropagation();
          // Where nothing may be written the box may show words in place of its value: they are never given to the app.
          if (event.key === 'Enter' && writes) commit(event.currentTarget.value);
          if (event.key === 'Escape') (theirs !== null && event.preventDefault(), putBack());
        }}
      />
    );
  };
  const colour = field.kind === 'colour';
  const day = field.kind === 'date' && writes && !field.fixed;
  // A label round a calendar would take every press in it to the box: its name is the label, and the rest stands beside it.
  const Line = day ? 'div' : 'label';
  const dayId = useRef('');
  if (day && !dayId.current) dayId.current = `mg-inspect-day-${++made}`;
  return (
    <div class="mg-inspect-field" data-field={field.id} data-marked={field.marked ? 'true' : undefined} data-beside={field.beside ? 'true' : undefined}>
      <Line class="mg-inspect-row">
        {day ? (
          <label class="mg-inspect-label" for={dayId.current}>
            {field.label}
          </label>
        ) : (
          <span class="mg-inspect-label">{field.label}</span>
        )}
        <span ref={holder} class={`mg-inspect-control${colour ? ' mg-inspect-coloured' : ''}${field.suffix ? ' mg-inspect-suffixed' : ''}${field.fixed ? ' mg-inspect-fixed' : ''}`} data-suffix={field.suffix}>
          {colour && (
            <Swatch
              class="mg-inspect-swatch"
              size={14}
              label={field.label}
              value={field.swatch ?? text}
              picker={writes && !field.fixed && readColour(text) !== null}
              onChange={(one) => (setText(one), void commit(one))}
              onPress={() => holder.current?.querySelector<HTMLInputElement>('input')?.focus()}
            />
          )}
          {day ? (
            <span
              class="mg-inspect-day"
              onKeyDown={(event) => event.stopPropagation()}
              // Esc in the box takes theirs: the date field puts it in. Typed to be theirs, there is nothing left to tell.
              onKeyDownCapture={(event) => event.key === 'Escape' && event.target === typedIn.current && sent.agree()}
              onInput={(event) => (event.target as HTMLInputElement).value === sent.theirs() && sent.agree()}
            >
              <DateField atRest={dateLabel({ ...field, value: given.value })} takenBack={given.takenBack} onTyped={(next) => void commit(next ?? '', true)} required={field.required} unavailable={field.unavailable} id={dayId.current} label={field.label} value={given.value || null} today={today} aria-invalid={wrong ? true : undefined} aria-describedby={described} onProblem={setWrong} onChange={(next) => void commit(next ?? '')} />
            </span>
          ) : (
            box(field, true)
          )}
        </span>
        {field.beside && <span class="mg-inspect-control">{box(field.beside, false)}</span>}
      </Line>
      {wrong && (
        <p class="mg-inspect-wrong" role="alert">
          {wrong}
        </p>
      )}
      {thing !== undefined && field.kind !== 'choice' && !field.fixed && (
        // Always there, empty until somebody else writes, so that what comes into it is read out.
        <p id={lineId.current} class="mg-inspect-note mg-theirs" role="status">
          {theirs === null ? '' : theirsSaid(dateLabel({ ...field, value: theirs }) ?? theirs, field.kind !== 'lines' ? 'Enter' : mac ? '⌘+Enter' : 'Ctrl+Enter')}
        </p>
      )}
      {!wrong && field.note && <p class="mg-inspect-note">{field.note}</p>}
      {field.marked && (
        <span class="mg-inspect-over">
          <span>Overridden</span>
          {writes && onReset && (
            <button type="button" class="mg-inspect-reset" aria-label={`Reset ${field.label}`} onClick={() => onReset(field.id)}>
              Reset
            </button>
          )}
        </span>
      )}
    </div>
  );
}

/**
 * The inspector of what is chosen: its title, the app's lines, and its parts of fields, including tags, switches and dates.
 * @panel
 * @also properties, selected thing, details, side panel of a design tool
 */
export function Inspector({ thing, title, look = 'inspector', parts, onChange, onReset, writes = true, today, refused = null, empty, children }: InspectorProps) {
  const details = look === 'details';
  const own = useRef(`mg-inspect-${++made}`);
  // Another thing: every field is made anew, so that nothing typed, sent or open for the last is carried over, and the
  // keyboard stays in the same field's box, of the new thing.
  const section = useRef<HTMLElement>(null);
  const shown = useRef(thing);
  const held = useRef<{ field: string; words: boolean; at: number } | null>(null);
  if (shown.current !== thing) {
    shown.current = thing;
    const at = document.activeElement;
    const field = at && section.current?.contains(at) ? at.closest<HTMLElement>('.mg-inspect-field') : null;
    held.current = field ? { field: field.dataset.field!, words: at!.matches(TYPED), at: [...field.querySelectorAll(STOPS)].indexOf(at!) } : null;
  }
  useLayoutEffect(() => {
    const was = held.current;
    held.current = null;
    if (!was) return;
    const field = section.current?.querySelector(`.mg-inspect-field[data-field="${CSS.escape(was.field)}"]`);
    const stops = field?.querySelectorAll<HTMLElement>(STOPS);
    const to = was.words ? field?.querySelector<HTMLElement>(TYPED) : stops?.[was.at];
    (to ?? stops?.[0])?.focus({ preventScroll: true });
  }, [thing]);
  const alive = () => shown.current === thing;
  const keyed = (id: string) => (thing === undefined ? id : `${thing}\u0000${id}`);
  const lists = new Map<string, string>();
  for (const part of parts)
    for (const one of part.fields.flat())
      if ('label' in one && one.kind !== 'tags' && one.offers?.length) {
        const key = one.offers.join('\u0000');
        if (!lists.has(key)) lists.set(key, `${own.current}-${lists.size}`);
      }
  const about = JSON.stringify(parts.flatMap((part) => part.fields.flat().map((one) => ('label' in one ? [one.id, one.value] : one.id))));
  const offersOf = (one: InspectField) => (one.offers?.length ? lists.get(one.offers.join('\u0000')) : undefined);
  return (
    <section ref={section} class="mg-inspector" data-look={details ? 'details' : undefined} aria-label={details ? 'Details' : 'Inspector'}>
      {[...lists].map(([key, id]) => (
        <datalist key={id} id={id}>
          {key.split('\u0000').map((offer) => (
            <option key={offer} value={offer} />
          ))}
        </datalist>
      ))}
      {title !== undefined && !details && <h3 class="mg-canvas-heading mg-inspector-title">{title}</h3>}
      {refused && (
        <p class="mg-inspect-wrong" role="alert">
          {refused}
        </p>
      )}
      {!parts.length && empty && <p class="mg-inspect-empty">{empty}</p>}
      {children}
      {parts.map((part, nth) => {
        const headed = details && part.headed && part.title !== undefined;
        return (
          <div key={part.title ?? `part-${nth}`} class="mg-inspect-part" role={headed ? 'group' : undefined} aria-label={headed ? part.title : undefined} data-part={part.title} data-bare={part.title === undefined || undefined} data-headed={headed || undefined}>
            {(headed || (!details && part.title !== undefined)) && <h4>{part.title}</h4>}
            {part.fields.map((one) =>
              'line' in one ? (
                <p key={one.id} class="mg-inspect-line" data-line={one.id}>
                  {one.line}
                </p>
              ) : 'id' in one ? (
                <Field key={keyed(one.id)} thing={thing} alive={alive} field={one} about={about} writes={writes} today={today} onChange={onChange} onReset={onReset} offersOf={offersOf} details={details} />
              ) : (
                <div key={`${one[0].id}+${one[1].id}`} class="mg-inspect-pair">
                  {one.map((each) => (
                    <Field key={keyed(each.id)} thing={thing} alive={alive} field={each} about={about} writes={writes} today={today} onChange={onChange} onReset={onReset} offersOf={offersOf} details={details} />
                  ))}
                </div>
              ),
            )}
          </div>
        );
      })}
    </section>
  );
}
