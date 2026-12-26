// What a view's Filter and Sort open (moonglass-223), as Mythwright's classic client draws them: the columns under a box to
// type in, each with its mark, then what is asked of the one picked. Filter asks how it is held and by what, or takes a
// group of rules; Sort asks which way. Esc and ‹ go back to the columns, and from there it closes. What is made is handed
// to `TableViews`, which keeps it; the rules are `src/core/viewpick.ts`.
//
//   <Popover open={asking !== null} …>{asking && <FilterPick asking={asking} fields={fields} markOf={mark} onAsk={setAsking} onDone={put} onClose={away} />}</Popover>

import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { focusLater } from '../core/keyboard.ts';
import type { FilterPart } from '../core/viewpick.ts';
import { editRule, filterOffers, freshRule, groupClauses, groupOf, groupSaidOnly, offeredField, partSaid, ruleIsKnown, ruleIsSaid, readRule, ruleOn, sortOffers, valueFor, waysOf } from '../core/viewpick.ts';
import type { Filter, Op, Rule, Sort } from '../core/views.ts';
import type { Field } from '../core/windowed.ts';
import { Select } from './fields.tsx';
import { FilterBuilder, RuleBoxes } from './filterbuilder.tsx';
import { FindOffers } from './findoffers.tsx';
import { Glyph } from './glyphs.tsx';

/** Where Filter stands: at its columns, at one of them, or at a group; `back` where Esc goes back to the columns. */
export type FilterAsked = { step: 'edit'; rule: Rule; at: number } | { step: 'columns' } | { step: 'rule'; field: string; back: boolean } | { step: 'group'; group: Filter; at: number | null; back: boolean };

interface PickProps {
  fields: readonly Field[];
  markOf: (field: Field) => string;
  /** Puts it away and gives the keyboard back. */
  onClose: () => void;
}

/** The column picked, over what is asked of it: ‹ and Esc go back. */
function Picked({ name, mark, onBack, children }: { name: string; mark: string; onBack: () => void; children: ComponentChildren }) {
  return (
    <div class="mg-view-picked" onKeyDown={(event) => event.key === 'Escape' && (event.preventDefault(), event.stopPropagation(), onBack())}>
      <button type="button" class="mg-view-picked-head" aria-label={`${name}: choose another column`} onClick={onBack}>
        <Glyph name="chevron-left" />
        <Glyph name={mark} />
        <span>{name}</span>
      </button>
      {children}
    </div>
  );
}

/** How a column is held and by what, in one column of boxes. */
function RuleAsked({ field, saved, onDone }: { field: Field; saved?: Rule; onDone: (rule: Rule) => void }) {
  const ways = waysOf(field, saved?.op);
  const draft = saved && editRule(saved, field);
  const [op, setOp] = useState<Op>(saved?.op ?? ways[0]?.id ?? 'is');
  const [typed, setTyped] = useState(draft?.value ?? '');
  const form = useRef<HTMLFormElement>(null);
  useLayoutEffect(() => focusLater(() => form.current?.querySelector<HTMLElement>('.mg-view-picked-value > :is(input, button)') ?? form.current?.querySelector<HTMLElement>('button')), []);
  const way = ways.find((one) => one.id === op);
  const value = valueFor(way, typed);
  const { rule, wrong } = readRule({ ...draft, field: field.id, op, value }, field);
  const ready = rule !== null && ruleIsSaid(rule);
  return (
    <form
      ref={form}
      class="mg-view-picked-rule"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) onDone(rule);
      }}
    >
      <Select label="How" value={op} options={ways.map((one) => ({ value: one.id, label: one.said }))} onChange={setOp} />
      {way && way.value !== 'none' && (
        <div class="mg-view-picked-value">
          {way.value === 'text' ? <input spellcheck={false} class="mg-input" aria-label="Value" value={typed} onInput={(event) => setTyped(event.currentTarget.value)} /> : <Select label="Value" value={value} options={way.value} onChange={setTyped} />}
        </div>
      )}
      {wrong && <p role="alert" class="mg-rule-wrong">{wrong}</p>}
      <button type="submit" class="mg-button" disabled={!ready}>
        {saved ? 'Save' : 'Add'}
      </button>
    </form>
  );
}

