import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import {
  ArrowUpDown,
  ChevronRight,
  CloudDownload,
  Disc3,
  FolderOpen,
  Heart,
  Home,
  Info,
  Library,
  ListMusic,
  ListPlus,
  Mic2,
  Palette,
  PanelLeft,
  Pause,
  Pin,
  Play,
  Plus,
  Repeat,
  Search,
  Settings,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  SunMoon,
  UserRound,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ActiveTab,
  AppTheme,
  BackgroundThemeMode,
  DataFolderInfo,
  DownloadProgressEvent,
  LyricStyleMode,
  PersistedAppData,
  PinItem,
  Playlist,
  SortOrder,
  TrackInfo,
} from './types';
import { parseLyrics } from './utils/lyricsParser';
import { extractPaletteFromImage } from './utils/colorExtract';
import type { ThemePalette } from './utils/colorExtract';
import { TrafficLights } from './components/TrafficLights';
import { AnimatedBackground } from './components/AnimatedBackground';
import { MacDropdown } from './components/MacDropdown';
import type { DropdownOption } from './components/MacDropdown';
import { SyncedLyricsView } from './components/SyncedLyricsView';
import { YouTubeImportModal } from './components/YouTubeImportModal';
import { DownloadProgressPanel } from './components/DownloadProgressPanel';
import { HomeView } from './components/HomeView';
import { CatalogViews } from './components/CatalogViews';
import { PlaylistView } from './components/PlaylistView';
import { SettingsView } from './components/SettingsView';
import { PinsView } from './components/PinsView';
import { PlaylistsView } from './components/PlaylistsView';
import { DeveloperCreditsModal } from './components/DeveloperCreditsModal';

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const APP_THEME_OPTIONS: DropdownOption<AppTheme>[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'liquid-glass', label: 'Sheer Glass' },
];

const LYRIC_STYLE_OPTIONS: DropdownOption<LyricStyleMode>[] = [
  { value: 'apple-glow', label: 'Apple Glow' },
  { value: 'karaoke-sweep', label: 'Karaoke Sweep' },
  { value: 'kinetic-spring', label: 'Kinetic Spring' },
  { value: 'minimal-focus', label: 'Minimal Focus' },
];

const BG_THEME_OPTIONS: DropdownOption<BackgroundThemeMode>[] = [
  { value: 'album-mesh', label: 'Album Mesh' },
  { value: 'aurora-pulse', label: 'Aurora Pulse' },
  { value: 'obsidian-glass', label: 'Obsidian Glass' },
];

const SORT_OPTIONS: DropdownOption<SortOrder>[] = [
  { value: 'title', label: 'Title' },
  { value: 'artist', label: 'Artist' },
  { value: 'duration', label: 'Duration' },
];

