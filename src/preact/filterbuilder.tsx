// A filter builder of rules joined by and or by or, in groups (gap 105), as Mythwright's (`views/filtergroup.tsx` in its
// client): a line a rule, the first saying Where, the second how the group's rules are joined (And or Or, one choice for
// the group) and each after it that word; a rule's line is the rule's own boxes, the app's (`rule`), and a group's a box
// of the same lines, three deep at most. "Add a filter rule" adds a rule; "Add a filter group" a group of one rule joined
// the other way. Nothing is kept here but what is drawn: every change is handed to the app as the whole group again.
//
// `RuleBoxes` is a rule of three boxes, as Mythwright's telemetry and automations draw one: a field (the app's list, or
// words typed), how it is held, and a value (words, the app's choices, or none for a way that takes none).
//
//   <FilterBuilder join={join} parts={parts} fresh={() => ({ field: 'status', op: 'is', value: '' })}
//     rule={(one, change, at) => <RuleBoxes rule={one} fields={fields} ops={ops} at={at} onChange={change} />}
//     onChange={(join, parts) => keep(join, parts)} />

import { useTextChange } from './textchange.ts';
import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import { focusLater } from '../core/keyboard.ts';
import type { RuleClause, RuleJoin, ThreeBoxes } from '../core/rulegroups.ts';
import { isRuleGroup, ruleJoinOf, rulePartsOf, RULE_DEPTH, ruleGroup } from '../core/rulegroups.ts';
import { tooltip } from '../core/tooltip.ts';
import { Select } from './fields.tsx';
import type { Choice } from './fields.tsx';

export interface FilterBuilderProps<L> {
  join: RuleJoin;
  parts: readonly RuleClause<L>[];
  /** A rule's own boxes, what changes it, and where it stands (`2.1`, for its boxes' names). */
  rule: (rule: L, change: (next: L) => void, at: string) => ComponentChildren;
  /** The rule a new line starts with. */
  fresh: () => L;
  onChange: (join: RuleJoin, parts: RuleClause<L>[]) => void;
  /** Read only: no join to choose, nothing to add or remove. */
  disabled?: boolean;
  /** What it says while it has no line. */
  none?: string;
  /** What the builder is called, for those who cannot see it. */
  label?: string;
}

const JOINED: Record<RuleJoin, string> = { all: 'And', any: 'Or' };
const JOINS: readonly Choice<RuleJoin>[] = [
  { value: 'all', label: 'And' },
  { value: 'any', label: 'Or' },
];

const Mark = ({ d }: { d: string }) => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const PLUS = 'M8 3v10M3 8h10';
const CROSS = 'M4 4l8 8M12 4l-8 8';

interface GroupProps<L> extends FilterBuilderProps<L> {
  depth: number;
  at: string;
  /** Where the keys go once a line is added or taken away: the builder's own element. */
  holder: () => HTMLElement | null;
}

