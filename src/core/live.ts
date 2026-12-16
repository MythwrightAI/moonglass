// Whether a part's changed code may take over what the part held (moonglass-159, decision 0181), pure.

/**
 * How a part's code asks for what it holds: each `use…` in its order, with the beginning of what it is first given. Preact
 * keeps a part's state by that order alone, so code that asks in another would be handed another's values, and be wrong
 * with nothing said.
 */
export const asksFor = (part: (...given: never[]) => unknown): string => (part.toString().match(/\buse[A-Z]\w*\)?\([^,;]{0,16}/g) ?? []).map((one) => one.replace(/\s+/g, '')).join('|');
