import type { ComponentProps } from 'preact';
import { GraphCanvas } from 'moonglass/preact/index.ts';
export const Use = (props: ComponentProps<typeof GraphCanvas>) => <GraphCanvas {...props} />; // asks graph-titles-in-sight: person
