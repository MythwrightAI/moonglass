// Rules joined by and or by or, in groups (gap 105), pure, as Mythwright's filter groups are (`filtergroups.ts` in its
// client): a filter is a list of parts every one of which holds, each part a rule or a group of parts that are all to
// hold (`{ all: [...] }`) or any one of them (`{ any: [...] }`), three deep at most. What a rule says is the app's: the
// helpers here know nothing of it. A rule that holds nothing back (null) is left out of its group, and a group left with
// nothing out of its own.

/** A group of parts: all of them to hold, or any one. */
export type RuleGroup<L> = { any: RuleClause<L>[] } | { all: RuleClause<L>[] };
/** One part of a filter: a rule, or a group. */
export type RuleClause<L> = L | RuleGroup<L>;
/** How a group's parts are joined. */
export type RuleJoin = 'all' | 'any';

/** How deep groups go: a group in a group in a group. */
export const RULE_DEPTH = 3;

/** Whether a part is a group: an object with only `any` or `all`, a list. */
export function isRuleGroup<L>(part: RuleClause<L>): part is RuleGroup<L> {
  if (typeof part !== 'object' || part === null || Array.isArray(part)) return false;
  const keys = Object.keys(part);
  return keys.length === 1 && (keys[0] === 'any' || keys[0] === 'all') && Array.isArray((part as Record<string, unknown>)[keys[0]]);
}

/** How a group's parts are joined. */
export const ruleJoinOf = <L>(group: RuleGroup<L>): RuleJoin => ('any' in group ? 'any' : 'all');

/** A group's parts. */
export const rulePartsOf = <L>(group: RuleGroup<L>): RuleClause<L>[] => ('any' in group ? group.any : group.all);

/** A group of `parts`, joined as `join` says. */
export const ruleGroup = <L>(join: RuleJoin, parts: RuleClause<L>[]): RuleGroup<L> => (join === 'any' ? { any: parts } : { all: parts });

/** Every rule of `parts`, those in groups too, in the order they are written. */
export function rulesOf<L>(parts: readonly RuleClause<L>[]): L[] {
  return parts.flatMap((part) => (isRuleGroup(part) ? rulesOf(rulePartsOf(part)) : [part]));
}

/** How deep the groups of `parts` go: none is 0. */
export function groupDepth<L>(parts: readonly RuleClause<L>[]): number {
  return Math.max(0, ...parts.map((part) => (isRuleGroup(part) ? 1 + groupDepth(rulePartsOf(part)) : 0)));
}

/**
 * Whether the parts hold, all of them (or, `join` any, one), each rule by `test`: true or false, or null where it holds
 * nothing back, which leaves it out. Null where every part was left out.
 */
export function rulesHoldOf<L>(parts: readonly RuleClause<L>[], test: (rule: L) => boolean | null, join: RuleJoin = 'all'): boolean | null {
  let said: boolean | null = null;
  for (const part of parts) {
    const one = isRuleGroup(part) ? rulesHoldOf(rulePartsOf(part), test, ruleJoinOf(part)) : test(part);
    if (one === null) continue;
    said = said === null ? one : join === 'any' ? said || one : said && one;
  }
  return said;
}

/** Whether a row meets the parts joined as `join` says: every one left out, it does. */
export const rulesHold = <L>(parts: readonly RuleClause<L>[], test: (rule: L) => boolean | null, join: RuleJoin = 'all'): boolean => rulesHoldOf(parts, test, join) ?? true;

/** The parts with each rule as `change` makes it. */
export function mapRules<L, M = L>(parts: readonly RuleClause<L>[], change: (rule: L) => M): RuleClause<M>[] {
  return parts.map((part) => (isRuleGroup(part) ? ruleGroup(ruleJoinOf(part), mapRules(rulePartsOf(part), change)) : change(part)));
}

/** The parts with only the rules `keep` keeps: a group they leave empty goes too. */
export function keptRules<L>(parts: readonly RuleClause<L>[], keep: (rule: L) => boolean): RuleClause<L>[] {
  return parts.flatMap((part): RuleClause<L>[] => {
    if (!isRuleGroup(part)) return keep(part) ? [part] : [];
    const inner = keptRules(rulePartsOf(part), keep);
    return inner.length > 0 ? [ruleGroup(ruleJoinOf(part), inner)] : [];
  });
}

/** A list kept as one builder shows it: a list of one group "any of" is that group's parts, any of them; any other, all. */
export function rulesTopOf<L>(parts: readonly RuleClause<L>[]): { join: RuleJoin; parts: RuleClause<L>[] } {
  const [only] = parts;
  if (parts.length === 1 && only !== undefined && isRuleGroup(only) && ruleJoinOf(only) === 'any') return { join: 'any', parts: rulePartsOf(only) };
  return { join: 'all', parts: [...parts] };
}

/** What one builder's lines come to as a list again: all of them side by side, any of them a group of its own. */
export function rulesListOf<L>(join: RuleJoin, parts: readonly RuleClause<L>[]): RuleClause<L>[] {
  if (join === 'all' || parts.length === 0) return [...parts];
  return [{ any: [...parts] }];
}

/** How a group reads in a few words: `Any of 2 rules`, `All of 1 rule`. */
export function groupSaid<L>(group: RuleGroup<L>): string {
  const count = rulesOf(rulePartsOf(group)).length;
  return `${ruleJoinOf(group) === 'any' ? 'Any' : 'All'} of ${count} ${count === 1 ? 'rule' : 'rules'}`;
}

/** A rule of three boxes: a field, how it is held (an operator's id) and a value. */
export interface ThreeBoxes {
  field: string;
  op: string;
  value: string;
}
