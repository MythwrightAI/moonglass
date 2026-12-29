import { parseInline, parseMarkdown } from 'moonglass/core/markdown.ts';
export const blocksOf = (source: string) => parseMarkdown(source).blocks; // asks markdown-values-sub-and-sup: person; asks comment-lines: person
export const piecesOf = (line: string) => parseInline(line).map((one) => one.kind); // asks markdown-values-sub-and-sup: person
