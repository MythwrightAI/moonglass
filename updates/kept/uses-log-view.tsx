import type { ComponentProps } from 'preact';
import { LogView } from 'moonglass/preact/index.ts';
export const Use = (props: ComponentProps<typeof LogView>) => <LogView {...props} />; // asks list-height: person
