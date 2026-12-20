import { reactedSaid } from 'moonglass/core/emoji.ts';
import type { Reaction } from 'moonglass/core/emoji.ts';

export const tip = (one: Reaction) => reactedSaid(one, 'Thumbs up'); // asks reacted-said-is-handed-the-emoji: person
