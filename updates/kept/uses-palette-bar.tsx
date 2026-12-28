import type { ComponentProps } from 'preact';
import { PaletteBar } from 'moonglass/preact/index.ts';
export const Use = (props: ComponentProps<typeof PaletteBar>) => <PaletteBar {...props} />; // asks unclosed-tags-read-at-once: person
