import type { ComponentProps } from 'preact';
import { BackdropControls, ImmediateView } from 'moonglass/preact/index.ts';
import type { ImmediatePanel } from 'moonglass/core/immediate.ts';
export const Panel = (props: ComponentProps<typeof ImmediateView>) => <ImmediateView {...props} />; // asks light-slider-and-choices: person
export const Backdrop = (props: ComponentProps<typeof BackdropControls>) => <BackdropControls {...props} />; // asks light-slider-and-choices: person
export const body = (panel: ImmediatePanel) => ({ kind: 'immediate', panel }) as const; // asks light-slider-and-choices: person
