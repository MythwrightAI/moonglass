import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Phase, PresenceEvent, PresencePlan } from '../src/core/presence.ts';
import { classOf, curveOf, durationsOf, easedAt, outAt, lastsOf, MOTION, motionFrom, msOf, nextPhase, planFrom, planOf, PRESENCE_KINDS, REDUCED_SHARE, rendered, startOf, styleOf } from '../src/core/presence.ts';

const full = { tier: 'full', calm: false } as const;
const moving = planOf('pop', full);

/** The phases a run of events goes through, from a start. */
function run(start: Phase, events: PresenceEvent[], plan: PresencePlan = moving): Phase[] {
  const seen: Phase[] = [start];
  for (const event of events) seen.push(nextPhase(seen.at(-1)!, event, plan));
  return seen;
}

test('at full, a thing plays its kind for the durations the tokens give', () => {
  assert.deepEqual(planOf('slide-left', full), { animate: true, kind: 'slide-left', enter: MOTION.enter, leave: MOTION.leave });
  assert.deepEqual(planOf('pop', full, { enter: 240, leave: 90 }), { animate: true, kind: 'pop', enter: 240, leave: 90 });
});

test('calm motion and the flat tier make appearing and leaving instant, whatever the kind', () => {
  for (const kind of PRESENCE_KINDS) {
    assert.deepEqual(planOf(kind, { tier: 'full', calm: true }), { animate: false, kind, enter: 0, leave: 0 });
    assert.deepEqual(planOf(kind, { tier: 'flat', calm: false }), { animate: false, kind, enter: 0, leave: 0 });
  }
});

test('the reduced tier makes every kind but a drawer a shorter fade; a drawer still slides', () => {
  assert.equal(planOf('drawer', { tier: 'reduced', calm: false }).kind, 'drawer');
  const plan = planOf('slide-up', { tier: 'reduced', calm: false }, { enter: 200, leave: 100 });
  assert.deepEqual(plan, { animate: true, kind: 'fade', enter: 200 * REDUCED_SHARE, leave: 100 * REDUCED_SHARE });
});

test('shown at first, it enters unless asked not to appear, and hidden at first it is gone', () => {
  assert.equal(startOf(true, moving), 'entering');
  assert.equal(startOf(true, moving, false), 'shown');
  assert.equal(startOf(false, moving), 'gone');
  assert.equal(startOf(true, planOf('pop', { tier: 'flat', calm: false })), 'shown');
});

test('shown, it enters and then is shown; hidden, it leaves and is kept in the page until it has left', () => {
  const seen = run('gone', ['show', 'ended', 'hide', 'ended']);
  assert.deepEqual(seen, ['gone', 'entering', 'shown', 'leaving', 'gone']);
  assert.deepEqual(seen.map(rendered), [false, true, true, true, false]);
});

test('asked to show while leaving it comes back, and asked to hide while entering it leaves from there', () => {
  assert.deepEqual(run('leaving', ['show', 'ended']), ['leaving', 'entering', 'shown']);
  assert.deepEqual(run('entering', ['hide', 'ended']), ['entering', 'leaving', 'gone']);
});

test('without motion, showing and hiding go straight to shown and to gone', () => {
  const still = planOf('pop', { tier: 'full', calm: true });
  assert.deepEqual(run('gone', ['show', 'hide'], still), ['gone', 'shown', 'gone']);
});

test('asking again for what is so, or a time up with nothing moving, changes nothing', () => {
  assert.deepEqual(run('shown', ['show', 'ended']), ['shown', 'shown', 'shown']);
  assert.deepEqual(run('gone', ['hide', 'ended']), ['gone', 'gone', 'gone']);
  assert.equal(nextPhase('entering', 'show', moving), 'entering');
  assert.equal(nextPhase('leaving', 'hide', moving), 'leaving');
});

test('entering and leaving last their durations, and shown and gone wait for an event', () => {
  assert.equal(lastsOf('entering', moving), MOTION.enter);
  assert.equal(lastsOf('leaving', moving), MOTION.leave);
  assert.equal(lastsOf('shown', moving), null);
  assert.equal(lastsOf('gone', moving), null);
});

