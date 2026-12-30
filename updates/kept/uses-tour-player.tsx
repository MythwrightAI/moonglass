import type { ComponentProps } from 'preact';
import { TourPlayer } from 'moonglass/preact/index.ts';
export const Use = (props: ComponentProps<typeof TourPlayer>) => <TourPlayer {...props} />; // asks unclosed-tags-read-at-once: person, asks a-tour-shows-what-it-points-at: person
