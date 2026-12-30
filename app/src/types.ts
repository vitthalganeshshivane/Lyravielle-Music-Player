export interface TrackInfo {
  id: string;
  path: string;
  fileName: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  bitrate?: number;
  year?: number;
  coverDataUrl?: string;
  lyricsRaw?: string;
  lyricsFormat?: 'lrc' | 'vtt' | 'srt' | 'plain' | string;
}

export interface LyricWord {
  time: number;
  text: string;
}

export interface LyricLine {
  id: string;
  time: number;
  endTime?: number;
  text: string;
  words?: LyricWord[];
}

export type AppTheme = 'light' | 'dark' | 'liquid-glass';

export type LyricStyleMode =
  | 'apple-glow'
  | 'karaoke-sweep'
  | 'kinetic-spring'
  | 'minimal-focus';

export type BackgroundThemeMode =
  | 'album-mesh'
  | 'aurora-pulse'
  | 'obsidian-glass';

export type SortOrder = 'title' | 'artist' | 'duration';

export type ActiveTab =
  | 'home'
  | 'lyrics'
  | 'library'
  | 'artists'
  | 'albums'
  | 'favorites';

export interface DownloadProgressEvent {
  stage: string;
  percent: number;
  speed: string;
  eta: string;
  downloaded: string;
  total: string;
}
