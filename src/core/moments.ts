// A moment as Mythwright's tables write one (gap 109): a column of times shows how long ago each was (`5m ago`, `3d
// ago`), exactly when on pointing at it (`29 Nov 2026, 10:07 PM MST`), in the reader's zone and on their clock of twelve
// hours or twenty-four; and it is sorted by the moment, never by its words. Pure, with cases (`test/moments.test.ts`).

/** How the reader writes a time: their zone (the browser's where none is said) and a clock of 12 hours or 24. */
export interface ReaderClock {
  zone?: string;
  hours?: '12h' | '24h';
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n: number) => String(n).padStart(2, '0');

/** A moment's parts in a zone, with the zone's short name then (`MST`, `UTC`). */
export function partsIn(ms: number, zone?: string): { year: number; month: number; day: number; hour: number; minute: number; name: string } {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23', timeZoneName: 'short' }).formatToParts(ms);
  const part = (type: string) => parts.find((one) => one.type === type)?.value ?? '';
  return { year: Number(part('year')), month: Number(part('month')), day: Number(part('day')), hour: Number(part('hour')) % 24, minute: Number(part('minute')), name: part('timeZoneName') };
}

/** A time of day as the reader writes it: `10:07 PM MST`, or `22:07 MST` on a clock of 24 hours. */
export function timeSaidIn(ms: number, clock: ReaderClock = {}): string {
  const at = partsIn(ms, clock.zone);
  if (clock.hours === '24h') return `${two(at.hour)}:${two(at.minute)} ${at.name}`;
  const hour = at.hour % 12 === 0 ? 12 : at.hour % 12;
  return `${hour}:${two(at.minute)} ${at.hour < 12 ? 'AM' : 'PM'} ${at.name}`;
}

/** A moment exactly, in the reader's zone: `29 Nov 2026, 10:07 PM MST`. */
export function exactly(ms: number, clock: ReaderClock = {}): string {
  const at = partsIn(ms, clock.zone);
  return `${at.day} ${MONTHS[at.month - 1]} ${at.year}, ${timeSaidIn(ms, clock)}`;
}

/** How long ago a moment was, in a few words: `just now`, `5m ago`, `2h ago`, `3d ago`. */
export function since(ms: number, now = Date.now()): string {
  const passed = now - ms;
  if (passed < 45_000) return 'just now';
  if (passed < 3_600_000) return `${Math.max(1, Math.round(passed / 60_000))}m ago`;
  if (passed < 86_400_000) return `${Math.round(passed / 3_600_000)}h ago`;
  return `${Math.round(passed / 86_400_000)}d ago`;
}

/** A cell's moment: its milliseconds where it holds a finite number, or a time written ISO's way; null where neither. */
export function momentOf(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) && value !== 0 ? value : null;
  if (typeof value === 'string' && value.trim()) {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

/** Read the civil date as written. Converting the instant to the reader's zone could move the calendar's selected day. */
export function dateInWords(value: string, hours: ReaderClock['hours'] = '12h'): string {
  const match = /^(\d{4}-\d\d-\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d)(?:\.\d+)?)?(Z|([+-])(\d\d)(?::?(\d\d))?)?)?$/.exec(value);
  if (!match) return value;
  const [, day, hour, minute, second, zone, sign, offset, rest = '00'] = match;
  const date = new Date(day + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day) return value;
  const words = date.toLocaleDateString('en-GB', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' });
  if (!hour) return words;
  const h = Number(hour);
  if (h > 23 || Number(minute) > 59 || Number(second) > 59 || Number(offset ?? 0) > 23 || Number(rest) > 59) return value;
  // Parts of a second are for a computer: the box shows them once it is written in.
  const seconds = Number(second) ? ':' + second : '';
  const time = hours === '24h' ? hour + ':' + minute + seconds : (h % 12 || 12) + ':' + minute + seconds + (h < 12 ? ' AM' : ' PM');
  const suffix = !zone ? '' : zone === 'Z' || (Number(offset) === 0 && rest === '00') ? ' UTC' : ' UTC' + sign + Number(offset) + (rest === '00' ? '' : ':' + rest);
  return words + ', ' + time + suffix;
}
