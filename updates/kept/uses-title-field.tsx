import type { ComponentProps } from 'preact';
import { TitleField } from 'moonglass/preact/index.ts';
export const Use = (props: ComponentProps<typeof TitleField>) => <TitleField {...props} />; // asks outside-text-in-fields: person; asks boxes-go-by-what-was-sent: person
