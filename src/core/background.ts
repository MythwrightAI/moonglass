// What an app does in the background, as a person is shown it and may turn it down (moonglass-139), pure: what runs, the
// three choices, how long a pause lasts, and what the small mark at the window's foot says. The words, the figures and
// what a choice does are the app's.

/** Something running in the background. */
export interface BackgroundItem {
  id: string;
  /** What it is, in the app's words: "Counting what is kept". */
  name: string;
  /** What it is at, or how far, if the app knows: in words, or a count that agrees with any percentage in it. */
  said?: string;
  /** How much of the computer it takes, 0 to 1, where the app measures it; `takes` says it in words. */
  share?: number;
  takes?: string;
}

export type BackgroundChoice = 'on' | 'quiet' | 'paused';
export const BACKGROUND_CHOICES: readonly BackgroundChoice[] = ['on', 'quiet', 'paused'];

/** A choice's name and the line under it; the app may word each itself. */
export interface ChoiceSaid {
  name: string;
  said: string;
}
export const CHOICES_SAID: Readonly<Record<BackgroundChoice, ChoiceSaid>> = {
  on: { name: 'On', said: 'Runs whenever there is something to do.' },
  quiet: { name: 'Quiet while I work', said: 'Waits while you are using this computer, and goes on once you stop.' },
  paused: { name: 'Paused', said: 'Nothing runs while it is paused.' },
};

/** How long a pause lasts, as the app offers it. */
export interface PauseLength {
  id: string;
  name: string;
}

/** A share of the computer in words, whole so it is taken for nothing else (not how far it is), never less than "under 1%". */
export function shareSaid(share: number): string {
  const hundredths = Math.max(0, Math.min(1, share)) * 100;
  return `${hundredths < 1 ? 'under 1%' : `${Math.round(hundredths)}%`} of the computer`;
}

/** What the mark says, and whether there is one: while something runs, or while it is turned down. */
export function markOf(items: readonly BackgroundItem[], choice: BackgroundChoice): { shown: boolean; running: boolean; said: string } {
  const running = items.length > 0 && choice !== 'paused';
  if (running) return { shown: true, running, said: items.length === 1 ? items[0]!.name : `${items.length} things running` };
  if (choice === 'paused') return { shown: true, running, said: 'Background work paused' };
  return { shown: false, running, said: choice === 'quiet' ? 'Background work waits while you work' : 'Nothing running' };
}
