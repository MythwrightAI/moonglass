import type { InboxSource } from 'moonglass/core/inbox.ts';
import { InboxLines } from 'moonglass/preact/index.ts';

export const Side = ({ source }: { source: InboxSource }) => <InboxLines source={source} label="Inbox" look="side" />; // asks an-inbox-line-has-two-buttons: line; asks outside-text-in-fields: person; asks inbox-read-reason: person
export const List = ({ source }: { source: InboxSource }) => <InboxLines source={source} label="Inbox" />; // asks outside-text-in-fields: person; asks inbox-read-reason: person
