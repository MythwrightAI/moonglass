// The pieces of one file (moonglass-397): a long file is drawn as several DiffViews, each with its real line numbers, and
// those inside one DiffPieces are gone through with one key. n from a piece's last change goes on to the first of the
// next, p back to the last of the one before; only one change among them is marked. The pieces stand in the page's order
// as it is at the press, and one with no change or not shown is passed over. Which change is next is `pieceStep` in
// `core/diff.ts`.
//
//   <DiffPieces>
//     {pieces.map((one) => <DiffView key={one.id} label={one.said} older={one.was} newer={one.now} olderFrom={one.from} newerFrom={one.to} />)}
//   </DiffPieces>

import { createContext, type ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { pieceStep } from '../core/diff.ts';
import { focusLater } from '../core/keyboard.ts';

/** What a DiffView says of itself to the pieces it stands among. */
export interface DiffPiece {
  /** Its lines, where the keys are heard. */
  lines(): HTMLElement;
  changes(): readonly number[];
  at(): number | null;
  /** Marks a change of its own, and brings it into sight. */
  mark(to: number): void;
  letGo(): void;
}

export interface DiffPieceGroup {
  /** Says a piece is there; what it returns says it has gone. */
  add(piece: DiffPiece): () => void;
  /** n or p heard in `piece`'s lines, or a press on one of its arrows. */
  step(piece: DiffPiece, way: 1 | -1, by: 'keys' | 'press'): void;
}

export const DiffPiecesContext = createContext<DiffPieceGroup | null>(null);

function pieceGroup(): DiffPieceGroup {
  const pieces = new Set<DiffPiece>();
  // The keyboard is given a frame after it is asked for: a key pressed meanwhile is still heard where it was.
  let moving: { from: DiffPiece; to: DiffPiece } | null = null;
  // The piece whose arrow was pressed, while no step by the keys has come since.
  let pressed: DiffPiece | null = null;
  const shown = (node: HTMLElement) => (typeof node.checkVisibility === 'function' ? node.checkVisibility({ visibilityProperty: true }) : node.getClientRects().length > 0);
  return {
    add(piece) {
      pieces.add(piece);
      return () => void pieces.delete(piece);
    },
    step(heard, way, by) {
      const all = [...pieces].sort((a, b) => (a.lines().compareDocumentPosition(b.lines()) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      // By the keys it goes on from the piece the keyboard is in. A press begins in the piece pressed too, but goes on from
      // the mark where that piece holds it, or where its arrows were pressed last: one button goes through the whole file.
      const onward = by === 'press' && (heard.at() !== null || pressed === heard);
      pressed = by === 'press' ? heard : null;
      const here = onward ? (all.find((one) => one.at() !== null) ?? heard) : by === 'keys' && moving?.from === heard ? moving.to : heard;
      const next = pieceStep(all.map((one) => ({ changes: one.changes(), at: one.at(), shown: shown(one.lines()) })), all.indexOf(here), way);
      if (!next) return;
      const to = all[next.piece]!;
      for (const one of all) if (one !== to && one.at() !== null) one.letGo();
      to.mark(next.at);
      if (by === 'press' || to === heard) return;
      const move = { from: heard, to };
      moving = move;
      focusLater(() => to.lines(), { still: true });
      requestAnimationFrame(() => {
        if (moving === move) moving = null;
      });
    },
  };
}

/**
 * Goes through all the changes of a file drawn in several DiffViews put inside it: n, p and the arrows go on from one to the next.
 * @also next change, previous change, hunks, a diff in pieces
 * @helper
 */
export function DiffPieces({ children }: { children: ComponentChildren }) {
  const [group] = useState(pieceGroup);
  return <DiffPiecesContext.Provider value={group}>{children}</DiffPiecesContext.Provider>;
}
