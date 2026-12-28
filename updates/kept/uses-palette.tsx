import type { ComponentProps } from 'preact';
import { Palette } from 'moonglass/preact/index.ts';
export const Use = (props: ComponentProps<typeof Palette>) => <Palette {...props} />; // asks palette-composition: person; asks pressed-line-keys: person
