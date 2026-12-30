import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import {
  ArrowUpDown,
  Disc3,
  FolderOpen,
  Library,
  ListMusic,
  Mic2,
  Palette,
  Pause,
  Play,
  Repeat,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
  CloudDownload,
  PanelLeft,
} from 'lucide-react';
import type {
  ActiveTab,
  BackgroundThemeMode,
  DownloadProgressEvent,
  LyricStyleMode,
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

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const LYRIC_STYLE_OPTIONS: DropdownOption<LyricStyleMode>[] = [
  {
    value: 'apple-glow',
    label: 'Apple Glow',
    description: 'Depth blur & luminous focus',
  },
  {
    value: 'karaoke-sweep',
    label: 'Karaoke Sweep',
    description: 'Live word-progress fill',
  },
  {
    value: 'kinetic-spring',
    label: 'Kinetic Spring',
    description: 'Bouncy macOS motion pop',
  },
  {
    value: 'minimal-focus',
    label: 'Minimal Focus',
    description: 'Crisp studio typography',
  },
];

const BG_THEME_OPTIONS: DropdownOption<BackgroundThemeMode>[] = [
  {
    value: 'album-mesh',
    label: 'Album Mesh',
    description: 'Reactive artwork aura',
  },
  {
    value: 'aurora-pulse',
    label: 'Aurora Pulse',
    description: 'Beat-driven glow waves',
  },
  {
    value: 'obsidian-glass',
    label: 'Obsidian Glass',
    description: 'Deep macOS dark vibrancy',
  },
];

const SORT_OPTIONS: DropdownOption<SortOrder>[] = [
  { value: 'title', label: 'Title' },
  { value: 'artist', label: 'Artist' },
  { value: 'duration', label: 'Duration' },
];

export function App() {
  const [musicDir, setMusicDir] = useState<string>('');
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
  const [activeTab, setActiveTab] = useState<ActiveTab>('lyrics');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('title');
  const [lyricStyle, setLyricStyle] = useState<LyricStyleMode>('apple-glow');
  const [bgTheme, setBgTheme] = useState<BackgroundThemeMode>('album-mesh');
  const [syncOffset, setSyncOffset] = useState(0);
  const [palette, setPalette] = useState<ThemePalette>({
    primary: 'rgb(250, 36, 60)',
    secondary: 'rgb(118, 52, 235)',
    tertiary: 'rgb(24, 96, 198)',
    accent: '#fa243c',
  });
  const [energy, setEnergy] = useState(0);
  const [ytModalOpen, setYtModalOpen] = useState(false);
  const [isDownloadingYt, setIsDownloadingYt] = useState(false);
  const [ytError, setYtError] = useState<string | null>(null);
  const [dlProgress, setDlProgress] = useState<DownloadProgressEvent | null>(null);
  const [dlComplete, setDlComplete] = useState(false);
  const [isFetchingLyrics, setIsFetchingLyrics] = useState(false);
  const [hoverScrub, setHoverScrub] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const rafRef = useRef<number | null>(null);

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
    const list = q
      ? tracks.filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.artist.toLowerCase().includes(q) ||
            t.album.toLowerCase().includes(q)
        )
      : [...tracks];

    list.sort((a, b) => {
      if (sortOrder === 'artist') return a.artist.localeCompare(b.artist);
      if (sortOrder === 'duration') return a.duration - b.duration;
      return a.title.localeCompare(b.title);
    });
    return list;
  }, [tracks, searchQuery, sortOrder]);

  const loadFolder = useCallback(async (folder: string) => {
    try {
      const scanned = await invoke<TrackInfo[]>('scan_music_folder', {
        folderPath: folder,
      });
      setMusicDir(folder);
      setTracks(scanned);
      if (scanned.length > 0) {
        setCurrentTrackId((prev) => prev || scanned[0].id);
      }
    } catch (err) {
      console.error('Failed to scan folder:', err);
    }
  }, []);

  useEffect(() => {
    invoke<string>('get_default_music_dir')
      .then((dir) => loadFolder(dir))
      .catch((err) => console.error(err));
  }, [loadFolder]);

  useEffect(() => {
    const unlistenPromise = listen<DownloadProgressEvent>(
      'yt-download-progress',
      (event) => {
        setDlProgress(event.payload);
      }
    );
    return () => {
      unlistenPromise.then((unlisten) => unlisten());
    };
  }, []);

  // Extract dynamic album art palette whenever current track changes
  useEffect(() => {
    extractPaletteFromImage(currentTrack?.coverDataUrl).then(setPalette);
    setSyncOffset(0);
  }, [currentTrack?.id, currentTrack?.coverDataUrl]);

  // Auto-fetch synced lyrics from LRCLIB when playing a track without lyrics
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

  // Setup Web Audio Analyser for smooth visualizer + ambient energy
  const ensureAudioAnalyser = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || sourceNodeRef.current) return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
      // Fallback if audio context cannot attach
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

  // Load new audio src when currentTrack changes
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
      // Audio element src updates in useEffect; trigger play once loaded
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

  // Keyboard shortcuts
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
        setActiveTab((prev) => (prev === 'lyrics' ? 'library' : 'lyrics'));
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
        await loadFolder(selected);
      }
    } catch (err) {
      console.error('Folder dialog error:', err);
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
      const targetDir = musicDir || (await invoke<string>('get_default_music_dir'));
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

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      className="lyravielle-shell"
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
        onLoadedMetadata={() => setDuration(audioRef.current?.duration || currentTrack?.duration || 0)}
        onEnded={() => {
          if (repeat && audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play();
          } else {
            handleNext();
          }
        }}
      />

      {/* Full-Height Split Layout (True macOS Music SplitView) */}
      <div className="mac-split-root">
        {/* Full-Height Left Source Sidebar */}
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
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="sidebar-section">
            <div className="sidebar-section-label">Lyravielle</div>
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
              className={`sidebar-nav-item ${activeTab === 'library' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('library')}
            >
              <Library size={15} />
              <span>Songs</span>
              <span className="sidebar-count">{tracks.length}</span>
            </button>
          </div>

          <div className="sidebar-section">
            <div className="sidebar-section-label">Library</div>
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
          </div>

          <div className="sidebar-footer">
            <div className="sidebar-folder-pill" title={musicDir}>
              <ListMusic size={12} />
              <span>{musicDir ? musicDir.split(/[\\/]/).pop() : 'No folder'}</span>
            </div>
          </div>
        </aside>

        {/* Right Content Column: Top Player Bar + Viewport */}
        <div className="mac-content-column">
          <header className="mac-toolbar" data-tauri-drag-region>
            <div className="toolbar-left" data-tauri-drag-region>
              {!sidebarOpen && (
                <div className="collapsed-window-controls" data-tauri-drag-region>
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

              <div className="mac-transport">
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
                    <Pause size={17} fill="currentColor" />
                  ) : (
                    <Play size={17} fill="currentColor" className="play-icon-offset" />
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
            </div>

            {/* Authentic Apple Music Center LCD Deck */}
            <div
              className="mac-lcd-deck"
              onMouseEnter={() => setHoverScrub(true)}
              onMouseLeave={() => setHoverScrub(false)}
            >
              <div className="lcd-art">
                {currentTrack?.coverDataUrl ? (
                  <img src={currentTrack.coverDataUrl} alt={currentTrack.title} />
                ) : (
                  <Disc3 size={16} />
                )}
              </div>
              <div className="lcd-body">
                <div className="lcd-title">
                  {currentTrack ? currentTrack.title : 'Lyravielle'}
                </div>
                <div className="lcd-subtitle">
                  {currentTrack
                    ? `${currentTrack.artist}${currentTrack.album && currentTrack.album !== 'Single' ? ` — ${currentTrack.album}` : ''}`
                    : 'Not Playing'}
                </div>
                <span className={`lcd-time-left ${hoverScrub ? 'is-visible' : ''}`}>
                  {formatTime(currentTime)}
                </span>
                <span className={`lcd-time-right ${hoverScrub ? 'is-visible' : ''}`}>
                  -{formatTime(Math.max(0, duration - currentTime))}
                </span>
                <div className="lcd-scrub-track">
                  <div
                    className="lcd-scrub-fill"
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
                  className="lcd-scrub-input"
                  aria-label="Seek"
                />
              </div>
            </div>

            {/* Right Volume + Native-Style Menus + Lyrics Toggle */}
            <div className="toolbar-right">
              <div className="volume-control">
                <button
                  type="button"
                  className="toolbar-icon-btn"
                  onClick={() => setIsMuted((m) => !m)}
                  title={isMuted ? 'Unmute' : 'Mute'}
                >
                  {isMuted || volume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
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

              <MacDropdown
                value={lyricStyle}
                options={LYRIC_STYLE_OPTIONS}
                onChange={setLyricStyle}
                label="Lyrics"
                icon={<Sparkles size={13} />}
                compact
              />

              <MacDropdown
                value={bgTheme}
                options={BG_THEME_OPTIONS}
                onChange={setBgTheme}
                label="Backdrop"
                icon={<Palette size={13} />}
                compact
              />

              <button
                type="button"
                className={`toolbar-icon-btn ${
                  activeTab === 'lyrics' ? 'is-active-macos' : ''
                }`}
                onClick={() =>
                  setActiveTab((prev) => (prev === 'lyrics' ? 'library' : 'lyrics'))
                }
                title="Toggle Live Lyrics (L)"
              >
                <Mic2 size={15} />
              </button>
            </div>
          </header>

          {/* Main Content Viewport */}
          <main className="mac-main-stage">
            {activeTab === 'lyrics' ? (
              <SyncedLyricsView
                track={currentTrack}
                lines={parsedLyrics.lines}
                isSynced={parsedLyrics.isSynced}
                currentTime={currentTime}
                isPlaying={isPlaying}
                lyricStyle={lyricStyle}
                syncOffset={syncOffset}
                onChangeOffset={(delta, reset) =>
                  setSyncOffset((prev) => (reset ? 0 : Number((prev + delta).toFixed(2))))
                }
                onSeek={handleSeek}
                onFetchOnlineLyrics={handleFetchOnlineLyrics}
                isFetchingLyrics={isFetchingLyrics}
              />
            ) : (
            <div className="library-stage">
              <div className="library-header">
                <div>
                  <h1>Songs</h1>
                  <p>
                    {filteredTracks.length} {filteredTracks.length === 1 ? 'track' : 'tracks'} in library
                  </p>
                </div>
                <div className="library-header-actions">
                  <MacDropdown
                    value={sortOrder}
                    options={SORT_OPTIONS}
                    onChange={setSortOrder}
                    label="Sort"
                    icon={<ArrowUpDown size={13} />}
                  />
                  <button
                    type="button"
                    className="mac-btn-primary"
                    onClick={() => setYtModalOpen(true)}
                  >
                    <CloudDownload size={15} />
                    <span>Import YouTube</span>
                  </button>
                </div>
              </div>

              {filteredTracks.length === 0 ? (
                <div className="library-empty">
                  <Disc3 size={40} />
                  <h3>No songs found</h3>
                  <p>Import a YouTube link or open a folder containing MP3, FLAC, or M4A tracks.</p>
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
                      return (
                        <button
                          key={track.id}
                          type="button"
                          className={`library-row ${isCurrent ? 'is-current' : ''}`}
                          onClick={() => playTrack(track)}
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
                                <Disc3 size={18} />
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
                          <span className="row-duration">{formatTime(track.duration)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            )}
          </main>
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
    </div>
  );
}

export default App;
