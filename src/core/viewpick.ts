// How a view's filter and its sort are made (moonglass-223), pure: each begins with the column, from a list narrowed as
// words are typed, then says the rest. A filter's parts, plain rules and groups of them, each said in words and put in,
// changed and taken away one at a time, so a group made elsewhere is as much a part as a rule made here. The binding is
// `src/preact/viewpick.tsx`.

import type { FoundOffer } from './offers.ts';
import type { RuleClause, RuleGroup, ThreeBoxes } from './rulegroups.ts';
import { isRuleGroup, ruleGroup, ruleJoinOf, rulePartsOf } from './rulegroups.ts';
import type { Filter, Op, OwnRule, Rule, Sort } from './views.ts';
import { isOwnRule, OPS, ruleSaid } from './views.ts';
import type { Field } from './windowed.ts';

/** One part of a view's filter: a rule, rules of their own joined in a group, or a condition of the app's own. */
export type FilterPart = Rule | Filter | OwnRule;

/** What a condition is called whose app gave no words for it: never nothing, since it hides rows (moonglass-234). */
export const UNSAID_RULE = 'Another condition';

/** Whether a part is a group. */
export const isFilterGroup = (part: FilterPart): part is Filter => 'rules' in part;

/** A part in words, as its chip says it: "Stage is paid", "Stage is paid or (Total > 40 and Due is empty)". */
export function partSaid(part: FilterPart, fields: readonly Field[]): string {
  if (isOwnRule(part)) return part.says?.trim() || UNSAID_RULE;
  if (!isFilterGroup(part)) return ruleSaid(part, fields);
  return part.rules.map((one) => (isFilterGroup(one) && one.rules.length > 1 ? `(${partSaid(one, fields)})` : partSaid(one, fields))).join(part.join === 'any' ? ' or ' : ' and ');
}

/** A filter with a part put in: in place of the one at `at`, or after the rest. Every other part stays as it is. */
export function withPart(filter: Filter | undefined, part: FilterPart, at: number | null = null): Filter {
  const rules = filter?.rules ?? [];
  return { join: filter?.join ?? 'all', rules: at === null || at >= rules.length ? [...rules, part] : rules.map((one, k) => (k === at ? part : one)) };
}

/** A filter without the part at `at`. Every other stays, the groups too. */
export const withoutPart = (filter: Filter | undefined, at: number): Filter => ({ join: filter?.join ?? 'all', rules: (filter?.rules ?? []).filter((_, k) => k !== at) });

/** A way a rule may hold of a field, and what value it then takes: words, one of the field's choices, or none. */
export interface RuleWay {
  id: Op;
  said: string;
  value: 'text' | 'none' | readonly string[];
}

/** The ways a rule may hold of a field: a choice is, or is not, one of its own. */
export function waysOf(field: Field | undefined): RuleWay[] {
  const choices = field?.kind === 'choice' && field.options?.length ? field.options : null;
  return OPS.map((id) => ({ id, said: id, value: id === 'is empty' || id === 'is not empty' ? 'none' : choices && (id === 'is' || id === 'is not') ? choices : 'text' }));
}

/** A rule's value as its way takes it: one of the choices, the first where it is none of them; none; or as it was typed. */
export function valueFor(way: RuleWay | undefined, value: string): string {
  if (!way || way.value === 'text') return value;
  return way.value === 'none' ? '' : way.value.includes(value) ? value : (way.value[0] ?? '');
}

/** Whether the kit knows the way a rule holds; one it does not is said and left as it is (moonglass-234). */
export const ruleIsKnown = (rule: { op: string }): boolean => (OPS as readonly string[]).includes(rule.op);

/** Whether a rule says something: one whose way takes a value and has none holds back nothing anybody meant. */
export const ruleIsSaid = (rule: Rule): boolean => !ruleIsKnown(rule) || rule.op === 'is empty' || rule.op === 'is not empty' || String(rule.value ?? '').trim() !== '';

/** A rule as it is kept: no value where its way takes none. */
export const ruleKept = (rule: Rule): Rule => (!ruleIsKnown(rule) ? rule : rule.op === 'is empty' || rule.op === 'is not empty' ? { field: rule.field, op: rule.op } : { field: rule.field, op: rule.op, value: rule.value ?? '' });

/** A group as a filter builder draws it: each rule three boxes, and a condition of the app's own as it is. */
export const groupClauses = (group: Filter): RuleClause<ThreeBoxes | OwnRule>[] => group.rules.map((one) => (isFilterGroup(one) ? ruleGroup(one.join, groupClauses(one)) : isOwnRule(one) ? one : { field: one.field, op: one.op, value: one.value ?? '' }));

/** What a builder holds as a group of a view's filter again: every line as it stands, said or not. */
export function groupOf(join: Filter['join'], clauses: readonly RuleClause<ThreeBoxes | OwnRule>[]): Filter {
  const part = (one: RuleClause<ThreeBoxes | OwnRule>): FilterPart => {
    if (isRuleGroup(one)) return groupOf(ruleJoinOf(one as RuleGroup<ThreeBoxes | OwnRule>), rulePartsOf(one as RuleGroup<ThreeBoxes | OwnRule>));
    const line = one as ThreeBoxes | OwnRule;
    return 'field' in line ? { field: line.field, op: line.op as Op, value: line.value } : line;
  };
  return { join, rules: clauses.map(part) };
}

/** A group with only what is said in it, or null where nothing is. */
export function groupSaidOnly(group: Filter): Filter | null {
  const rules = group.rules.flatMap((one): FilterPart[] => {
    if (isOwnRule(one)) return [one];
    if (!isFilterGroup(one)) return ruleIsSaid(one) ? [ruleKept(one)] : [];
    const inner = groupSaidOnly(one);
    return inner ? [inner] : [];
  });
  return rules.length ? { join: group.join, rules } : null;
}

/** What stands under the columns in a list of them: a group of rules, or no sort at all. */
export const ADD_GROUP = '+group';
export const STOP_SORTING = '+none';

/** The column an offer is of, or null for one that stands under the columns. */
export const offeredField = (id: string): string | null => (id.startsWith('of:') ? id.slice(3) : null);

const columns = (fields: readonly Field[], markOf: (field: Field) => string, hint?: (field: Field) => string | undefined): FoundOffer[] => fields.map((one) => ({ id: `of:${one.id}`, title: one.name, group: 'columns', mark: markOf(one), hint: hint?.(one) }));

/** The columns to filter by, each with its mark, and under them a group of rules. */
export const filterOffers = (fields: readonly Field[], markOf: (field: Field) => string): FoundOffer[] => [...columns(fields, markOf), { id: ADD_GROUP, title: 'Add a filter group', group: 'under', mark: 'plus' }];

/** The columns to sort by, the one sorted by now with its arrow, and under them Stop sorting where there is a sort. */
export function sortOffers(fields: readonly Field[], markOf: (field: Field) => string, sorts: readonly Sort[] = []): FoundOffer[] {
  const arrow = (field: Field) => {
    const sort = sorts.find((one) => one.field === field.id);
    return sort && (sort.dir === 'up' ? '↑' : '↓');
  };
  return [...columns(fields, markOf, arrow), ...(sorts.length ? [{ id: STOP_SORTING, title: 'Stop sorting', group: 'under', mark: 'minus' }] : [])];
}
