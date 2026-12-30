import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOST_STARS, RUSH_SECONDS, SpaceField, spaceSettingsOf, spaceSprites, starCount } from '../src/core/space.ts';
import { SPRITE } from '../src/core/weather.ts';

const W = 1280;
const H = 800;
const full = { speed: 1, count: 1 };
const still = { speed: 0, count: 1 };

function field(options = {}): SpaceField {
  const one = new SpaceField({ seed: 4, ...options });
  one.resize(W, H);
  return one;
}

function play(one: SpaceField, seconds: number, pace = full): void {
  for (let t = 0; t < seconds - 1e-9; t += 1 / 30) one.step(1 / 30, pace);
}

const places = (one: SpaceField) => one.stars.map((star) => [star.id, star.sx, star.sy]);

test('there are few stars, by the area and the density, the same for the same seed', () => {
  assert.equal(field().stars.length, starCount(W, H, 1));
  assert.ok(starCount(W, H, 1) >= 80 && starCount(W, H, 1) <= 160, 'few');
  assert.equal(starCount(9000, 9000, 4), MOST_STARS);
  assert.equal(starCount(W, H, 0), 0);
  assert.deepEqual(places(field()), places(field()));
});

test('about a third lie in one band across the page, and a few are blue or warm', () => {
  const one = field({ density: 2 });
  const inBand = one.stars.filter((star) => star.band).length / one.stars.length;
  assert.ok(inBand > 0.22 && inBand < 0.45, `${inBand}`);
  const tinted = one.stars.filter((star) => star.tint !== 0).length / one.stars.length;
  assert.ok(tinted > 0.08 && tinted < 0.35, `${tinted}`);
});

test('the view drifts forward, so stars move out from the middle, the near ones quicker', () => {
  const one = field();
  const near = one.place(W / 2 + 200, H / 2, 0.2);
  const far = one.place(W / 2 + 200, H / 2 + 40, 0.9);
  play(one, 4);
  const moved = (id: number) => one.stars.find((star) => star.id === id)!.sx - (W / 2 + 200);
  assert.ok(moved(far) > 0 && moved(near) > moved(far) * 2, `${moved(near)} ${moved(far)}`);
});

test('a star that passes comes back far away, faded in', () => {
  const one = field();
  const count = one.stars.length;
  const id = one.place(W - 1, H / 2, 0.07);
  play(one, 6);
  assert.equal(one.stars.length, count, 'the number is kept');
  assert.ok(!one.stars.some((star) => star.id === id), 'that one has passed');
  const newest = one.stars.reduce((a, b) => (a.id > b.id ? a : b));
  assert.ok(newest.id > id, 'another came');
  assert.ok(newest.z > 0.5, 'far away');
  one.stars = [newest];
  newest.age = 0;
  one.step(1 / 30, full);
  const early = newest.alpha;
  play(one, 4);
  assert.ok(newest.alpha > early * 3, `${early} then ${newest.alpha}`);
});

test('a rush draws the stars as short lines, ends, and leaves the drift', () => {
  const one = field();
  one.rush();
  play(one, RUSH_SECONDS / 2);
  assert.ok(one.rushing);
  assert.ok(spaceSprites(one, 'dark').some((sprite) => sprite.kind === SPRITE.streak));
  play(one, RUSH_SECONDS / 2 + 0.2);
  assert.ok(!one.rushing);
  assert.ok(spaceSprites(one, 'dark').every((sprite) => sprite.kind === SPRITE.disc));
});

test('a rush takes its 1.7 seconds at the reduced tier too', () => {
  const one = field();
  one.rush();
  play(one, RUSH_SECONDS + 0.1, { speed: 0.5, count: 0.55 });
  assert.ok(!one.rushing);
});

test('with reduced motion nothing moves, the stars stay, and a rush does nothing', () => {
  const one = field();
  one.step(1 / 30, still);
  const before = places(one);
  one.rush();
  one.point(0.5, -0.5);
  play(one, 3, still);
  assert.deepEqual(places(one), before);
  assert.ok(!one.rushing);
  assert.ok(spaceSprites(one, 'dark').length > 40);
});

test('quiet makes it quieter, eased where it moves and at once where it is still', () => {
  const bright = (one: SpaceField) => one.stars.reduce((sum, star) => sum + star.alpha, 0);
  const moving = field();
  moving.step(1 / 30, full);
  const before = bright(moving);
  moving.configure({ seed: 4, quiet: 1 });
  moving.step(1 / 30, full);
  assert.ok(bright(moving) > before * 0.8, 'not all at once');
  play(moving, 5);
  assert.ok(bright(moving) < before * 0.45, `${bright(moving)} of ${before}`);
  const held = field();
  held.step(1 / 30, still);
  const was = bright(held);
  held.configure({ seed: 4, quiet: 1 });
  held.step(1 / 30, still);
  assert.ok(bright(held) < was * 0.45);
});

