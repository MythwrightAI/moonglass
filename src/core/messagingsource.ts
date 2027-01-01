// What a messaging app is fed by (moonglass-430, decision 0232): a `MessagingSource` of plain values, the app's. It names one
// main agent, whose conversation is home, and gives the channels and boards in which the others work, who is at work, what
// waits on the person, what was made, and what is found. Every change is asked of it, and it answers yes, or no with a
// sentence. What an app does not know it says so, by null or by leaving it out: that is never drawn as none. The rules over
// these values are `messaging.ts`.

import type { SomeoneKind } from './avatar.ts';
import type { CommentSource } from './comments.ts';
import type { DoingStep } from './doing.ts';
import type { Asked } from './finding.ts';
import type { Message, MessageSource } from './messages.ts';
import type { SaysStands } from './stands.ts';
import type { Answer } from './windowed.ts';

/** Whether somebody is there: here, at work on something, away for now, or not here. Left out, it is not known. */
export type Here = 'here' | 'working' | 'away' | 'off';

export interface MessagingSpace {
  id: string;
  name: string;
}

/** A name and a value, a line of a card or of what is known of somebody. */
export interface MessagingFact {
  name: string;
  value: string;
}

export interface MessagingPerson {
  id: string;
  name: string;
  kind?: SomeoneKind;
  picture?: string;
  here?: Here;
  /** What they do, in a line. */
  says?: string;
  /** More of them, shown as they are opened. */
  facts?: readonly MessagingFact[];
}

interface Counted {
  /** How many are unread; null where the app does not know, which is not none. */
  unread?: number | null;
}

/** The main agent, whom a person talks with: its conversation is home. */
export interface MessagingMain extends Counted {
  id: string;
  name: string;
  says?: string;
  /** When the reader last read home: the line before what is new. */
  lastRead?: number | null;
}

/** A channel, or the direct messages with one person or agent. */
export interface MessagingRoom extends Counted {
  id: string;
  name: string;
  kind: 'channel' | 'direct';
  /** What a channel is for, in a line. */
  about?: string;
  /** Who a direct one is with. */
  person?: string;
  /** Who is in a channel, by id. */
  members?: readonly string[];
  lastRead?: number | null;
  /** Finished and put away: listed in the archive, read and found as ever. */
  archived?: boolean;
}

/**
 * A board of the list: what stands on it is the thing of the same id (`thing`), a list of tasks as in a message's card, or a
 * thing of the app's own kind that the app draws (`MessagingDrawn.board`).
 */
export interface MessagingBoard extends Counted {
  id: string;
  name: string;
  about?: string;
  archived?: boolean;
}

/** A conversation or a board: what stands in the middle. */
export type MessagingWhere = { at: 'home' } | { at: 'room'; room: string } | { at: 'board'; board: string };

/** Something that waits on the person: it stands in home, at `message`. */
export interface MessagingWaiting {
  id: string;
  says: string;
  message: string;
}

/** What an agent is at now, and the channel or board it is at it in. */
export interface MessagingWork {
  agent: string;
  steps: readonly DoingStep[];
  where?: MessagingWhere;
}

/** A press of the app's: what it says, and what it does. */
export interface MessagingPress {
  label: string;
  run(): void;
}

/** Why nothing can be written: a sentence in the box's place, with the one press that would help. */
export interface MessagingClosed {
  says: string;
  press?: MessagingPress;
  /** Nobody is signed in: everything the page holds is let go of at once, and the first screen says why. */
  nobody?: boolean;
}

/** The quiet line under the first screen's box: words, what may be pressed, a second sentence. */
export interface MessagingQuiet {
  says: string;
  /**
   * One press, or several in the order they are drawn; an empty list is none. The labels in a line differ: a press is known by
   * its label, so that the one the keyboard is on stays under it as another comes beside it.
   */
  press?: MessagingPress | readonly MessagingPress[];
  then?: string;
}

/** What may be pressed of a thing that was made: a question's answers, what stands at the foot of a document. */
export interface MessagingAct {
  id: string;
  label: string;
}

interface Made {
  id: string;
  title: string;
  /** A few quiet words after the title. */
  says?: string;
  /** Lines of its card, over what is pressed. */
  facts?: readonly MessagingFact[];
  /** What may be pressed, at the foot of what is opened (a question's on its card too); asked of the source's `answer`. */
  acts?: readonly MessagingAct[];
  /** The act that was answered, by id; none while it waits. */
  answered?: string | null;
  /** Who answered it, by id. */
  by?: string | null;
}

export interface MessagingDocument extends Made {
  kind: 'document';
  /** Its words, in Markdown. */
  text: string;
}

export interface MessagingTask {
  id: string;
  title: string;
  column: string;
  /** Who has it, by id. */
  who?: string | null;
}