export function App() {
  const [musicDir, setMusicDir] = useState<string>('');
  const [downloadDir, setDownloadDir] = useState<string>('');
  const [tracks, setTracks] = useState<TrackInfo[]>([]);
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [appTheme, setAppTheme] = useState<AppTheme>(() => {
    const saved = localStorage.getItem('lyravielle_theme');
    return saved === 'light' || saved === 'dark' || saved === 'liquid-glass'
      ? saved
      : 'light';
  });
  const [favorites, setFavorites] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem('lyravielle_favorites');
      return new Set(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      return new Set();
    }
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('title');
  const [lyricStyle, setLyricStyle] = useState<LyricStyleMode>('apple-glow');
  const [bgTheme, setBgTheme] = useState<BackgroundThemeMode>('album-mesh');
  const [syncOffset, setSyncOffset] = useState(0);
  const [palette, setPalette] = useState<ThemePalette>({
    primary: 'rgb(250, 45, 72)',
    secondary: 'rgb(118, 52, 235)',
    tertiary: 'rgb(24, 96, 198)',
    accent: '#fa2d48',
  });
  const [energy, setEnergy] = useState(0);
  const [ytModalOpen, setYtModalOpen] = useState(false);
  const [isDownloadingYt, setIsDownloadingYt] = useState(false);
  const [ytError, setYtError] = useState<string | null>(null);
  const [dlProgress, setDlProgress] = useState<DownloadProgressEvent | null>(null);
  const [dlComplete, setDlComplete] = useState(false);
  const [isFetchingLyrics, setIsFetchingLyrics] = useState(false);
  const [hoverScrub, setHoverScrub] = useState(false);
  const [pins, setPins] = useState<PinItem[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [dataInfo, setDataInfo] = useState<DataFolderInfo | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [playlistPickerTrackId, setPlaylistPickerTrackId] = useState<string | null>(null);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [openSections, setOpenSections] = useState({
    library: true,
    pins: true,
    playlists: true,
    import: true,
  });

  const toggleSection = (key: keyof typeof openSections) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    localStorage.setItem('lyravielle_theme', appTheme);
  }, [appTheme]);

  const toggleFavorite = useCallback((trackId: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(trackId)) next.delete(trackId);
      else next.add(trackId);
      localStorage.setItem('lyravielle_favorites', JSON.stringify(Array.from(next)));
      return next;
    });
  }, []);

  const currentTrack = useMemo(
    () => tracks.find((t) => t.id === currentTrackId) || null,
    [tracks, currentTrackId]
  );

  const parsedLyrics = useMemo(
    () => parseLyrics(currentTrack?.lyricsRaw, currentTrack?.lyricsFormat),
    [currentTrack?.lyricsRaw, currentTrack?.lyricsFormat]
  );

  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = activeTab === 'favorites'
      ? tracks.filter((t) => favorites.has(t.id))
      : [...tracks];

    if (q) {
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.album.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      if (sortOrder === 'artist') return a.artist.localeCompare(b.artist);
      if (sortOrder === 'duration') return a.duration - b.duration;
      return a.title.localeCompare(b.title);
    });
    return list;
  }, [activeTab, favorites, searchQuery, sortOrder, tracks]);

  const loadFolder = useCallback(async (folder: string, extraFolder?: string) => {
    try {
      const scanned = await invoke<TrackInfo[]>('scan_music_folder', {
        folderPath: folder,
      });
      let merged = scanned;
      if (extraFolder && extraFolder !== folder) {
        try {
          const extra = await invoke<TrackInfo[]>('scan_music_folder', {
            folderPath: extraFolder,
          });
          const seen = new Set(scanned.map((t) => t.id));
          merged = [...scanned, ...extra.filter((t) => !seen.has(t.id))];
        } catch {
          // Ignore if extra folder doesn't exist yet
        }
      }
      setMusicDir(folder);
      setTracks(merged);
      if (merged.length > 0) {
        setCurrentTrackId((prev) => prev || merged[0].id);
      }
    } catch (err) {
      console.error('Failed to scan folder:', err);
    }
  }, []);

  useEffect(() => {
    Promise.all([
      invoke<PersistedAppData>('load_app_data'),
      invoke<string>('get_default_music_dir'),
      invoke<DataFolderInfo>('get_data_folder_info'),
    ])
      .then(([saved, defaultDir, info]) => {
        if (saved.theme === 'light' || saved.theme === 'dark' || saved.theme === 'liquid-glass') {
          setAppTheme(saved.theme);
        }
        if (saved.lyricStyle) setLyricStyle(saved.lyricStyle);
        if (saved.bgTheme) setBgTheme(saved.bgTheme);
        if (saved.favorites?.length) setFavorites(new Set(saved.favorites));
        if (saved.pins?.length) setPins(saved.pins);
        if (saved.playlists?.length) setPlaylists(saved.playlists);
        if (saved.downloadDir) setDownloadDir(saved.downloadDir);
        setDataInfo(info);
        setHydrated(true);
        loadFolder(saved.defaultMusicDir || defaultDir, saved.downloadDir || undefined);
      })
      .catch((err) => {
        console.error(err);
        setHydrated(true);
      });
  }, [loadFolder]);

  // Persist user data to ~/.lyravielle/config.json
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      invoke('save_app_data', {
        data: {
          defaultMusicDir: musicDir || null,
          downloadDir: downloadDir || null,
          theme: appTheme,
          lyricStyle,
          bgTheme,
          favorites: Array.from(favorites),
          pins,
          playlists,
        } satisfies PersistedAppData,
      }).catch(() => {});
    }, 300);
    return () => window.clearTimeout(timer);
  }, [appTheme, bgTheme, downloadDir, favorites, hydrated, lyricStyle, musicDir, pins, playlists]);

  useEffect(() => {
    const unlistenPromise = listen<DownloadProgressEvent>(
      'yt-download-progress',
      (event) => setDlProgress(event.payload)
    );
    return () => {
      unlistenPromise.then((unlisten) => unlisten());
    };
  }, []);

  useEffect(() => {
    extractPaletteFromImage(currentTrack?.coverDataUrl).then(setPalette);
    setSyncOffset(0);
  }, [currentTrack?.id, currentTrack?.coverDataUrl]);

  // Auto-fetch synced lyrics from LRCLIB when selecting a track without lyrics
  useEffect(() => {
    if (!currentTrack || currentTrack.lyricsRaw) return;
    let cancelled = false;
    setIsFetchingLyrics(true);
    invoke<[string, string] | null>('fetch_lyrics_online', {
      artist: currentTrack.artist,
      title: currentTrack.title,
      trackPath: currentTrack.path,
    })
      .then((res) => {
        if (cancelled || !res) return;
        const [lyricsRaw, lyricsFormat] = res;
        setTracks((prev) =>
          prev.map((t) =>
            t.id === currentTrack.id ? { ...t, lyricsRaw, lyricsFormat } : t
          )
        );
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsFetchingLyrics(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id]);

  const ensureAudioAnalyser = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || sourceNodeRef.current) return;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new Ctx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;
      const src = ctx.createMediaElementSource(audio);
      src.connect(analyser);
      analyser.connect(ctx.destination);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      sourceNodeRef.current = src;
    } catch {
      // Fallback
    }
  }, []);

  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      setEnergy(0);
      return;
    }

    const dataArray = new Uint8Array(64);
    let phase = 0;

    const tick = () => {
      phase += 0.06;
      const analyser = analyserRef.current;
      let hasSignal = false;

      if (analyser) {
        analyser.getByteFrequencyData(dataArray);
        const sum = dataArray.reduce((acc, v) => acc + v, 0);
        if (sum > 0) {
          hasSignal = true;
          setEnergy(Math.min(1, sum / (dataArray.length * 140)));
        }
      }

      if (!hasSignal) {
        setEnergy(0.35 + Math.sin(phase) * 0.15);
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;

    const srcUrl = convertFileSrc(currentTrack.path);
    audio.src = srcUrl;
    audio.load();
    setCurrentTime(0);
    setDuration(currentTrack.duration || 0);

    if (isPlaying) {
      audio.play().catch(() => setIsPlaying(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrack?.id]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    ensureAudioAnalyser();
    if (audioCtxRef.current?.state === 'suspended') {
      await audioCtxRef.current.resume().catch(() => {});
    }

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch (err) {
        console.error('Playback error:', err);
      }
    }
  }, [currentTrack, ensureAudioAnalyser, isPlaying]);

  const playTrack = useCallback(
    async (track: TrackInfo) => {
      ensureAudioAnalyser();
      if (audioCtxRef.current?.state === 'suspended') {
        await audioCtxRef.current.resume().catch(() => {});
      }
      if (track.id === currentTrackId) {
        togglePlay();
        return;
      }
      setCurrentTrackId(track.id);
      setIsPlaying(true);
      setTimeout(() => {
        audioRef.current?.play().catch(() => {});
      }, 60);
    },
    [currentTrackId, ensureAudioAnalyser, togglePlay]
  );

  const handleNext = useCallback(() => {
    if (tracks.length === 0) return;
    if (shuffle && tracks.length > 1) {
      const others = tracks.filter((t) => t.id !== currentTrackId);
      const pick = others[Math.floor(Math.random() * others.length)];
      playTrack(pick);
      return;
    }
    const idx = tracks.findIndex((t) => t.id === currentTrackId);
    const nextIdx = (idx + 1) % tracks.length;
    playTrack(tracks[nextIdx]);
  }, [currentTrackId, playTrack, shuffle, tracks]);

  const handlePrev = useCallback(() => {
    if (tracks.length === 0) return;
    if (currentTime > 3 && audioRef.current) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    const idx = tracks.findIndex((t) => t.id === currentTrackId);
    const prevIdx = (idx - 1 + tracks.length) % tracks.length;
    playTrack(tracks[prevIdx]);
  }, [currentTime, currentTrackId, playTrack, tracks]);

  const handleSeek = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = time;
    setCurrentTime(time);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowRight') {
        handleSeek(Math.min(duration, currentTime + 5));
      } else if (e.code === 'ArrowLeft') {
        handleSeek(Math.max(0, currentTime - 5));
      } else if (e.key.toLowerCase() === 'l') {
        setActiveTab((prev) => (prev === 'lyrics' ? 'home' : 'lyrics'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentTime, duration, handleSeek, togglePlay]);

  const handlePickFolder = async () => {
    try {
      const selected = await openDialog({
        directory: true,
        multiple: false,
        title: 'Choose Music Library Folder',
      });
      if (typeof selected === 'string') {
        await loadFolder(selected, downloadDir || undefined);
      }
    } catch (err) {
      console.error('Folder dialog error:', err);
    }
  };

  const handlePickDownloadFolder = async () => {
    try {
      const selected = await openDialog({
        directory: true,
        multiple: false,
        title: 'Choose YouTube Downloads Folder',
      });
      if (typeof selected === 'string') {
        setDownloadDir(selected);
        if (musicDir) {
          await loadFolder(musicDir, selected);
        }
      }
    } catch (err) {
      console.error('Download folder dialog error:', err);
    }
  };

  const handleYouTubeDownload = async (url: string) => {
    setIsDownloadingYt(true);
    setDlComplete(false);
    setDlProgress({
      stage: 'Starting download...',
      percent: 2,
      speed: '—',
      eta: '—',
      downloaded: '—',
      total: '—',
    });
    setYtError(null);
    setYtModalOpen(false);
    try {
      const targetDir =
        downloadDir || musicDir || (await invoke<string>('get_default_music_dir'));
      const newTrack = await invoke<TrackInfo>('download_youtube_track', {
        url,
        outputDir: targetDir,
      });
      setTracks((prev) => {
        const filtered = prev.filter((t) => t.id !== newTrack.id);
        return [newTrack, ...filtered];
      });
      setCurrentTrackId((prev) => prev || newTrack.id);
      setDlComplete(true);
      setTimeout(() => {
        setDlComplete(false);
        setDlProgress(null);
      }, 4500);
    } catch (err) {
      setYtError(typeof err === 'string' ? err : 'Download failed. Check URL or yt-dlp.');
    } finally {
      setIsDownloadingYt(false);
    }
  };

  const handleFetchOnlineLyrics = async () => {
    if (!currentTrack || isFetchingLyrics) return;
    setIsFetchingLyrics(true);
    try {
      const res = await invoke<[string, string] | null>('fetch_lyrics_online', {
        artist: currentTrack.artist,
        title: currentTrack.title,
        trackPath: currentTrack.path,
      });
      if (res) {
        const [lyricsRaw, lyricsFormat] = res;
        setTracks((prev) =>
          prev.map((t) =>
            t.id === currentTrack.id ? { ...t, lyricsRaw, lyricsFormat } : t
          )
        );
      }
    } catch (err) {
      console.error('Online lyrics fetch error:', err);
    } finally {
      setIsFetchingLyrics(false);
    }
  };

  const pinnedTargetIds = useMemo(
    () => new Set(pins.map((p) => p.targetId)),
    [pins]
  );

  const togglePinTrack = useCallback((track: TrackInfo) => {
    setPins((prev) => {
      const exists = prev.some((p) => p.kind === 'track' && p.targetId === track.id);
      if (exists) {
        return prev.filter((p) => !(p.kind === 'track' && p.targetId === track.id));
      }
      return [
        {
          id: `pin-track-${track.id}`,
          kind: 'track',
          targetId: track.id,
          label: track.title,
          sublabel: track.artist,
          coverDataUrl: track.coverDataUrl,
        },
        ...prev,
      ];
    });
  }, []);

  const togglePinPlaylist = useCallback((playlist: Playlist) => {
    setPins((prev) => {
      const exists = prev.some((p) => p.kind === 'playlist' && p.targetId === playlist.id);
      if (exists) {
        return prev.filter((p) => !(p.kind === 'playlist' && p.targetId === playlist.id));
      }
      return [
        {
          id: `pin-pl-${playlist.id}`,
          kind: 'playlist',
          targetId: playlist.id,
          label: playlist.name,
          sublabel: `${playlist.trackIds.length} songs`,
        },
        ...prev,
      ];
    });
  }, []);

  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newPlaylistName.trim();
    if (!name) return;
    const pl: Playlist = {
      id: `pl-${Date.now()}`,
      name,
      trackIds: [],
      createdAt: Date.now(),
    };
    setPlaylists((prev) => [...prev, pl]);
    setNewPlaylistName('');
    setCreatingPlaylist(false);
    setActivePlaylistId(pl.id);
    setActiveTab('playlist');
  };

  const handleAddTrackToPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === playlistId && !pl.trackIds.includes(trackId)
          ? { ...pl, trackIds: [...pl.trackIds, trackId] }
          : pl
      )
    );
    setPlaylistPickerTrackId(null);
  }, []);

  const handleReorderPlaylist = useCallback(
    (playlistId: string, fromIdx: number, toIdx: number) => {
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const next = [...pl.trackIds];
          const [moved] = next.splice(fromIdx, 1);
          next.splice(toIdx, 0, moved);
          return { ...pl, trackIds: next };
        })
      );
    },
    []
  );

  const handleRemoveFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === playlistId
          ? { ...pl, trackIds: pl.trackIds.filter((id) => id !== trackId) }
          : pl
      )
    );
  }, []);

  const handleRenamePlaylist = useCallback((playlistId: string, newName: string) => {
    setPlaylists((prev) =>
      prev.map((pl) => (pl.id === playlistId ? { ...pl, name: newName } : pl))
    );
    setPins((prev) =>
      prev.map((p) =>
        p.kind === 'playlist' && p.targetId === playlistId
          ? { ...p, label: newName }
          : p
      )
    );
  }, []);

  const handleDeletePlaylist = useCallback(
    (playlistId: string) => {
      setPlaylists((prev) => prev.filter((pl) => pl.id !== playlistId));
      setPins((prev) =>
        prev.filter((p) => !(p.kind === 'playlist' && p.targetId === playlistId))
      );
      if (activePlaylistId === playlistId) {
        setActivePlaylistId(null);
        setActiveTab('home');
      }
    },
    [activePlaylistId]
  );

  const activePlaylist = useMemo(
    () => playlists.find((p) => p.id === activePlaylistId) || null,
    [playlists, activePlaylistId]
  );

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const isCurrentFav = currentTrack ? favorites.has(currentTrack.id) : false;

  const pageTitleMap: Record<ActiveTab, string> = {
    home: 'Home',
    lyrics: 'Live Lyrics',
    pins: 'Pins',
    library: 'Songs',
    artists: 'Artists',
    albums: 'Albums',
    favorites: 'Favorite Songs',
    playlists: 'All Playlists',
    playlist: activePlaylist?.name || 'Playlist',
    settings: 'Settings',
  };

  return (
    <div
      className={`lyravielle-shell theme-${appTheme}`}
      data-theme={appTheme}
      style={{ '--accent': palette.accent } as React.CSSProperties}
    >
      <AnimatedBackground
        palette={palette}
        mode={bgTheme}
        isPlaying={isPlaying}
        energy={energy}
      />

      <audio
        ref={audioRef}
        crossOrigin="anonymous"
        onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
        onLoadedMetadata={() =>
          setDuration(audioRef.current?.duration || currentTrack?.duration || 0)
        }
        onEnded={() => {
          if (repeat && audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play();
          } else {
            handleNext();
          }
        }}
      />

      <div className="mac-split-root">
        {/* Left macOS Tahoe Sidebar */}
        <aside className={`mac-sidebar ${sidebarOpen ? 'is-open' : 'is-collapsed'}`}>
          <div className="sidebar-top-bar" data-tauri-drag-region>
            <TrafficLights />
            <button
              type="button"
              className="toolbar-icon-btn"
              onClick={() => setSidebarOpen(false)}
              title="Hide Sidebar"
            >
              <PanelLeft size={15} />
            </button>
          </div>

          <div className="sidebar-search">
            <Search size={13} className="sidebar-search-icon" />
            <input
              type="text"
              placeholder="Search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (activeTab === 'home' && e.target.value.trim()) {
                  setActiveTab('library');
                }
              }}
            />
          </div>

          <div className="sidebar-nav-scroll">
            <div className="sidebar-section">
              <button
                type="button"
                className={`sidebar-nav-item ${activeTab === 'home' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('home')}
              >
                <Home size={15} />
                <span>Home</span>
              </button>
              <button
                type="button"
                className={`sidebar-nav-item ${activeTab === 'lyrics' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('lyrics')}
              >
                <Mic2 size={15} />
                <span>Live Lyrics</span>
              </button>
              <button
                type="button"
                className={`sidebar-nav-item ${activeTab === 'pins' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('pins')}
              >
                <Pin size={15} />
                <span>Pins</span>
                {pins.length > 0 && (
                  <span className="sidebar-count">{pins.length}</span>
                )}
              </button>
            </div>

            <div className="sidebar-section">
              <button
                type="button"
                className="sidebar-disclosure-btn"
                onClick={() => toggleSection('library')}
              >
                <span>Library</span>
                <ChevronRight
                  size={12}
                  className={`disclosure-chevron ${openSections.library ? 'is-open' : ''}`}
                />
              </button>
              {openSections.library && (
                <>
                  <button
                    type="button"
                    className={`sidebar-nav-item ${activeTab === 'library' ? 'is-active' : ''}`}
                    onClick={() => setActiveTab('library')}
                  >
                    <Library size={15} />
                    <span>Songs</span>
                    <span className="sidebar-count">{tracks.length}</span>
                  </button>
                  <button
                    type="button"
                    className={`sidebar-nav-item ${activeTab === 'artists' ? 'is-active' : ''}`}
                    onClick={() => setActiveTab('artists')}
                  >
                    <UserRound size={15} />
                    <span>Artists</span>
                  </button>
                  <button
                    type="button"
                    className={`sidebar-nav-item ${activeTab === 'albums' ? 'is-active' : ''}`}
                    onClick={() => setActiveTab('albums')}
                  >
                    <Disc3 size={15} />
                    <span>Albums</span>
                  </button>
                  <button
                    type="button"
                    className={`sidebar-nav-item ${activeTab === 'favorites' ? 'is-active' : ''}`}
                    onClick={() => setActiveTab('favorites')}
                  >
                    <Heart size={15} />
                    <span>Favorite Songs</span>
                    {favorites.size > 0 && (
                      <span className="sidebar-count">{favorites.size}</span>
                    )}
                  </button>
                </>
              )}
            </div>

            <div className="sidebar-section">
              <button
                type="button"
                className="sidebar-disclosure-btn"
                onClick={() => toggleSection('pins')}
              >
                <span>Pins</span>
                <ChevronRight
                  size={12}
                  className={`disclosure-chevron ${openSections.pins ? 'is-open' : ''}`}
                />
              </button>
              {openSections.pins &&
                (pins.length === 0 ? (
                  <div className="sidebar-empty-hint">Pin songs or playlists</div>
                ) : (
                  pins.map((pin) => (
                    <div
                      key={pin.id}
                      className="sidebar-pin-row"
                      onClick={() => {
                        if (pin.kind === 'track') {
                          const found = tracks.find((t) => t.id === pin.targetId);
                          if (found) playTrack(found);
                        } else {
                          setActivePlaylistId(pin.targetId);
                          setActiveTab('playlist');
                        }
                      }}
                    >
                      <span className="pin-thumb">
                        {pin.coverDataUrl ? (
                          <img src={pin.coverDataUrl} alt={pin.label} />
                        ) : (
                          <Pin size={11} />
                        )}
                      </span>
                      <span className="pin-label">{pin.label}</span>
                      <button
                        type="button"
                        className="pin-unpin-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPins((prev) => prev.filter((p) => p.id !== pin.id));
                        }}
                        title="Unpin"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  ))
                ))}
            </div>

            <div className="sidebar-section">
              <div className="sidebar-section-row">
                <button
                  type="button"
                  className="sidebar-disclosure-btn"
                  onClick={() => toggleSection('playlists')}
                >
                  <span>Playlists</span>
                  <ChevronRight
                    size={12}
                    className={`disclosure-chevron ${openSections.playlists ? 'is-open' : ''}`}
                  />
                </button>
                <button
                  type="button"
                  className="sidebar-add-btn"
                  onClick={() => setCreatingPlaylist((c) => !c)}
                  title="New Playlist"
                >
                  <Plus size={13} />
                </button>
              </div>

              {openSections.playlists && (
                <>
                  {creatingPlaylist && (
                    <form onSubmit={handleCreatePlaylist} className="sidebar-new-pl-form">
                      <input
                        type="text"
                        placeholder="Playlist name..."
                        value={newPlaylistName}
                        onChange={(e) => setNewPlaylistName(e.target.value)}
                        autoFocus
                      />
                    </form>
                  )}

                  <button
                    type="button"
                    className={`sidebar-nav-item ${activeTab === 'playlists' ? 'is-active' : ''}`}
                    onClick={() => setActiveTab('playlists')}
                  >
                    <ListMusic size={15} />
                    <span>All Playlists</span>
                    <span className="sidebar-count">{playlists.length}</span>
                  </button>

                  {playlists.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      className={`sidebar-nav-item ${
                        activeTab === 'playlist' && activePlaylistId === pl.id ? 'is-active' : ''
                      }`}
                      onClick={() => {
                        setActivePlaylistId(pl.id);
                        setActiveTab('playlist');
                      }}
                    >
                      <ListMusic size={15} />
                      <span className="nav-ellipsis">{pl.name}</span>
                      <span className="sidebar-count">{pl.trackIds.length}</span>
                    </button>
                  ))}
                </>
              )}
            </div>

            <div className="sidebar-section">
              <button
                type="button"
                className="sidebar-disclosure-btn"
                onClick={() => toggleSection('import')}
              >
                <span>Import</span>
                <ChevronRight
                  size={12}
                  className={`disclosure-chevron ${openSections.import ? 'is-open' : ''}`}
                />
              </button>
              {openSections.import && (
                <>
                  <button
                    type="button"
                    className="sidebar-nav-item"
                    onClick={() => {
                      setYtError(null);
                      setYtModalOpen(true);
                    }}
                  >
                    <CloudDownload size={15} />
                    <span>YouTube to MP3</span>
                  </button>
                  <button
                    type="button"
                    className="sidebar-nav-item"
                    onClick={handlePickFolder}
                  >
                    <FolderOpen size={15} />
                    <span>Open Folder</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="sidebar-footer">
            <button
              type="button"
              className={`sidebar-nav-item ${activeTab === 'settings' ? 'is-active' : ''}`}
              onClick={() => {
                invoke<DataFolderInfo>('get_data_folder_info')
                  .then(setDataInfo)
                  .catch(() => {});
                setActiveTab('settings');
              }}
            >
              <Settings size={15} />
              <span>Settings</span>
            </button>
            <button
              type="button"
              className="sidebar-nav-item"
              onClick={() => setCreditsOpen(true)}
            >
              <Info size={15} />
              <span>App Info</span>
            </button>
          </div>
        </aside>

        {/* Right Main Content Column */}
        <div className="mac-content-column">
          {/* Clean Top Window Header (Title + Theme/Style Menus) */}
          <header className="tahoe-top-bar" data-tauri-drag-region>
            <div className="tahoe-bar-left" data-tauri-drag-region>
              {!sidebarOpen && (
                <div className="collapsed-window-controls">
                  <TrafficLights />
                  <button
                    type="button"
                    className="toolbar-icon-btn"
                    onClick={() => setSidebarOpen(true)}
                    title="Show Sidebar"
                  >
                    <PanelLeft size={15} />
                  </button>
                </div>
              )}
              {activeTab !== 'lyrics' && (
                <h1 className="tahoe-page-title">{pageTitleMap[activeTab]}</h1>
              )}
            </div>

            <div className="tahoe-bar-right">
              {(activeTab === 'library' || activeTab === 'favorites') && (
                <MacDropdown
                  value={sortOrder}
                  options={SORT_OPTIONS}
                  onChange={setSortOrder}
                  label="Sort"
                  icon={<ArrowUpDown size={12} />}
                />
              )}

              <MacDropdown
                value={appTheme}
                options={APP_THEME_OPTIONS}
                onChange={setAppTheme}
                label="Theme"
                icon={<SunMoon size={12} />}
              />

              {activeTab === 'lyrics' && (
                <>
                  <MacDropdown
                    value={lyricStyle}
                    options={LYRIC_STYLE_OPTIONS}
                    onChange={setLyricStyle}
                    label="Lyrics"
                    icon={<Sparkles size={12} />}
                    compact
                  />
                  <MacDropdown
                    value={bgTheme}
                    options={BG_THEME_OPTIONS}
                    onChange={setBgTheme}
                    label="Backdrop"
                    icon={<Palette size={12} />}
                    compact
                  />
                </>
              )}

              <button
                type="button"
                className="mac-btn-primary"
                onClick={() => {
                  setYtError(null);
                  setYtModalOpen(true);
                }}
              >
                <CloudDownload size={14} />
                <span>Import</span>
              </button>
            </div>
          </header>

          {/* Main Viewport */}
          <main className="mac-main-stage">
            {activeTab === 'home' ? (
              <HomeView
                tracks={tracks}
                playlists={playlists}
                currentTrackId={currentTrackId}
                isPlaying={isPlaying}
                favorites={favorites}
                pinnedIds={pinnedTargetIds}
                onPlayTrack={playTrack}
                onToggleFavorite={toggleFavorite}
                onTogglePinTrack={togglePinTrack}
                onOpenPlaylist={(id) => {
                  setActivePlaylistId(id);
                  setActiveTab('playlist');
                }}
                onNavigate={(tab) => setActiveTab(tab)}
              />
            ) : activeTab === 'lyrics' ? (
              <SyncedLyricsView
                track={currentTrack}
                lines={parsedLyrics.lines}
                isSynced={parsedLyrics.isSynced}
                currentTime={currentTime}
                isPlaying={isPlaying}
                lyricStyle={lyricStyle}
                syncOffset={syncOffset}
                onChangeOffset={(delta, reset) =>
                  setSyncOffset((prev) =>
                    reset ? 0 : Number((prev + delta).toFixed(2))
                  )
                }
                onSeek={handleSeek}
                onFetchOnlineLyrics={handleFetchOnlineLyrics}
                isFetchingLyrics={isFetchingLyrics}
              />
            ) : activeTab === 'pins' ? (
              <PinsView
                pins={pins}
                tracks={tracks}
                playlists={playlists}
                currentTrackId={currentTrackId}
                isPlaying={isPlaying}
                onPlayTrack={playTrack}
                onOpenPlaylist={(id) => {
                  setActivePlaylistId(id);
                  setActiveTab('playlist');
                }}
                onUnpin={(pinId) =>
                  setPins((prev) => prev.filter((p) => p.id !== pinId))
                }
              />
            ) : activeTab === 'playlists' ? (
              <PlaylistsView
                playlists={playlists}
                tracks={tracks}
                pinnedIds={pinnedTargetIds}
                onOpenPlaylist={(id) => {
                  setActivePlaylistId(id);
                  setActiveTab('playlist');
                }}
                onPlayPlaylist={(pl) => {
                  const first = tracks.find((t) => t.id === pl.trackIds[0]);
                  if (first) playTrack(first);
                }}
                onCreatePlaylist={(name) => {
                  const pl: Playlist = {
                    id: `pl-${Date.now()}`,
                    name,
                    trackIds: [],
                    createdAt: Date.now(),
                  };
                  setPlaylists((prev) => [...prev, pl]);
                  setActivePlaylistId(pl.id);
                  setActiveTab('playlist');
                }}
                onDeletePlaylist={handleDeletePlaylist}
                onTogglePinPlaylist={togglePinPlaylist}
              />
            ) : activeTab === 'playlist' && activePlaylist ? (
              <PlaylistView
                playlist={activePlaylist}
                allTracks={tracks}
                currentTrackId={currentTrackId}
                isPlaying={isPlaying}
                isPinned={pinnedTargetIds.has(activePlaylist.id)}
                onPlayTrack={playTrack}
                onReorderTracks={handleReorderPlaylist}
                onRemoveTrack={handleRemoveFromPlaylist}
                onAddTrack={handleAddTrackToPlaylist}
                onRenamePlaylist={handleRenamePlaylist}
                onDeletePlaylist={handleDeletePlaylist}
                onTogglePinPlaylist={togglePinPlaylist}
              />
            ) : activeTab === 'settings' ? (
              <SettingsView
                defaultMusicDir={musicDir}
                downloadDir={downloadDir}
                dataInfo={dataInfo}
                playlistsCount={playlists.length}
                pinsCount={pins.length}
                onChooseDefaultFolder={handlePickFolder}
                onChooseDownloadFolder={handlePickDownloadFolder}
                onResetDownloadFolder={() => setDownloadDir('')}
                onRescanLibrary={() =>
                  musicDir && loadFolder(musicDir, downloadDir || undefined)
                }
                onOpenDataFolder={() => invoke('open_data_folder').catch(() => {})}
              />
            ) : activeTab === 'artists' || activeTab === 'albums' ? (
              <CatalogViews
                mode={activeTab}
                tracks={tracks}
                onPlayTrack={playTrack}
              />
            ) : (
              <div className="library-stage">
                {filteredTracks.length === 0 ? (
                  <div className="lyrics-empty-stage">
                    <Disc3 size={38} />
                    <h3>
                      {activeTab === 'favorites'
                        ? 'No Favorite Songs Yet'
                        : 'No Songs Found'}
                    </h3>
                    <p>
                      {activeTab === 'favorites'
                        ? 'Click the heart icon on any song to add it here.'
                        : 'Import a YouTube link or open a folder with MP3s.'}
                    </p>
                  </div>
                ) : (
                  <div className="library-table">
                    <div className="library-table-head">
                      <span>#</span>
                      <span>Title</span>
                      <span>Album</span>
                      <span>Lyrics</span>
                      <span>Time</span>
                    </div>
                    <div className="library-table-body">
                      {filteredTracks.map((track, idx) => {
                        const isCurrent = track.id === currentTrackId;
                        const isFav = favorites.has(track.id);
                        return (
                          <div
                            key={track.id}
                            className={`library-row ${isCurrent ? 'is-current' : ''}`}
                            onClick={() => playTrack(track)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => e.key === 'Enter' && playTrack(track)}
                          >
                            <span className="row-index">
                              {isCurrent && isPlaying ? (
                                <span className="eq-mini">
                                  <i />
                                  <i />
                                  <i />
                                </span>
                              ) : (
                                idx + 1
                              )}
                            </span>
                            <span className="row-title-cell">
                              <span className="row-cover">
                                {track.coverDataUrl ? (
                                  <img src={track.coverDataUrl} alt={track.title} />
                                ) : (
                                  <Disc3 size={16} />
                                )}
                              </span>
                              <span className="row-title-meta">
                                <span className="row-title">{track.title}</span>
                                <span className="row-artist">{track.artist}</span>
                              </span>
                            </span>
                            <span className="row-album">{track.album}</span>
                            <span className="row-lyrics-badge">
                              {track.lyricsFormat === 'lrc' ? (
                                <span className="badge-synced">Synced</span>
                              ) : track.lyricsRaw ? (
                                <span className="badge-captions">Captions</span>
                              ) : (
                                <span className="badge-none">—</span>
                              )}
                            </span>
                            <span className="row-duration-cell">
                              <button
                                type="button"
                                className={`compact-fav-btn ${
                                  pinnedTargetIds.has(track.id) ? 'is-fav' : ''
                                }`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  togglePinTrack(track);
                                }}
                                title="Pin to Sidebar"
                              >
                                <Pin size={12} />
                              </button>
                              {playlists.length > 0 && (
                                <div
                                  className="row-pl-picker-wrap"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    className="compact-fav-btn"
                                    onClick={() =>
                                      setPlaylistPickerTrackId((prev) =>
                                        prev === track.id ? null : track.id
                                      )
                                    }
                                    title="Add to Playlist"
                                  >
                                    <ListPlus size={13} />
                                  </button>
                                  {playlistPickerTrackId === track.id && (
                                    <div className="mac-dropdown-menu align-right">
                                      <div className="mac-dropdown-header">Add to Playlist</div>
                                      <div className="mac-dropdown-list">
                                        {playlists.map((pl) => (
                                          <button
                                            key={pl.id}
                                            type="button"
                                            className="mac-dropdown-item"
                                            onClick={() =>
                                              handleAddTrackToPlaylist(pl.id, track.id)
                                            }
                                          >
                                            <span className="mac-dropdown-item-label">
                                              {pl.name}
                                            </span>
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}
                              <button
                                type="button"
                                className={`compact-fav-btn ${isFav ? 'is-fav' : ''}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleFavorite(track.id);
                                }}
                                title="Favorite"
                              >
                                <Heart
                                  size={13}
                                  fill={isFav ? 'currentColor' : 'none'}
                                />
                              </button>
                              <span className="row-duration">
                                {formatTime(track.duration)}
                              </span>
                            </span>
                          </div>
                        );
                      })}
                      <div className="bottom-capsule-spacer" />
                    </div>
                  </div>
                )}
              </div>
            )}
          </main>

          {/* Floating macOS Tahoe Liquid Glass Bottom Player Capsule */}
          <div
            className="liquid-capsule-dock"
            onMouseEnter={() => setHoverScrub(true)}
            onMouseLeave={() => setHoverScrub(false)}
          >
            <div className="liquid-player-capsule">
              {/* Left Transport Controls */}
              <div className="capsule-transport">
                <button
                  type="button"
                  className={`transport-btn subtle ${shuffle ? 'is-accent' : ''}`}
                  onClick={() => setShuffle((s) => !s)}
                  title="Shuffle"
                >
                  <Shuffle size={13} />
                </button>
                <button
                  type="button"
                  className="transport-btn"
                  onClick={handlePrev}
                  title="Previous"
                >
                  <SkipBack size={15} fill="currentColor" />
                </button>
                <button
                  type="button"
                  className="transport-btn play-btn"
                  onClick={togglePlay}
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? (
                    <Pause size={16} fill="currentColor" />
                  ) : (
                    <Play size={16} fill="currentColor" className="play-icon-offset" />
                  )}
                </button>
                <button
                  type="button"
                  className="transport-btn"
                  onClick={handleNext}
                  title="Next"
                >
                  <SkipForward size={15} fill="currentColor" />
                </button>
                <button
                  type="button"
                  className={`transport-btn subtle ${repeat ? 'is-accent' : ''}`}
                  onClick={() => setRepeat((r) => !r)}
                  title="Repeat"
                >
                  <Repeat size={13} />
                </button>
              </div>

              {/* Center Track LCD + Scrub */}
              <div className="capsule-center">
                <div
                  className="capsule-art"
                  onClick={() => setActiveTab('lyrics')}
                  title="Open Live Lyrics"
                >
                  {currentTrack?.coverDataUrl ? (
                    <img src={currentTrack.coverDataUrl} alt={currentTrack.title} />
                  ) : (
                    <Disc3 size={16} />
                  )}
                </div>
                <div className="capsule-meta">
                  <div className="capsule-title-row">
                    <span className="capsule-title">
                      {currentTrack ? currentTrack.title : 'Lyravielle'}
                    </span>
                    <span className={`capsule-time ${hoverScrub ? 'is-visible' : ''}`}>
                      {formatTime(currentTime)} / {formatTime(duration)}
                    </span>
                  </div>
                  <div className="capsule-subtitle">
                    {currentTrack ? currentTrack.artist : 'Ready to play'}
                  </div>
                  <div className="capsule-scrub-wrap">
                    <div className="capsule-scrub-track">
                      <div
                        className="capsule-scrub-fill"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={duration || 100}
                      step={0.1}
                      value={currentTime}
                      onChange={(e) => handleSeek(Number(e.target.value))}
                      className="capsule-scrub-input"
                      aria-label="Seek"
                    />
                  </div>
                </div>
              </div>

              {/* Right Volume, Favorite & Lyrics */}
              <div className="capsule-right">
                {currentTrack && (
                  <button
                    type="button"
                    className={`toolbar-icon-btn ${isCurrentFav ? 'is-fav-active' : ''}`}
                    onClick={() => toggleFavorite(currentTrack.id)}
                    title="Favorite"
                  >
                    <Heart size={14} fill={isCurrentFav ? 'currentColor' : 'none'} />
                  </button>
                )}
                <div className="volume-control">
                  <button
                    type="button"
                    className="toolbar-icon-btn"
                    onClick={() => setIsMuted((m) => !m)}
                    title={isMuted ? 'Unmute' : 'Mute'}
                  >
                    {isMuted || volume === 0 ? (
                      <VolumeX size={14} />
                    ) : (
                      <Volume2 size={14} />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => {
                      setIsMuted(false);
                      setVolume(Number(e.target.value));
                    }}
                    className="mac-volume-slider"
                    aria-label="Volume"
                  />
                </div>
                <button
                  type="button"
                  className={`toolbar-icon-btn ${
                    activeTab === 'lyrics' ? 'is-active-macos' : ''
                  }`}
                  onClick={() =>
                    setActiveTab((prev) => (prev === 'lyrics' ? 'home' : 'lyrics'))
                  }
                  title="Toggle Live Lyrics (L)"
                >
                  <Mic2 size={15} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <YouTubeImportModal
        isOpen={ytModalOpen}
        onClose={() => setYtModalOpen(false)}
        onDownload={handleYouTubeDownload}
        isDownloading={isDownloadingYt}
        error={ytError}
      />

      <DownloadProgressPanel
        progress={dlProgress}
        isDownloading={isDownloadingYt}
        isComplete={dlComplete}
        error={!ytModalOpen ? ytError : null}
        onDismiss={() => {
          setDlComplete(false);
          setDlProgress(null);
          setYtError(null);
        }}
      />

      <DeveloperCreditsModal
        isOpen={creditsOpen}
        onClose={() => setCreditsOpen(false)}
      />
    </div>
  );
}

export default App;