test('a veiled star is fainter, also beside what is read, and a rush’s line that crosses it', () => {
  const content = { x: 400, y: 300, width: 480, height: 200, radius: 2 };
  const one = field({ keepClear: () => [content] });
  const bare = field();
  const [inside, beside, away] = [
    [640, 400],
    [400 - 6, 400],
    [100, 100],
  ].map(([x, y]) => [one.place(x!, y!, 0.3), bare.place(x!, y!, 0.3)]);
  one.step(1 / 30, still);
  bare.step(1 / 30, still);
  const share = ([a, b]: number[]) => one.stars.find((star) => star.id === a)!.alpha / bare.stars.find((star) => star.id === b)!.alpha;
  assert.ok(share(inside!) <= 0.15, `${share(inside!)}`);
  assert.ok(share(beside!) <= 0.3, `${share(beside!)}`);
  assert.ok(share(away!) > 0.99);
});

test('a mouse moves the view a very little', () => {
  const one = field();
  one.step(1 / 30, full);
  const id = one.place(200, 200, 0.2);
  const still = field();
  still.step(1 / 30, full);
  const other = still.place(200, 200, 0.2);
  one.point(0.5, 0);
  play(one, 4);
  play(still, 4);
  const by = still.stars.find((star) => star.id === other)!.sx - one.stars.find((star) => star.id === id)!.sx;
  assert.ok(by > 2 && by < 20, `${by}`);
});

test('over a light ground there are fainter and fewer, or none at all', () => {
  const one = field();
  one.step(1 / 30, full);
  const dark = spaceSprites(one, 'dark').map((sprite) => ({ ...sprite }));
  const faint = spaceSprites(one, 'faint');
  assert.ok(faint.length < dark.length * 0.75 && faint.length > 0);
  assert.ok(Math.max(...faint.map((sprite) => sprite.alpha)) < 0.5);
  assert.ok(faint.every((sprite) => !sprite.tint), 'no colour on a pale page');
  assert.equal(spaceSprites(one, 'none').length, 0);
});

test('its settings are held to their bounds', () => {
  const got = spaceSettingsOf({ density: 99, speed: -1, quiet: 4 });
  assert.deepEqual([got.density, got.speed, got.quiet], [3, 0, 1]);
  assert.equal(spaceSettingsOf().onLight, 'none');
});

test('a star added by a higher density fades in by the page’s seconds, also at speed nought', () => {
  const one = field();
  one.step(1 / 30, full);
  const had = one.stars.length;
  one.configure({ seed: 4, speed: 0, density: 2 });
  play(one, 4);
  assert.ok(one.stars.length > had);
  assert.ok(one.stars.slice(had).every((star) => star.alpha > 0), 'all of the new ones are there');
});

test('a page turned round has its stars spread over its new size, both ways, also standing still', () => {
  for (const [from, to] of [
    [[400, 800], [800, 400]],
    [[800, 400], [400, 800]],
  ] as const) {
    const one = new SpaceField({ seed: 4, density: 3 });
    one.resize(from[0], from[1]);
    one.step(1 / 30, still);
    one.resize(to[0], to[1]);
    one.step(1 / 30, still);
    const [w, h] = to;
    const share = (is: (star: { sx: number; sy: number }) => boolean) => one.stars.filter(is).length / one.stars.length;
    const sides = [share((s) => s.sx < w * 0.25), share((s) => s.sx > w * 0.75), share((s) => s.sy < h * 0.25), share((s) => s.sy > h * 0.75)];
    assert.ok(sides.every((one) => one > 0.08), `${w} by ${h}: ${sides}`);
    assert.ok(one.stars.every((star) => star.sx > -40 && star.sx < w + 40 && star.sy > -40 && star.sy < h + 40));
  }
});

test('the sky does not look emptied as a rush comes to rest', () => {
  const seen = (one: SpaceField) => spaceSprites(one, 'dark').filter((sprite) => sprite.alpha > 0.06).length;
  for (const seed of [1, 4, 11]) {
    const one = field({ seed });
    play(one, 8);
    const before = seen(one);
    one.rush();
    play(one, RUSH_SECONDS + 0.05);
    assert.ok(seen(one) > before * 0.8, `seed ${seed}: ${seen(one)} of ${before}`);
  }
});

test('a star smaller than every rung draws alike is drawn at that size and fainter for it', () => {
  const one = field();
  one.step(1 / 30, still);
  const bare = spaceSprites(one, 'dark').map((sprite) => ({ ...sprite }));
  const held = spaceSprites(one, 'dark', [], 1.5);
  assert.ok(held.every((sprite) => sprite.vy >= 1.5 - 1e-9));
  const small = bare.find((sprite) => sprite.vy < 1 && sprite.alpha > 0.1)!;
  const same = held.find((sprite) => sprite.x === small.x && sprite.y === small.y);
  assert.ok(!same || same.alpha < small.alpha * 0.8);
});

test('a rush given up (a hidden tab) is not taken up again', () => {
  const one = field();
  one.rush();
  play(one, 0.5);
  one.halt();
  assert.ok(!one.rushing);
  assert.ok(spaceSprites(one, 'dark').every((sprite) => sprite.kind === SPRITE.disc));
});
