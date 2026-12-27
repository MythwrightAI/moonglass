import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addMonths, colourStep, dateStep, hexOf, hsvOf, monthGrid, offered, readColour, readDay, rgbOf, tagKey } from '../src/core/field.ts';
import { alphaKept, colourWritten, readColourAlpha } from '../src/core/field.ts';

test('a month is laid out as weeks from Monday, the days either side filling them', () => {
  const december = monthGrid(2026, 12);
  assert.equal(december.length, 5);
  assert.deepEqual(december[0], ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
  assert.equal(december.at(-1)!.at(-1), '2027-01-03');
  assert.equal(monthGrid(2026, 12, 0)[0]![0], '2026-11-29', 'from Sunday');
});

test('the keys move the day: a day, a week, a month (a year with Shift), the week’s ends', () => {
  assert.equal(dateStep('2026-12-31', 'ArrowRight'), '2027-01-01');
  assert.equal(dateStep('2026-12-13', 'ArrowUp'), '2026-12-06');
  assert.equal(dateStep('2026-01-31', 'PageDown'), '2026-02-28', 'held to the month’s last day');
  assert.equal(dateStep('2026-12-13', 'PageUp', true), '2025-12-13');
  assert.equal(dateStep('2026-12-13', 'Home'), '2026-12-07', 'Monday');
  assert.equal(dateStep('2026-12-13', 'End'), '2026-12-13', 'Sunday');
  assert.equal(dateStep('2026-12-13', 'a'), null);
  assert.equal(addMonths('2024-01-31', 1), '2024-02-29');
});

test('a date is read as ISO, day first, or a word; anything else says how to write one', () => {
  const today = '2026-12-13';
  assert.deepEqual(readDay('2026-12-24', today), { day: '2026-12-24' });
  assert.deepEqual(readDay('24/12/2026', today), { day: '2026-12-24' });
  assert.deepEqual(readDay('Tomorrow', today), { day: '2026-12-14' });
  assert.match((readDay('next week', today) as { problem: string }).problem, /write it as 2026-12-13/);
  assert.match((readDay('2026-02-30', today) as { problem: string }).problem, /no 30 in month 2/);
});

test('a colour reads from hex and rgb(), and goes round through hue, saturation and value unchanged', () => {
  assert.deepEqual(readColour('#46e3ff'), { r: 70, g: 227, b: 255 });
  assert.deepEqual(readColour('#fa0'), { r: 255, g: 170, b: 0 });
  assert.deepEqual(readColour('rgb(1, 2, 3)'), { r: 1, g: 2, b: 3 });
  assert.equal(readColour('teal'), null);
  for (const hex of ['#46e3ff', '#ff6b4a', '#1b1f2a', '#7a5cff', '#000000', '#ffffff']) assert.equal(hexOf(rgbOf(hsvOf(readColour(hex)!))), hex);
});

test('the arrows move a colour’s point in its square, a hundredth or with Shift a tenth, kept inside it', () => {
  assert.deepEqual(colourStep({ h: 10, s: 0.5, v: 0.5 }, 'ArrowRight'), { h: 10, s: 0.51, v: 0.5 });
  assert.deepEqual(colourStep({ h: 10, s: 0.5, v: 0.95 }, 'ArrowUp', true), { h: 10, s: 0.5, v: 1 });
  assert.equal(colourStep({ h: 10, s: 0.5, v: 0.5 }, 'x'), null);
});

test('a tag box adds words on Enter or a comma, once only, and Backspace takes the last away when nothing is typed', () => {
  assert.deepEqual(tagKey(['red'], ' blue ', 'Enter'), { tags: ['red', 'blue'], words: '' });
  assert.deepEqual(tagKey(['red'], 'Red', ','), { tags: ['red'], words: '' });
  assert.deepEqual(tagKey(['red', 'blue'], '', 'Backspace'), { tags: ['red'], words: '' });
  assert.equal(tagKey(['red'], 'bl', 'Backspace'), null);
  assert.equal(tagKey([], '', 'Enter'), null);
  assert.deepEqual(offered(['Coupe', 'Estate', 'Hatch', 'Van'], ['Van'], 'at'), ['Estate', 'Hatch']);
  assert.deepEqual(offered(['Coupe', 'Estate', 'Hatch', 'Van'], ['Van'], 'e'), ['Estate', 'Coupe']);
});

test('a colour is read with its transparency, in hex of four and eight digits and rgba, and the form it came in', () => {
  assert.deepEqual(readColourAlpha('#1e90ff80'), { rgb: { r: 30, g: 144, b: 255 }, a: 128 / 255, written: 'hex' });
  assert.deepEqual(readColourAlpha('#f008'), { rgb: { r: 255, g: 0, b: 0 }, a: 136 / 255, written: 'hex' });
  assert.deepEqual(readColourAlpha('#c8641e'), { rgb: { r: 200, g: 100, b: 30 }, a: 1, written: 'hex' });
  assert.deepEqual(readColourAlpha('rgba(10, 20, 30, 0.25)'), { rgb: { r: 10, g: 20, b: 30 }, a: 0.25, written: 'rgb' });
  assert.deepEqual(readColourAlpha('rgb(10 20 30 / 50%)'), { rgb: { r: 10, g: 20, b: 30 }, a: 0.5, written: 'rgb' });
  assert.equal(readColourAlpha('rgba(10, 20, 30, 2)'), null);
  assert.equal(readColourAlpha('rgb(300, 0, 0)'), null);
  assert.equal(readColourAlpha('teal'), null);
});

test('a colour is written back as it came: solid with no alpha added, see-through as eight digits or rgba', () => {
  assert.equal(colourWritten({ r: 200, g: 100, b: 30 }, 1), '#c8641e');
  assert.equal(colourWritten({ r: 30, g: 144, b: 255 }, 128 / 255), '#1e90ff80');
  assert.equal(colourWritten({ r: 30, g: 144, b: 255 }, 0), '#1e90ff00');
  assert.equal(colourWritten({ r: 10, g: 20, b: 30 }, 0.25, 'rgb'), 'rgba(10, 20, 30, 0.25)');
  assert.equal(colourWritten({ r: 10, g: 20, b: 30 }, 1, 'rgb'), 'rgb(10, 20, 30)');
  const seen = readColourAlpha('#1e90ff80')!;
  assert.equal(colourWritten(seen.rgb, seen.a, seen.written), '#1e90ff80');
  assert.equal(alphaKept(0.5), 128 / 255);
});

test('a picker can keep six weeks without lengthening other month grids', () => {
  assert.equal(monthGrid(2026, 12, 1, 6).at(-1)!.at(-1), '2027-01-10');
  assert.equal(monthGrid(2021, 2, 1, 6).length, 6);
});
