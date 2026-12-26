import type { Filter, Rule } from 'moonglass/core/views.ts';

export function columnsOf(filter: Filter): string[] {
  return filter.rules.flatMap((one) => ('rules' in one ? columnsOf(one) : [one.field])); // asks a-filter-holds-a-condition-of-the-apps: person
}
export const told = (rule: Rule) => rule.field;
