declare const withPaletteScript: () => null; // asks unclosed-tags-read-at-once: person
export const palette = withPaletteScript; // asks unclosed-tags-read-at-once: person
declare const withTourScript: () => null; // asks unclosed-tags-read-at-once: person, asks a-tours-script-goes-first: person
export const tour = withTourScript; // asks unclosed-tags-read-at-once: person, asks a-tours-script-goes-first: person
