// What the kit says in the console of an app that is being worked on, and not of one that is shipped.

/** Whether this is a build for working on: what a bundler writes in place of `process.env.NODE_ENV`; not where none does. */
export const developing = (): boolean => {
  try {
    return process.env.NODE_ENV !== 'production';
  } catch {
    return false;
  }
};

const told = new Set<string>();

/** Says something once, in a build for working on. */
export function tellOnce(words: string): void {
  if (!developing() || told.has(words)) return;
  told.add(words);
  console.warn(words);
}