function Group<L>({ join, parts, rule, fresh, onChange, disabled = false, none = 'No filter rules yet.', label = 'Filter rules', depth, at, holder }: GroupProps<L>) {
  const put = (nth: number, next: RuleClause<L>) => onChange(join, parts.map((one, k) => (k === nth ? next : one)));
  const other: RuleJoin = join === 'all' ? 'any' : 'all';
  const line = (place: string) => holder()?.querySelector<HTMLElement>(`[data-line="${CSS.escape(place)}"]`);
  // A line added: the keys go to its first box; one taken away: to the line now in its place, or the group's Add.
  const added = (place: string) => focusLater(() => line(place)?.querySelector<HTMLElement>('.mg-filter-part :is(input, button, select, textarea)'));
  const removed = (nth: number) =>
    focusLater(() => {
      const next = line(`${at}${nth + 1}`) ?? line(`${at}${nth}`);
      return next?.querySelector<HTMLElement>(':scope > .mg-filter-out') ?? holder()?.querySelector<HTMLElement>(`[data-group="${CSS.escape(at || 'top')}"] > .mg-filter-adds > .mg-filter-add`);
    });
  return (
    <div class="mg-filter-group" data-depth={depth} data-join={join} data-group={at || 'top'} role="group" aria-label={depth === 1 ? label : `Filter group ${at.slice(0, -1)}`}>
      {parts.length === 0 && <p class="mg-filter-none">{none}</p>}
      {parts.map((part, nth) => {
        const place = `${at}${nth + 1}`;
        const group = isRuleGroup(part);
        return (
          <div key={`${place}.${group ? 'group' : 'rule'}`} class="mg-filter-line" data-line={place}>
            <span class="mg-filter-join">{nth === 0 ? 'Where' : nth === 1 && !disabled ? <Select<RuleJoin> label="How these rules are joined" value={join} options={JOINS} onChange={(next) => onChange(next, [...parts])} /> : JOINED[join]}</span>
            <div class="mg-filter-part">
              {group ? (
                <Group<L> join={ruleJoinOf(part)} parts={rulePartsOf(part)} rule={rule} fresh={fresh} disabled={disabled} depth={depth + 1} at={`${place}.`} holder={holder} onChange={(innerJoin, inner) => put(nth, ruleGroup(innerJoin, inner))} />
              ) : (
                rule(part, (next) => put(nth, next), place)
              )}
            </div>
            {!disabled && (
              <button
                type="button"
                class="mg-filter-out"
                aria-label={group ? `Remove filter group ${place}` : `Remove filter rule ${place}`}
                {...tooltip(group ? 'Remove this group' : 'Remove this rule')}
                onClick={() => {
                  onChange(join, parts.filter((_, k) => k !== nth));
                  removed(nth);
                }}
              >
                <Mark d={CROSS} />
              </button>
            )}
          </div>
        );
      })}
      {!disabled && (
        <div class="mg-filter-adds">
          <button
            type="button"
            class="mg-filter-add"
            onClick={() => {
              onChange(join, [...parts, fresh()]);
              added(`${at}${parts.length + 1}`);
            }}
          >
            <Mark d={PLUS} />
            Add a filter rule
          </button>
          {depth < RULE_DEPTH && (
            <button
              type="button"
              class="mg-filter-add mg-filter-add-group"
              {...tooltip(`A group of rules joined by ${JOINED[other].toLowerCase()}, inside this one`)}
              onClick={() => {
                onChange(join, [...parts, ruleGroup(other, [fresh()])]);
                added(`${at}${parts.length + 1}.1`);
              }}
            >
              <Mark d={PLUS} />
              Add a filter group
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * A filter built from rules a person adds: a field, how it compares and a value, joined by and or or, in groups.
 * @also filter by several values, query, conditions, rules
 */
export function FilterBuilder<L>(props: FilterBuilderProps<L>) {
  const held = useRef<HTMLDivElement>(null);
  return (
    <div ref={held} class="mg-filter-builder">
      <Group<L> {...props} depth={1} at="" holder={() => held.current} />
    </div>
  );
}

/** A way a rule holds: its id, how it is said ("is not"), and what value it takes (words by default, choices, or none). */
export interface RuleOp {
  id: string;
  said: string;
  value?: 'text' | 'none' | readonly string[];
}

export interface RuleBoxesProps {
  rule: ThreeBoxes;
  /** The fields a rule may be on; words typed where none are given. */
  fields?: readonly Choice<string>[];
  ops: readonly RuleOp[];
  /** Where the rule stands in its builder (`2.1`), for its boxes' names. */
  at: string;
  onChange: (next: ThreeBoxes) => void;
  /** Why what was typed comes to no rule, said under the boxes in the error ink. */
  wrong?: string | null;
  fieldHint?: string;
  valueHint?: string;
}

/** A rule of three boxes: a field, how it is held, and a value. */
export function RuleBoxes({ rule, fields, ops, at, onChange, wrong, fieldHint = 'A field', valueHint = 'A value' }: RuleBoxesProps) {
  const words = useTextChange<HTMLInputElement>(rule.value);
  const op = ops.find((one) => one.id === rule.op) ?? ops[0];
  const takes = op?.value ?? 'text';
  const choices = Array.isArray(takes) ? (takes as readonly string[]) : null;
  return (
    <div class="mg-rule" data-rule={at}>
      <div class="mg-rule-boxes">
        {fields ? (
          <Select<string> label={`Field of rule ${at}`} value={rule.field} options={fields} onChange={(field) => onChange({ ...rule, field })} />
        ) : (
          <input spellcheck={false} class="mg-input" aria-label={`Field of rule ${at}`} placeholder={fieldHint} value={rule.field} onInput={(event) => onChange({ ...rule, field: event.currentTarget.value })} />
        )}
        <Select<string>
          label={`How rule ${at} holds`}
          value={op?.id ?? ''}
          options={ops.map((one) => ({ value: one.id, label: one.said }))}
          onChange={(id) => {
            const next = ops.find((one) => one.id === id);
            const list = Array.isArray(next?.value) ? (next.value as readonly string[]) : null;
            onChange({ ...rule, op: id, value: next?.value === 'none' ? '' : list && !list.includes(rule.value) ? (list[0] ?? '') : rule.value });
          }}
        />
        {choices ? (
          <Select<string> label={`Value of rule ${at}`} value={rule.value} options={choices} onChange={(value) => onChange({ ...rule, value })} />
        ) : takes === 'none' ? null : (
          <input spellcheck={false} class="mg-input" aria-label={`Value of rule ${at}`} placeholder={valueHint} {...words} onInput={(event) => onChange({ ...rule, value: event.currentTarget.value })} />
        )}
      </div>
      {wrong && <p class="mg-rule-wrong">{wrong}</p>}
    </div>
  );
}
