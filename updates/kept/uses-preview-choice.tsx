import type { ComponentProps } from 'preact';
import { PreviewChoice } from 'moonglass/preact/index.ts';
export const Use = (props: ComponentProps<typeof PreviewChoice>) => <PreviewChoice {...props} />; // asks unclosed-tags-read-at-once: person
