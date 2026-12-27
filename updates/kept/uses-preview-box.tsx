import type { ComponentProps } from 'preact';
import { PreviewBox } from 'moonglass/preact/index.ts';
export const Use = (props: ComponentProps<typeof PreviewBox>) => <PreviewBox {...props} />; // asks unclosed-tags-read-at-once: person
