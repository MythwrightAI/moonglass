import type { ComponentProps } from 'preact';
import { ShownPage } from 'moonglass/preact/index.ts';
export const Use = (props: ComponentProps<typeof ShownPage>) => <ShownPage {...props} />; // asks unclosed-tags-read-at-once: person
