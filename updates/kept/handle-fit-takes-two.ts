import { handleFit } from 'moonglass/core/writing.ts';

export const narrow = handleFit(30, 1, { pad: 4 }); // asks handle-fit-takes-two: person
export const wide = handleFit(80);
