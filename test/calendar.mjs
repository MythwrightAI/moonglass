// A calendar's week and day (decision 0063), on the demo's Deliveries (Alt+V): the week from Monday, each delivery at
// its time and those at once side by side, a slot with no time in its day's strip; the keys along the days and into a
// day's rows, Alt and the arrows moving one a quarter hour or a day, a move the yard refuses said in a sentence; a drag
// to another day and time landing on the quarter hour, a drag taken back by Esc, a drop in a day's strip; the span by
// M, W and D and by pointer; Enter opening one. Its shot `calendar-week` is held to a baseline.
//
//   node test/calendar.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('calendar', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+v');
  const week = '.mg-view:not([hidden]) .mg-week';
  await page.waitForSelector(`${week} .mg-week-timed`);
  const title = () => page.evaluate(() => document.querySelector('.mg-view:not([hidden]) .mg-month-name')?.textContent);
  const toast = () => page.evaluate(() => [...document.querySelectorAll('.mg-toast-text')].map((one) => one.textContent).at(-1) ?? null);
  const MASK = ['.mg-topbar .mg-spark', '.mg-toasts'];
  /** A row's day and time, as the calendar draws it. */
  const where = (car) =>
    page.evaluate(
      ([week, car]) => {
        const row = [...document.querySelectorAll(`${week} .mg-week-row`)].find((one) => one.querySelector('.mg-week-name')?.textContent === car);
        if (!row) return null;
        const column = row.closest('[data-column], [data-strip]');
        return { day: column?.dataset.column ?? column?.dataset.strip, time: row.querySelector('.mg-week-time')?.textContent ?? null, focused: document.activeElement === row };
      },
      [week, car],
    );
  const waitWhere = (car, day, time) => page.waitForFunction(([week, car, day, time]) => {
    const row = [...document.querySelectorAll(`${week} .mg-week-row`)].find((one) => one.querySelector('.mg-week-name')?.textContent === car);
    const column = row?.closest('[data-column], [data-strip]');
    return row && (column?.dataset.column ?? column?.dataset.strip) === day && (row.querySelector('.mg-week-time')?.textContent ?? null) === time;
  }, [week, car, day, time], { timeout: 5000 }).catch(() => {});

  // The week from Monday; each timed row at its hour, rows at once side by side; a slot with no time in its strip.
  const laid = await page.evaluate((week) => {
    const box = document.querySelector(week);
    const hour = parseFloat(getComputedStyle(box).getPropertyValue('--mg-week-hour'));
    const rows = [...box.querySelectorAll('.mg-week-timed')];
    const off = rows.map((row) => {
      const [h, m] = row.querySelector('.mg-week-time').textContent.split(':').map(Number);
      return Math.abs(row.offsetTop - ((h * 60 + m) / 60) * hour);
    });
    const narrow = rows.filter((row) => row.getBoundingClientRect().width < row.closest('.mg-week-column').getBoundingClientRect().width * 0.6).length;
    return { days: [...box.querySelectorAll('.mg-week-day')].map((one) => one.dataset.day), worst: Math.max(...off), narrow, hour, strip: [...box.querySelectorAll('[data-strip="2027-01-06"] .mg-week-name')].map((one) => one.textContent) };
  }, week);
  said((await title()) === '4 – 10 January 2027' && laid.days[0] === '2027-01-04' && laid.days.length === 7, `the week from Monday (${await title()})`);
  said(laid.worst < 1 && laid.narrow >= 2 && laid.strip.includes('VF-1256'), `each delivery at its time (${laid.worst.toFixed(1)} px off at worst, ${laid.hour} px an hour), ${laid.narrow} side by side, a day's slot in its strip (${laid.strip.join(', ')})`);

  // The keys: a day across, into its rows, Alt and the arrows moving one; the keyboard stays on it.
  await page.click(`${week} [data-day="2027-01-06"]`);
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.activeElement?.dataset.day === '2027-01-07', null, { timeout: 3000 }).catch(() => {});
  const onDay = await page.evaluate(() => document.activeElement?.dataset.day);
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => document.activeElement?.dataset.row !== undefined, null, { timeout: 3000 }).catch(() => {});
  const car = await page.evaluate(() => document.activeElement?.querySelector('.mg-week-name')?.textContent);
  const before = await where(car);
  await page.keyboard.press('Alt+ArrowDown');
  const [h, m] = before.time.split(':').map(Number);
  const later = `${String(Math.floor((h * 60 + m + 15) / 60)).padStart(2, '0')}:${String((m + 15) % 60).padStart(2, '0')}`;
  await waitWhere(car, '2027-01-07', later);
  await page.keyboard.press('Alt+ArrowRight');
  await waitWhere(car, '2027-01-08', later);
  await page.waitForFunction(() => document.activeElement?.dataset.row !== undefined, null, { timeout: 3000 }).catch(() => {});
  const after = await where(car);
  said(onDay === '2027-01-07' && after?.day === '2027-01-08' && after.time === later && after.focused, `→ and ↓ go to a day's row; Alt+↓ moves ${car} to ${later}, Alt+→ to the next day, the keyboard on it (${after?.day} ${after?.time})`);

  // A Sunday refused, in a sentence; the row stays.
  await page.keyboard.press('Alt+ArrowRight');
  await waitWhere(car, '2027-01-09', later);
  await page.keyboard.press('Alt+ArrowRight');
  await page.waitForSelector(`${week} .mg-week-refused`, { timeout: 3000 }).catch(() => {});
  const refused = await page.locator(`${week} .mg-week-refused`).textContent().catch(() => null);
  said(refused === 'The yard is shut on Sundays: choose another day.' && (await where(car))?.day === '2027-01-09', `a move the yard refuses is said (${refused}), the row where it was`);

  // Enter opens it.
  await page.keyboard.press('Enter');
  await page.waitForFunction((car) => [...document.querySelectorAll('.mg-toast-text')].some((one) => one.textContent.startsWith(car)), car, { timeout: 3000 }).catch(() => {});
  said((await toast())?.startsWith(`${car}: `), `Enter opens the delivery (${await toast()})`);

  // A drag to Monday at two, landing on the quarter hour; a drag taken back by Esc; a drop in a day's strip.
  const box = async (selector) => page.locator(selector).boundingBox();
  const drag = async (name, column, minutes, { escape = false, strip = false } = {}) => {
    const row = page.locator(`${week} .mg-week-row`, { has: page.locator('.mg-week-name', { hasText: new RegExp(`^${name}$`) }) });
    await row.scrollIntoViewIfNeeded();
    const from = await row.boundingBox();
    await page.mouse.move(from.x + 10, from.y + 4);
    await page.mouse.down();
    await page.mouse.move(from.x + 30, from.y + 24, { steps: 3 });
    const target = await box(strip ? `${week} [data-strip="${column}"]` : `${week} [data-column="${column}"]`);
    const y = strip ? target.y + target.height / 2 : target.y + (minutes / 60) * laid.hour + 4;
    await page.mouse.move(target.x + target.width / 2, y, { steps: 6 });
    await page.waitForFunction((week) => document.querySelector(`${week} .mg-week-ghost, ${week} [data-dropping="true"]`), week, { timeout: 3000 }).catch(() => {});
    if (escape) await page.keyboard.press('Escape');
    await page.mouse.up();
  };
  await page.evaluate((week) => (document.querySelector(`${week} .mg-week-hours`).scrollTop = 0), week);
  const dragged = laid.strip.length ? (await page.evaluate((week) => document.querySelector(`${week} [data-column="2027-01-05"] .mg-week-name`)?.textContent, week)) : null;
  const was = await where(dragged);
  await drag(dragged, '2027-01-08', 9 * 60, { escape: true });
  await page.waitForTimeout(0);
  const kept = await where(dragged);
  await drag(dragged, '2027-01-04', 9 * 60 + 30);
  await waitWhere(dragged, '2027-01-04', '09:30');
  const dropped = await where(dragged);
  said(kept?.day === was?.day && kept?.time === was?.time && dropped?.day === '2027-01-04' && dropped.time === '09:30', `a drag taken back by Esc stays (${kept?.day} ${kept?.time}); one dropped lands on Monday at 09:30 (${dropped?.day} ${dropped?.time})`);
  await drag(dragged, '2027-01-08', 0, { strip: true });
  await waitWhere(dragged, '2027-01-08', null);
  const inStrip = await where(dragged);
  said(inStrip?.day === '2027-01-08' && inStrip.time === null, `dropped in a day's strip, it keeps only the day (${inStrip?.day})`);

  // The span: D a day, M the month, W the week again; and by pointer.
  await page.click(`${week} [data-day="2027-01-06"]`);
  await page.keyboard.press('d');
  await page.waitForFunction(() => document.querySelector('.mg-view:not([hidden]) .mg-week')?.dataset.span === 'day', null, { timeout: 3000 }).catch(() => {});
  const dayTitle = await title();
  const dayColumns = await page.locator(`${week} .mg-week-column`).count();
  await page.keyboard.press('m');
  await page.waitForSelector('.mg-view:not([hidden]) .mg-month-grid', { timeout: 3000 }).catch(() => {});
  const monthTitle = await title();
  await page.keyboard.press('w');
  await page.waitForSelector(week, { timeout: 3000 }).catch(() => {});
  const back = await title();
  await page.click('.mg-view:not([hidden]) .mg-month-spans [role="radio"]:has-text("Day")');
  await page.waitForFunction(() => document.querySelector('.mg-view:not([hidden]) .mg-week')?.dataset.span === 'day', null, { timeout: 3000 }).catch(() => {});
  const clicked = await page.locator(`${week} .mg-week-column`).count();
  await page.click('.mg-view:not([hidden]) .mg-month-spans [role="radio"]:has-text("Week")');
  await page.waitForFunction(() => document.querySelector('.mg-view:not([hidden]) .mg-week')?.dataset.span === 'week', null, { timeout: 3000 }).catch(() => {});
  said(/Wednesday,? 6 January 2027/.test(dayTitle ?? '') && dayColumns === 1 && monthTitle === 'January 2027' && back === '4 – 10 January 2027' && clicked === 1, `D shows a day (${dayTitle}), M the month (${monthTitle}), W the week (${back}); the span by pointer too`);

  await page.evaluate((week) => (document.querySelector(`${week} .mg-week-hours`).scrollTop = 8 * 44 - 22), week);
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(700, 845);
  await pictures.look(page, 'calendar-week', { mask: MASK });

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('calendar'));
