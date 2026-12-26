import { Prose } from 'moonglass/preact/prose.tsx';
const lesson = '<!-- end of cell -->\n# Next step';
export const page = <Prose source={lesson} />; // asks comment-lines: person
