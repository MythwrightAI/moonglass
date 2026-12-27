import type { ComponentProps } from 'preact';
import { PageFrame } from 'moonglass/preact/index.ts';
export const Use = (props: ComponentProps<typeof PageFrame>) => <PageFrame {...props} />; // asks unclosed-tags-read-at-once: person