export interface MessagingTasks extends Made {
  kind: 'tasks';
  columns: readonly { id: string; name: string; done?: boolean }[];
  tasks: readonly MessagingTask[];
}

export interface MessagingQuestion extends Made {
  kind: 'question';
  acts: readonly MessagingAct[];
}

/** Somebody who joined, by their id among the people. */
export interface MessagingJoined extends Made {
  kind: 'joined';
  person: string;
}

/** A kind of the app's own, registered by its name; whatever else it holds is the app's. */
export interface MessagingOther extends Made {
  kind: `app:${string}`;
  data?: unknown;
}

/** What is made, said in a conversation as a small card, and opened at the right where its kind says how. */
export type MessagingThing = MessagingDocument | MessagingTasks | MessagingQuestion | MessagingJoined | MessagingOther;

/** A line of the app's own at its place in time, which is no message: nobody said it, and it is never unread. */
export interface MessagingLine {
  id: string;
  at: number;
  says?: string;
  made?: readonly MessagingThing[];
}

/** What may be done with a message, shown as it is pointed at; asked of its conversation's `act`. */
export interface MessagingMessageAct {
  id: string;
  label: string;
  /** A `Glyph`'s name. */
  icon: string;
}

/** Something found: `to` is where it is (`addressOfMessaging`), a message or a card marked there. */
export interface MessagingFound {
  id: string;
  title: string;
  said?: string;
  kind: 'message' | 'channel' | 'board' | 'card' | 'document' | 'person';
  where?: string;
  to: string;
}

/** What is sent: from the box of a conversation, or of a thread in it. */
export interface MessagingSent {
  where: MessagingWhere;
  /** The message whose thread it is said in. */
  thread?: string;
  text: string;
  files: readonly File[];
}

/**
 * The lists are read as the app draws, and again each time `listen` tells; `home`, `messages` and `thread` give the same
 * source for the same conversation each time they are asked. `stands` is how the list of channels and boards stands,
 * `home().stands` how home does: while either is still read, nothing is shown as empty.
 */
export interface MessagingSource extends SaysStands {
  space(): MessagingSpace;
  /** Every space there is to go to; the one in use alone where not given. One whose home holds nothing begins at the first screen. */
  spaces?(): readonly MessagingSpace[];
  chooseSpace?(id: string): void;
  /** Why nothing can be written now; null where it can. */
  closed?(): MessagingClosed | null;
  /** The reader, by id. */
  me(): string;
  /** The agent a person talks with, and what it is called; both empty will do while nobody is signed in. */
  main(): MessagingMain;
  /** Where there is more than one to choose from on the first screen: their ids among the people. */
  mains?(): readonly string[];
  chooseMain?(id: string): void;
  /** The line under the first screen's box; who answers, where not given. */
  quiet?(): MessagingQuiet | null;
  /** The conversation with the main agent. */
  home(): MessageSource;
  people(): readonly MessagingPerson[];
  rooms(): readonly MessagingRoom[];
  boards?(): readonly MessagingBoard[];
  /** What waits on the reader; null where the app does not know, which is not none. */
  waiting(): readonly MessagingWaiting[] | null;
  /** Who is at work: the main agent's own steps, and those of the others. */
  work(): readonly MessagingWork[];
  messages(room: string): MessageSource;
  thread(where: MessagingWhere, message: string): MessageSource;
  /** The app's own lines of a conversation. */
  lines?(where: MessagingWhere): readonly MessagingLine[];
  /** Where the app takes no files: the sentence that says so. With none said, files may be sent. */
  noFiles?: string;
  /**
   * Yes, or no with a sentence, which gives the words back to the box. One that may have arrived is a yes, and its message
   * says so (`Message.unsure`): given back, it would be said twice.
   */
  send(said: MessagingSent): Answer | Promise<Answer>;
  /** The things a message says were made, drawn as cards under its words. */
  made(message: Message): readonly MessagingThing[];
  thing(id: string): MessagingThing | null;
  /** One of a thing's acts pressed: a question answered. */
  answer?(thing: string, act: string): Answer | Promise<Answer>;
  /** The comments beside a document's words; null where it takes none. */
  comments?(thing: string): CommentSource | null;
  acts?(message: Message): readonly MessagingMessageAct[];
  /** What is found in every channel, board and document, by the words asked for. */
  find?(asked: Asked): readonly MessagingFound[] | Promise<readonly MessagingFound[]>;
  /** The first message of a day (`2026-12-30`) or after it, by id; null where there is none. */
  day?(where: MessagingWhere, day: string): string | null | Promise<string | null>;
  /** Puts a channel or a board in the archive, or takes it out. */
  archive?(where: MessagingWhere, on: boolean): Answer | Promise<Answer>;
  /** What is being read now, told as it comes into sight; null while nothing is. */
  read?(where: MessagingWhere | null): void;
  listen(heard: () => void): () => void;
}