/** What Filter opens. A group of rules is a filter of its own, joined by and or or. */
export function FilterPick({ asking, fields, markOf, onAsk, onDone, onClose }: PickProps & { asking: FilterAsked; onAsk: (next: FilterAsked) => void; onDone: (part: FilterPart, at: number | null) => void }) {
  const holder = useRef<HTMLDivElement>(null);
  const step = asking.step;
  useLayoutEffect(() => {
    if (step === 'group') focusLater(() => holder.current?.querySelector<HTMLElement>('.mg-filter-part :is(input, button)'));
  }, [step]);
  const fresh = () => freshRule(fields);
  if (asking.step === 'edit') {
    const field = fields.find((one) => one.id === asking.rule.field);
    return field ? (
      <div onKeyDown={(event) => event.key === 'Escape' && (event.preventDefault(), event.stopPropagation(), onClose())}>
        <RuleAsked field={field} saved={asking.rule} onDone={(rule) => onDone(rule, asking.at)} />
      </div>
    ) : null;
  }
  const back = asking.step !== 'columns' && asking.back ? () => onAsk({ step: 'columns' }) : onClose;
  if (asking.step === 'columns') {
    return (
      <FindOffers
        label="Columns to filter by"
        placeholder="Filter by…"
        findLabel="Filter by"
        offers={filterOffers(fields, markOf)}
        stands="here"
        none={(typed) => (typed.trim() ? 'No column is called that.' : 'No column here can be filtered by.')}
        onClose={onClose}
        onChoose={({ id }) => {
          const field = offeredField(id);
          onAsk(field === null ? { step: 'group', group: groupOf('any', [fresh()]), at: null, back: true } : { step: 'rule', field, back: true });
        }}
      />
    );
  }
  if (asking.step === 'rule') {
    const field = fields.find((one) => one.id === asking.field);
    return field ? (
      <Picked name={field.name} mark={markOf(field)} onBack={() => onAsk({ step: 'columns' })}>
        <div onKeyDown={(event) => event.key === 'Escape' && !asking.back && (event.preventDefault(), event.stopPropagation(), onClose())}>
          <RuleAsked key={field.id} field={field} onDone={(rule) => onDone(rule, null)} />
        </div>
      </Picked>
    ) : null;
  }
  const { group, at } = asking;
  const kept = groupSaidOnly(group, fields);
  return (
    <div ref={holder} class="mg-view-group" onKeyDown={(event) => event.key === 'Escape' && (event.preventDefault(), event.stopPropagation(), back())}>
      <FilterBuilder
        label="A filter group"
        join={group.join}
        parts={groupClauses(group)}
        fresh={fresh}
        onChange={(join, parts) => onAsk({ ...asking, group: groupOf(join, parts) })}
        rule={(one, change, place) => {
          // What the kit does not know is said and may be taken away: its boxes would be the app's (moonglass-234).
          if (!('field' in one) || !ruleIsKnown(one)) return <p class="mg-view-own-rule">{partSaid('field' in one ? { ...one, op: one.op as Op } : one, fields)}</p>;
          const of = (id: string) => fields.find((field) => field.id === id);
          const may = fields.filter((field) => field.id === one.field || waysOf(field).length);
          const { wrong } = readRule({ ...one, op: one.op as Op }, of(one.field));
          return <RuleBoxes rule={one} wrong={wrong} at={place} fields={may.map((field) => ({ value: field.id, label: field.name }))} ops={waysOf(of(one.field), one.op)} onChange={(next) => change(ruleOn(next, of(next.field), one))} />;
        }}
      />
      <div class="mg-view-group-foot">
        <button type="button" class="mg-button" disabled={!kept} onClick={() => kept && onDone(kept, at)}>
          {at === null ? 'Add' : 'Save'}
        </button>
      </div>
    </div>
  );
}

const WAYS = [
  { dir: 'up', said: 'Ascending', mark: 'sort-up' },
  { dir: 'down', said: 'Descending', mark: 'sort-down' },
] as const;

/** What Sort opens: the columns, then which way. */
export function SortPick({ asking, fields, markOf, sorts = [], onAsk, onDone, onClose }: PickProps & { asking: { field: string | null }; sorts?: readonly Sort[]; onAsk: (next: { field: string | null }) => void; onDone: (sorts: Sort[]) => void }) {
  const ways = useRef<HTMLDivElement>(null);
  const field = fields.find((one) => one.id === asking.field);
  const now = sorts.find((one) => one.field === field?.id)?.dir;
  useLayoutEffect(() => {
    if (field) focusLater(() => ways.current?.querySelector<HTMLElement>('[aria-checked="true"]') ?? ways.current?.querySelector<HTMLElement>('button'));
  }, [field?.id]);
  if (!field) {
    return (
      <FindOffers
        label="Columns to sort by"
        placeholder="Sort by…"
        findLabel="Sort by"
        offers={sortOffers(fields, markOf, sorts)}
        stands="here"
        none={() => 'No column is called that.'}
        onClose={onClose}
        onChoose={({ id }) => (offeredField(id) === null ? onDone([]) : onAsk({ field: offeredField(id) }))}
      />
    );
  }
  return (
    <Picked name={field.name} mark={markOf(field)} onBack={() => onAsk({ field: null })}>
      <div
        ref={ways}
        class="mg-view-picked-ways"
        role="radiogroup"
        aria-label={`Sort by ${field.name}`}
        onKeyDown={(event) => {
          const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
          if (!by) return;
          event.preventDefault();
          const all = [...event.currentTarget.querySelectorAll('button')];
          all[(all.indexOf(document.activeElement as HTMLButtonElement) + by + all.length) % all.length]?.focus();
        }}
      >
        {WAYS.map((one, index) => (
          <button key={one.dir} type="button" role="radio" aria-checked={now === one.dir} tabIndex={(now ? now === one.dir : index === 0) ? 0 : -1} onClick={() => onDone([{ field: field.id, dir: one.dir }])}>
            <Glyph name={one.mark} />
            <span>{one.said}</span>
            {now === one.dir && <Glyph name="check" />}
          </button>
        ))}
      </div>
    </Picked>
  );
}
