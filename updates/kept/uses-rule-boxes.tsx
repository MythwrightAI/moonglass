import type { ComponentProps } from 'preact';
import { RuleBoxes } from 'moonglass/preact/index.ts';
export const Use = (props: ComponentProps<typeof RuleBoxes>) => <RuleBoxes {...props} />; // asks outside-text-in-fields: person
