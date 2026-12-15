// The video editor template as data: its panels, its dock, its options. Its parts are in index.tsx.

import { dock, group, split } from '../../core/dock.ts';
import type { TemplateInfo, TemplateOptions } from '../../core/templates.ts';

/** How a sample clip is drawn in the preview: test patterns, moving, so playback reads at once. */
export type Look = 'bars' | 'gradient' | 'city' | 'waves' | 'countdown' | 'title' | 'tone';
export const LOOKS: readonly Look[] = ['bars', 'gradient', 'city', 'waves', 'countdown', 'title', 'tone'];

export interface MediaItem {
  name: string;
  kind: 'video' | 'audio' | 'graphic';
  /** Its length in seconds. */
  seconds: number;
  /** The bin it is kept in. */
  bin?: string;
  /** How it is drawn; one is chosen from its name where none is said. */
  look?: Look;
}

/** An effect a clip may be given: its look in the preview as a canvas filter (the vignette is drawn apart). */
export interface Effect {
  id: string;
  name: string;
  filter?: string;
  about: string;
}

/** Every effect the template knows; the `effects` option chooses which the Effects panel lists, in its order. */
export const EFFECTS: readonly Effect[] = [
  { id: 'mono', name: 'Black and white', filter: 'grayscale(1) contrast(1.1)', about: 'Takes the colour out.' },
  { id: 'warm', name: 'Warm grade', filter: 'sepia(0.35) saturate(1.35) hue-rotate(-8deg)', about: 'A golden-hour grade.' },
  { id: 'cool', name: 'Cool grade', filter: 'saturate(1.2) hue-rotate(18deg) brightness(0.95)', about: 'A blue, night-time grade.' },
  { id: 'blur', name: 'Gaussian blur', filter: 'blur(6px)', about: 'Softens the picture.' },
  { id: 'vignette', name: 'Vignette', about: 'Darkens the corners.' },
  { id: 'sepia', name: 'Sepia', filter: 'sepia(0.85)', about: 'An old photograph\'s brown.' },
  { id: 'punch', name: 'Punch', filter: 'contrast(1.35) saturate(1.25)', about: 'More contrast and colour.' },
  { id: 'faded', name: 'Faded film', filter: 'contrast(0.78) brightness(1.08) saturate(0.8)', about: 'Lifted blacks, washed colour.' },
  { id: 'brighten', name: 'Brighten', filter: 'brightness(1.25)', about: 'Lifts the whole picture.' },
  { id: 'invert', name: 'Invert', filter: 'invert(1)', about: 'A negative.' },
];

/** A transition: how a clip comes in over its first moments. */
export interface Transition {
  id: string;
  name: string;
  about: string;
}

/** Every transition the template knows; the `transitions` option chooses which are listed. */
export const TRANSITIONS: readonly Transition[] = [
  { id: 'dissolve', name: 'Cross dissolve', about: 'Fades in over what is beneath it.' },
  { id: 'dip-black', name: 'Dip to black', about: 'Through black, then up from it.' },
  { id: 'dip-white', name: 'Dip to white', about: 'Through white, then down from it.' },
  { id: 'wipe', name: 'Wipe', about: 'Uncovered from the left edge.' },
  { id: 'slide', name: 'Slide', about: 'Pushed in from the right.' },
];

/** Those of `known` that `asked` names, in its order, an unknown name left out; all of them where nothing is asked. */
export function listed<T extends { id: string }>(known: readonly T[], asked: readonly string[] | undefined): T[] {
  if (!asked) return [...known];
  return [...new Set(asked)].map((id) => known.find((one) => one.id === id)).filter((one): one is T => Boolean(one));
}

/**
 * How far a clip's transition has come at `at` (timeline seconds), 0 to 1, or null once it is done or where the clip
 * has none. It takes `seconds`, or half the clip where that is shorter.
 */
export function entering(clip: { start: number; duration: number; transition?: string }, at: number, seconds: number): number | null {
  if (!clip.transition || !(seconds > 0)) return null;
  const span = Math.min(seconds, clip.duration / 2);
  const t = (at - clip.start) / span;
  return t >= 0 && t < 1 ? t : null;
}

export interface VideoOptions extends TemplateOptions {
  /** How many video and audio tracks the sequence has. */
  tracks: { video: number; audio: number };
  fps: number;
  /** Edits ripple at the start (R toggles). */
  ripple: boolean;
  /** Drags stick to edges and the playhead at the start (N toggles). */
  snapping: boolean;
  /** The sequence's name, on the timeline's tab. */
  sequence: string;
  /** The media in the library; the sample's where empty. */
  media: MediaItem[];
  /** Whether the sample's clips are laid on the timeline at the start. */
  sample: boolean;
  /** The effects listed, by id from EFFECTS, in order; `[]` for none. */
  effects: string[];
  /** The transitions listed, by id from TRANSITIONS; `[]` for none. */
  transitions: string[];
  /** How long a transition takes, in seconds. */
  transitionSeconds: number;
}

export const videoInfo: TemplateInfo<VideoOptions> = {
  id: 'video-editor',
  name: 'Video editor',
  description: 'A non-linear video editor: media library, preview with transport, inspector, and a timeline of tracks to cut on.',
  words: ['video editor', 'video', 'nle', 'non linear editor', 'timeline', 'editing', 'film', 'premiere', 'resolve', 'final cut', 'clips', 'footage', 'trailer', 'montage'],
  panels: [
    { id: 'media', title: 'Media', kind: 'tiles', home: 'browser' },
    { id: 'effects', title: 'Effects', kind: 'list', home: 'browser' },
    { id: 'preview', title: 'Preview', kind: 'viewport', home: 'viewer' },
    { id: 'inspector', title: 'Inspector', kind: 'props', home: 'side' },
    { id: 'timeline', title: 'Timeline', kind: 'timeline', home: 'edit' },
    { id: 'meters', title: 'Meters', kind: 'meter', home: 'levels' },
  ],
  chrome: { bar: true },
  choices: { effects: EFFECTS.map((one) => one.id), transitions: TRANSITIONS.map((one) => one.id) },
  defaults: { title: 'Untitled project', tracks: { video: 2, audio: 2 }, fps: 25, ripple: false, snapping: true, sequence: 'Sequence 01', media: [], sample: true, effects: ['mono', 'warm', 'cool', 'blur', 'vignette'], transitions: ['dissolve', 'dip-black', 'wipe'], transitionSeconds: 1 },
  main: 'preview',
  dock: () =>
    dock(
      split(
        's-rows',
        'column',
        { secondPx: 330 },
        split('s-top', 'row', { firstPx: 380 }, group('browser', ['media', 'effects']), split('s-viewer', 'row', { secondPx: 320 }, group('viewer', ['preview']), group('side', ['inspector']))),
        split('s-bottom', 'row', { secondPx: 112 }, group('edit', ['timeline']), group('levels', ['meters'])),
      ),
    ),
};
