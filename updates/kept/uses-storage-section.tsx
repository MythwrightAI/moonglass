import type { ComponentProps } from 'preact';
import { Breakdown, StorageSection } from 'moonglass/preact/index.ts';
export const Use = (props: ComponentProps<typeof StorageSection>) => <StorageSection {...props} />; // asks amount-colours-by-place: person
export const Lines = (props: ComponentProps<typeof Breakdown>) => <Breakdown {...props} />;
