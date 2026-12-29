import type { Reply } from 'moonglass/core/replies.ts';
import { Replies } from 'moonglass/preact/index.ts';

export const Talk = ({ replies }: { replies: Reply[] }) => <Replies replies={replies} />; // asks letters-lower-and-higher: person; asks sent-box-keeps-what-was-typed: person; asks a-reply-says-whose-clock: line; asks no-spelling-unless-asked: line; asks assembly-shell-colours: person; asks code-numbers-and-lifetimes: person; asks deep-quotes-and-lists-take-no-room: person
export const Timed = ({ replies }: { replies: Reply[] }) => <Replies replies={replies} time={(at) => String(at)} />; // asks letters-lower-and-higher: person; asks sent-box-keeps-what-was-typed: person; asks no-spelling-unless-asked: line; asks assembly-shell-colours: person; asks code-numbers-and-lifetimes: person; asks deep-quotes-and-lists-take-no-room: person
