export type PosterTemplateId =
  | 'apple-glass'
  | 'swiss-editorial'
  | 'vinyl-sleeve'
  | 'lyric-kinetic'
  | 'gallery-print'
  | 'soundwave-ticket';

export type AspectRatioId = '3:4' | '9:16' | '1:1' | '4:3';

export type BackgroundMode = 'mesh' | 'gradient' | 'solid' | 'paper';

export type LyricAlign = 'left' | 'center';

export type ExportFormat = 'png' | 'jpeg';

export interface SongMetadata {
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  durationSec: number;
  progressRatio: number;
  coverUrl: string;
  trackNumber?: string;
  appleMusicUrl?: string;
}

export interface PosterStyle {
  template: PosterTemplateId;
  aspectRatio: AspectRatioId;
  backgroundMode: BackgroundMode;
  palette: string[];
  accentColor: string;
  surfaceTint: string;
  blurStrength: number;
  grainAmount: number;
  showLyrics: boolean;
  lyricSize: number;
  lyricAlign: LyricAlign;
  showPlayerBar: boolean;
  showBrandMark: boolean;
  showPaletteBar: boolean;
  darkTextOnLight: boolean;
}

export interface PosterState {
  song: SongMetadata;
  lyrics: string[];
  focusedLines: number[];
  style: PosterStyle;
}

export interface SearchTrackResult {
  id: string;
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  durationSec: number;
  coverUrl: string;
  previewCoverUrl: string;
  appleMusicUrl?: string;
}

export interface TemplateMeta {
  id: PosterTemplateId;
  name: string;
  subtitle: string;
  accentPreview: string;
}

export interface AspectRatioMeta {
  id: AspectRatioId;
  label: string;
  width: number;
  height: number;
  usage: string;
}

export interface SongPreset {
  id: string;
  song: SongMetadata;
  lyrics: string[];
  focusedLines: number[];
  palette: string[];
  recommendedTemplate: PosterTemplateId;
}
