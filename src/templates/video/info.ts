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
  defaults: { title: 'Untitled project', tracks: { video: 2, audio: 2 }, fps: 25, ripple: false, snapping: true, sequence: 'Sequence 01', media: [], sample: true },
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
