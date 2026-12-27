// What a view's Filter and Sort open (moonglass-223), as Mythwright's classic client draws them: the columns under a box to
// type in, each with its mark, then what is asked of the one picked. Filter asks how it is held and by what, or takes a
// group of rules; Sort asks which way. Esc and ‹ go back to the columns, and from there it closes. What is made is handed
// to `TableViews`, which keeps it; the rules are `src/core/viewpick.ts`.
//
//   <Popover open={asking !== null} …>{asking && <FilterPick asking={asking} fields={fields} markOf={mark} onAsk={setAsking} onDone={put} onClose={away} />}</Popover>

import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { focusLater } from '../core/keyboard.ts';
import type { FilterPart } from '../core/viewpick.ts';
import { editRule, filterOffers, freshRule, groupClauses, groupOf, groupSaidOnly, offeredField, partSaid, ruleIsKnown, ruleIsSaid, readRule, ruleOn, sortOffers, valueFor, waysOf } from '../core/viewpick.ts';
import type { Filter, Op, Rule, Sort } from '../core/views.ts';
import { days } from '../core/filterdays.ts';
import { ChoiceTag } from './tagselect.tsx';
import type { Field, TableSource } from '../core/windowed.ts';
import { DateField, Select } from './fields.tsx';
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

interface LiveFilter {
  source: TableSource;
  today?: string;
  onLive: (rule: Rule | null, at: number, insert?: boolean) => void;
}

/** Keep typing local until a pause. A tick, a date or leaving the field publishes immediately. */
function RuleAsked({ field, saved, at, source, today, onLive, onClose }: LiveFilter & {
  field: Field; saved?: Rule; at: number; onClose: () => void;
}) {
  const index = useRef(at);
  const ways = waysOf(field, saved?.op);
  const sent = useRef(!!saved);
  const [draft, setDraft] = useState(() => editRule(saved ?? { field: field.id, op: ways[0]!.id, value: ways[0]!.many ? '' : valueFor(ways[0], '') }, field));
  const [find, setFind] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const way = ways.find(one => one.id === draft.op);
  const selected = draft.value ? [draft.value, ...(draft.also ?? [])] : [];
  const options = useMemo(() => {
    if (!way?.many) return [];
    const rows = source.viewed ? [] : source.read(0, source.count());
    const values = rows.map(row => row[field.id]).filter(value => value != null && value !== '').map(String);
    return [...new Set([...(field.options ?? []), ...values, ...(saved?.value ? [saved.value, ...(saved.also ?? [])] : [])])];
  }, [source, field, saved, way?.many]);
  const many = options.length > 0;
  const date = field.kind === 'date' && way?.value === 'text';
  const { rule, wrong } = readRule(draft, field);
  const ready = rule && ruleIsSaid(rule);
  const form = useRef<HTMLFormElement>(null);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const publish = (next: Rule) => {
    if (pending.current !== null) clearTimeout(pending.current);
    pending.current = null;
    const read = readRule(next, field);
    if (!read.rule) return;
    const filled = ruleIsSaid(read.rule);
    if (filled || sent.current) onLive(filled ? read.rule : null, index.current, !!saved && !sent.current);
    sent.current = filled;
  };
  const flush = () => { if (pending.current !== null) publish(draft); };
  const latest = useRef(flush);
  latest.current = flush;
  useLayoutEffect(() => {
    focusLater(() => form.current?.querySelector<HTMLElement>('.mg-view-picked-value :is(input, button)') ?? form.current?.querySelector('button'));
    return () => latest.current();
  }, []);
  const update = (next: Rule, delay = false) => {
    setDraft(next);
    if (!delay) return publish(next);
    if (pending.current !== null) clearTimeout(pending.current);
    pending.current = setTimeout(() => publish(next), 400);
  };
  return (
    <form ref={form} class="mg-view-picked-rule" onSubmit={event => {
      event.preventDefault();
      if (ready) {
        if (pending.current !== null || !sent.current) publish(draft);
        onClose();
      }
    }}>
      {saved && <strong>{field.name}</strong>}
      <Select label="How" value={draft.op} options={ways.map(one => ({ value: one.id, label: one.said }))}
        onChange={op => update({ ...draft, op })} />
      {saved && <button type="button" class="mg-rule-remove" aria-label={`Remove filter on ${field.name}`} onClick={() => {
        if (sent.current) onLive(null, index.current);
        onClose();
      }}><Glyph name="cross" /></button>}
      {way && way.value !== 'none' && (
        <div class="mg-view-picked-value">
          {many ? <>
            {options.length > 6 && <input spellcheck={false} class="mg-input" aria-label="Find values" placeholder="Find…" value={find} onInput={event => setFind(event.currentTarget.value)} />}
            <div class="mg-filter-values" role="group" aria-label={field.name}>
              {options.filter(value => value.toLowerCase().includes(find.trim().toLowerCase())).map(value =>
                <label key={value}>
                  <input type="checkbox" checked={selected.includes(value)} onChange={event => {
                    const list = event.currentTarget.checked ? [...selected, value] : selected.filter(one => one !== value);
                    update({ field: field.id, op: draft.op, value: list[0] ?? '', also: list.slice(1) });
                  }} />
                  <ChoiceTag option={value} tone={field.tones?.[value]} />
                </label>)}
            </div>
          </> : date ? <>
            <Select label="Day" options={[...days, 'Exact date']} value={draft.day ?? 'Exact date'}
              onChange={word => {
                setProblem(null);
                update({ field: field.id, op: draft.op, day: days.find(day => day === word) });
              }} />
            {!draft.day && <DateField label="Value" today={today} value={draft.value || null} onProblem={setProblem}
              onChange={value => update({ ...draft, value: value ?? '' })} />}
          </> : way.value === 'text' ?
            <input spellcheck={false} class="mg-input" aria-label="Value" value={draft.value ?? ''} onBlur={flush}
              onInput={event => update({ ...draft, value: event.currentTarget.value }, true)} /> :
            <Select label="Value" value={valueFor(way, draft.value ?? '')} options={way.value} onChange={value => update({ ...draft, value })} />}
        </div>
      )}
      {(wrong || problem) && <p role="alert" class="mg-rule-wrong">{wrong || problem}</p>}
      {!many && !date && <button type="submit" class="mg-button" disabled={!ready}>{saved ? 'Save' : 'Add'}</button>}
    </form>
  );
}

/** What Filter opens. A group of rules is a filter of its own, joined by and or or. */
export function FilterPick({ onLive, source, today, count, asking, fields, markOf, onAsk, onDone, onClose }: PickProps & LiveFilter & { count: number; asking: FilterAsked; onAsk: (next: FilterAsked) => void; onDone: (part: FilterPart, at: number | null) => void }) {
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
        <RuleAsked field={field} saved={asking.rule} source={source} today={today} at={asking.at} onLive={onLive} onClose={onClose} />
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
          <RuleAsked key={field.id} field={field} source={source} today={today} at={count} onLive={onLive} onClose={onClose} />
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
