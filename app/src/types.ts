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
  | 'pins'
  | 'library'
  | 'artists'
  | 'albums'
  | 'favorites'
  | 'playlists'
  | 'playlist'
  | 'settings';

export interface Playlist {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: number;
}

export interface PinItem {
  id: string;
  kind: 'track' | 'playlist';
  targetId: string;
  label: string;
  sublabel: string;
  coverDataUrl?: string;
}

export interface DeveloperProfile {
  fullName: string;
  role: string;
  github: string;
  linkedin: string;
  email: string;
}

export interface PersistedAppData {
  defaultMusicDir?: string | null;
  downloadDir?: string | null;
  theme?: AppTheme | null;
  lyricStyle?: LyricStyleMode | null;
  bgTheme?: BackgroundThemeMode | null;
  favorites: string[];
  pins: PinItem[];
  playlists: Playlist[];
  developerProfile?: DeveloperProfile | null;
}

export interface DataFolderInfo {
  dataDir: string;
  lyricsDir: string;
  cachedLyricsCount: number;
}

export interface DownloadProgressEvent {
  stage: string;
  percent: number;
  speed: string;
  eta: string;
  downloaded: string;
  total: string;
}
