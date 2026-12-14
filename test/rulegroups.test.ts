import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupDepth, groupSaid, rulesHoldOf, isRuleGroup, keptRules, rulesListOf, mapRules, ruleGroup, rulesHold, rulesOf, rulesTopOf } from '../src/core/rulegroups.ts';
import type { RuleClause } from '../src/core/rulegroups.ts';

type Rule = { field: string; is: number };
const rule = (field: string, is: number): Rule => ({ field, is });
const parts: RuleClause<Rule>[] = [rule('a', 1), { any: [rule('b', 2), { all: [rule('c', 3), rule('d', 4)] }] }];
const row: Record<string, number> = { a: 1, b: 0, c: 3, d: 4 };
const test1 = (one: Rule) => row[one.field] === one.is;

test('a group is an object of only any or all, a list; a rule with an any field of its own is not one', () => {
  assert.ok(isRuleGroup({ any: [] }));
  assert.ok(isRuleGroup({ all: [rule('a', 1)] }));
  assert.ok(!isRuleGroup(rule('a', 1)));
  assert.ok(!isRuleGroup({ any: [], field: 'x' } as unknown as RuleClause<Rule>));
  assert.ok(!isRuleGroup({ any: 'x' } as unknown as RuleClause<Rule>));
});

test('the parts hold all of them, a group any of its own: a rule that holds nothing back is left out', () => {
  assert.equal(rulesHoldOf(parts, test1), true);
  assert.equal(rulesHoldOf(parts, (one) => (one.field === 'a' ? false : test1(one))), false);
  assert.equal(rulesHoldOf([{ any: [rule('b', 2), rule('c', 9)] }], test1), false);
  assert.equal(rulesHoldOf(parts, () => null), null);
  assert.equal(rulesHold(parts, () => null), true);
  assert.equal(rulesHold([rule('a', 2), rule('b', 0)], test1, 'any'), true);
});

test('the rules in the order written, how deep the groups go, and a group in a few words', () => {
  assert.deepEqual(rulesOf(parts).map((one) => one.field), ['a', 'b', 'c', 'd']);
  assert.equal(groupDepth(parts), 2);
  assert.equal(groupDepth([rule('a', 1)]), 0);
  assert.equal(groupSaid(parts[1] as never), 'Any of 3 rules');
  assert.equal(groupSaid(ruleGroup('all', [rule('a', 1)])), 'All of 1 rule');
});

test('rules changed or left out keep the groups, and a group left empty goes', () => {
  assert.deepEqual(rulesOf(mapRules(parts, (one) => ({ ...one, is: one.is * 10 }))).map((one) => one.is), [10, 20, 30, 40]);
  assert.deepEqual(keptRules(parts, (one) => one.field !== 'c' && one.field !== 'd'), [rule('a', 1), { any: [rule('b', 2)] }]);
  assert.deepEqual(keptRules(parts, (one) => one.field === 'a'), [rule('a', 1)]);
});

test('one builder shows a list of one any group as its parts joined by or, and gives it back so', () => {
  const any = [{ any: [rule('a', 1), rule('b', 2)] }];
  assert.deepEqual(rulesTopOf(any), { join: 'any', parts: [rule('a', 1), rule('b', 2)] });
  assert.deepEqual(rulesTopOf(parts).join, 'all');
  assert.deepEqual(rulesListOf('any', rulesTopOf(any).parts), any);
  assert.deepEqual(rulesListOf('all', parts), parts);
  assert.deepEqual(rulesListOf('any', []), []);
});