test('a drawer turned round on its way goes back from where it is, in its share of the time', () => {
  const plan = planOf('drawer', full);
  const curve = curveOf('cubic-bezier(0.22, 1, 0.36, 1)');
  assert.deepEqual(curve, [0.22, 1, 0.36, 1]);
  assert.deepEqual(curveOf('steps(4)'), [0.25, 0.1, 0.25, 1]);
  assert.equal(easedAt(curve, 0), 0);
  assert.equal(easedAt(curve, 1), 1);
  assert.ok(Math.abs(easedAt([0, 0, 1, 1], 0.3) - 0.3) < 1e-4, 'a straight easing is its time');
  // Slowing as it arrives: well past half way at half its time.
  assert.ok(easedAt(curve, 0.5) > 0.8);
  assert.equal(outAt('entering', 1, 0, curve), 1);
  assert.equal(outAt('entering', 1, 1, curve), 0);
  assert.equal(outAt('leaving', 0.4, 0, curve), 0.4);
  assert.equal(outAt('leaving', 0.4, 1, curve), 1);
  const turned = outAt('entering', 1, 0.2, curve);
  assert.ok(turned > 0.2 && turned < 0.8);
  assert.equal(planFrom(plan, turned).leave, Math.round(MOTION.leave * (1 - turned)));
  assert.equal(planFrom(plan, turned).enter, Math.round(MOTION.enter * turned));
  assert.deepEqual(planFrom(moving, 0.5), moving, 'only a drawer');
  assert.deepEqual(styleOf(plan, 'leaving', undefined, undefined, 0.375), { '--mg-presence-ms': `${MOTION.leave}ms`, '--mg-presence-from': '0.375' });
  assert.deepEqual(styleOf(plan, 'entering', undefined, undefined, 1), { '--mg-presence-ms': `${MOTION.enter}ms` });
});

test('the classes name the kind the plan plays and the phase', () => {
  assert.equal(classOf(moving, 'entering'), 'mg-presence mg-presence-pop is-entering');
  assert.equal(classOf(planOf('drawer', full), 'entering', 'bottom'), 'mg-presence mg-presence-drawer mg-presence-at-bottom is-entering');
  assert.equal(classOf(planOf('slide-left', { tier: 'reduced', calm: false }), 'leaving'), 'mg-presence mg-presence-fade is-leaving');
});

test('the style carries the phase\'s duration, the origin, a rise from the bottom and a slide\'s distance', () => {
  assert.deepEqual(styleOf(moving, 'entering', 'top right'), { '--mg-presence-ms': `${MOTION.enter}ms`, 'transform-origin': 'top right' });
  assert.deepEqual(styleOf(moving, 'leaving', 'bottom left'), { '--mg-presence-ms': `${MOTION.leave}ms`, 'transform-origin': 'bottom left', '--mg-presence-nudge': '4px' });
  assert.deepEqual(styleOf(moving, 'shown', undefined, '24px'), { '--mg-presence-distance': '24px' });
});

test('durations are read as CSS writes them, falling back to moon glass\'s own', () => {
  assert.equal(msOf('180ms'), 180);
  assert.equal(msOf(' 0.25s '), 250);
  assert.equal(msOf('fast'), null);
  assert.equal(msOf(''), null);
  assert.equal(msOf('-5ms'), null);
  assert.deepEqual(durationsOf('200ms', ''), { enter: 200, leave: MOTION.leave });
  assert.deepEqual(durationsOf(undefined, null), MOTION);
});

test('the motion is read from the root, and the system\'s reduced motion makes it calm on any tier', () => {
  assert.deepEqual(motionFrom({ tier: 'reduced', motion: 'eased' }, false), { tier: 'reduced', calm: false });
  assert.deepEqual(motionFrom({ motion: 'calm' }, false), { tier: 'full', calm: true });
  assert.deepEqual(motionFrom({ tier: 'full' }, true), { tier: 'full', calm: true });
  assert.deepEqual(motionFrom({ tier: 'sparkly' }, false), { tier: 'full', calm: false });
});

test('what the app says of motion wins over the system: on moves, off never does, system follows it', async () => {
  const { calmOf, motionFrom } = await import('../src/core/presence.ts');
  const { applyTier } = await import('../src/core/tiers.ts');
  assert.equal(calmOf('on', true, true), false);
  assert.equal(calmOf('off', false), true);
  assert.equal(calmOf('system', true), true);
  assert.equal(calmOf(undefined, false, true), true);
  assert.equal(motionFrom({ tier: 'full', motionChoice: 'on' }, true).calm, false);
  assert.equal(motionFrom({ tier: 'full', motion: 'calm' }, false).calm, true);
  const root = { dataset: { motionChoice: 'on' } as Record<string, string | undefined> };
  applyTier(root, 'full', true);
  assert.equal(root.dataset.motion, 'eased');
  root.dataset.motionChoice = 'off';
  applyTier(root, 'full', false);
  assert.equal(root.dataset.motion, 'calm');
});
