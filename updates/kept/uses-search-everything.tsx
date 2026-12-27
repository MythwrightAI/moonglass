import type { ComponentProps } from 'preact';
import { SearchEverything } from 'moonglass/preact/index.ts';
export const Use = (props: ComponentProps<typeof SearchEverything>) => <SearchEverything {...props} />; // asks search-chips: person; asks pressed-line-keys: person
