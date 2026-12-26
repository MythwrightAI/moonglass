import type { Message, MessageSource } from 'moonglass/core/messages.ts';
import { MessageList } from 'moonglass/preact/index.ts';

export const Channel = ({ source, open }: { source: MessageSource; open: (message: Message) => void }) => <MessageList source={source} label="Messages" onThread={open} />; // asks reply-is-offered-first: person
export const Thread = ({ source }: { source: MessageSource }) => <MessageList source={source} label="Thread" />;
