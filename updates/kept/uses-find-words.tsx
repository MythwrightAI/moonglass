import type { ComponentProps } from 'preact';
import { FindWords } from 'moonglass/preact/index.ts';
export const Use = (props: ComponentProps<typeof FindWords>) => <FindWords {...props} />; // asks outside-text-in-fields: person
