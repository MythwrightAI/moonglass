import type { Message, MessageSource } from 'moonglass/core/messages.ts';
import { MessageList } from 'moonglass/preact/index.ts';

export const Channel = ({ source, open }: { source: MessageSource; open: (message: Message) => void }) => <MessageList source={source} label="Messages" onThread={open} />; // asks reply-is-offered-first: person; asks assembly-shell-colours: person; asks list-height: person; asks code-numbers-and-lifetimes: person; asks deep-quotes-and-lists-take-no-room: person; asks own-message-comes-into-sight: person; asks letters-lower-and-higher: person
export const Thread = ({ source }: { source: MessageSource }) => <MessageList source={source} label="Thread" />; // asks letters-lower-and-higher: person; asks assembly-shell-colours: person; asks list-height: person; asks code-numbers-and-lifetimes: person; asks deep-quotes-and-lists-take-no-room: person; asks own-message-comes-into-sight: person
