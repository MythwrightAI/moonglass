import type { ComponentProps } from 'preact';
import { TextBox } from 'moonglass/preact/index.ts';
export const Use = (props: ComponentProps<typeof TextBox>) => <TextBox {...props} />; // asks outside-text-in-fields: person
