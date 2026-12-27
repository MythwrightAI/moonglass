import { weekStart } from './calendar.ts';
import { dateMoved } from './layouts.ts';
import type { Filter, Rule } from './views.ts';

export const days = ['Today', 'Yesterday', 'Tomorrow', 'Past week', 'Past month', 'This week', 'This month', 'Next week'] as const;
export type RelativeDay = typeof days[number];

export function dayRange(day: RelativeDay, today: string): [string, string] {
  const single = (date: string): [string, string] => [date, date];
  switch (day) {
    case 'Today': return single(today);
    case 'Yesterday': return single(dateMoved(today, -1));
    case 'Tomorrow': return single(dateMoved(today, 1));
    case 'Past week': return [dateMoved(today, -6), today];
    case 'Past month': return [dateMoved(dateMoved(today, 0, -1), 1), today];
    case 'This month': {
      const first = today.slice(0, 8) + '01';
      return [first, dateMoved(dateMoved(first, 0, 1), -1)];
    }
    case 'This week':
    case 'Next week': {
      const monday = dateMoved(weekStart(today), day === 'Next week' ? 7 : 0);
      return [monday, dateMoved(monday, 6)];
    }
  }
}

/** Send ordinary comparisons to sources that already understand groups. */
export function comparisons(rule: Rule, today = new Date().toISOString().slice(0, 10)): Rule | Filter {
  const { field, op, day, also } = rule;
  if (also?.length && (op === 'is' || op === 'is not')) {
    return { join: op === 'is' ? 'any' : 'all', rules: [rule.value ?? '', ...also].map(value => ({ field, op, value })) };
  }
  if (!day || !days.includes(day)) return rule;
  const [first, last] = dayRange(day, today);
  // Up to the day after, not to the last day: a cell with a time of day in it stands after its own date.
  const after = dateMoved(last, 1);
  const edge = (op: Rule['op'], value: string): Rule => ({ field, op, value });
  const range: Filter = op === 'is' ? { join: 'all', rules: [edge('≥', first), edge('<', after)] }
    : { join: 'any', rules: [edge('<', first), edge('≥', after)] };
  return { join: 'all', rules: [{ field, op: 'is not empty' },
    op === 'is' || op === 'is not' ? range : op === '<' || op === '≥' ? edge(op, first) : edge(op === '>' ? '≥' : '<', after)] };
}

export function resolvedFilter(filter: Filter, today?: string): Filter {
  return { ...filter, rules: filter.rules.map(one => 'rules' in one ? resolvedFilter(one, today) : 'own' in one ? one : comparisons(one, today)) };
}
