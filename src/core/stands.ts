// How a list stands (moonglass-214): still being read, refused with the sentence why, known to be empty, or here. An app
// says one of three words for it and the kit works out the fourth, so that "nothing here" is said only of a list known to
// hold nothing. A list whose app has said nothing and which holds nothing is still being read: left out, the mistake is a
// list that goes on loading, which is seen as it is made, and never one that says it is empty while something waits.

/** What an app says of a list: it is still being read, what there is of it is here, or why it could not be read. */
export type Stands = 'reading' | 'here' | { failed: string };

/**
 * What every source of a list may say beside what it holds. What is here already goes on being shown, whatever is said of
 * it: a list read again, or refused as it is, keeps its lines.
 */
export interface SaysStands {
  /** How the list stands. With nothing said, one that holds nothing is taken as still being read. */
  stands?(): Stands | undefined;
  /** Asked by Try again, beside the sentence of one that could not be read; with none, there is no button. */
  again?(): void;
}

/** What is drawn of a list: its lines, its loading look (`unsaid` where no app said so), the sentence why not, or that it is empty. */
export type ListShows = { shows: 'lines' } | { shows: 'empty' } | { shows: 'reading'; unsaid: boolean } | { shows: 'failed'; why: string };

/** How long a list is read before it says so, in milliseconds: one read sooner shows no loading look at all. */
export const READING_AFTER_MS = 300;

/** How long one whose app said nothing is taken as still being read before whoever builds the app is told, in milliseconds. */
export const UNSAID_AFTER_MS = 5000;

/** What is said of a list that could not be read where its app gives no sentence. */
export const NOT_READ = 'This could not be read. Try again in a moment.';

/** What is drawn of a list that holds `count` lines and stands as its app says. */
export function listShows(count: number, stands?: Stands): ListShows {
  if (count > 0) return { shows: 'lines' };
  if (stands === 'here') return { shows: 'empty' };
  if (typeof stands === 'object') return { shows: 'failed', why: stands.failed.trim() || NOT_READ };
  return { shows: 'reading', unsaid: stands === undefined };
}

/** Whether it is known how many there are: not of a list still being read, nor of one that could not be. */
export const isKnown = (one: ListShows): boolean => one.shows === 'lines' || one.shows === 'empty';

/** How many lines `tall` pixels tall fill `room`, at least `least` and at most `most`: how many a loading look draws. */
export function linesToFill(room: number, tall: number, least = 3, most = 12): number {
  if (!(tall > 0) || !(room > 0)) return least;
  return Math.max(least, Math.min(most, Math.floor(room / tall)));
}
