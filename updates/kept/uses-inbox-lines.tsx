import type { ComponentProps } from 'preact';
import { InboxLines } from 'moonglass/preact/index.ts';
export const Use = (props: ComponentProps<typeof InboxLines>) => <InboxLines {...props} />; // asks outside-text-in-fields: person; asks inbox-read-reason: person
