import type { OutlineSource } from 'moonglass/core/outline.ts';
import { Outline } from 'moonglass/preact/index.ts';

export const Pages = ({ source }: { source: OutlineSource }) => <Outline source={source} label="Pages" onOpen={() => {}} sections="group" />; // asks sections-fold-by-the-box: line, asks no-line-is-lit-at-first: person, asks outline-button-keys: person
export const Tree = ({ source }: { source: OutlineSource }) => <Outline source={source} label="Files" onOpen={() => {}} />; // asks no-line-is-lit-at-first: person, asks outline-button-keys: person
export const Shown = ({ source }: { source: OutlineSource }) => <Outline source={source} label="Shown" onOpen={() => {}} current="a" />; // asks outline-button-keys: person
