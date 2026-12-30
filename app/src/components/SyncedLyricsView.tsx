import React, { useEffect, useMemo, useRef } from 'react';
import { Disc3, Minus, Plus, RotateCcw, Sparkles } from 'lucide-react';
import type { LyricLine, LyricStyleMode, TrackInfo } from '../types';

interface SyncedLyricsViewProps {
  track: TrackInfo | null;
  lines: LyricLine[];
  isSynced: boolean;
  currentTime: number;
  isPlaying: boolean;
  lyricStyle: LyricStyleMode;
  syncOffset: number;
  onChangeOffset: (delta: number, reset?: boolean) => void;
  onSeek: (time: number) => void;
  onFetchOnlineLyrics: () => void;
  isFetchingLyrics: boolean;
}

export const SyncedLyricsView: React.FC<SyncedLyricsViewProps> = ({
  track,
  lines,
  isSynced,
  currentTime,
  isPlaying,
  lyricStyle,
  syncOffset,
  onChangeOffset,
  onSeek,
  onFetchOnlineLyrics,
  isFetchingLyrics,
}) => {
  const activeRef = useRef<HTMLButtonElement | null>(null);
  const userScrollingRef = useRef(false);
  const scrollTimerRef = useRef<number | null>(null);

  const effectiveTime = currentTime + syncOffset;

  const activeIndex = useMemo(() => {
    if (!isSynced || lines.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < lines.length; i++) {
      if (effectiveTime >= lines[i].time) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [effectiveTime, isSynced, lines]);

  useEffect(() => {
    if (userScrollingRef.current) return;
    if (activeRef.current) {
      activeRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeIndex]);

  const handleManualScroll = () => {
    userScrollingRef.current = true;
    if (scrollTimerRef.current) {
      window.clearTimeout(scrollTimerRef.current);
    }
    scrollTimerRef.current = window.setTimeout(() => {
      userScrollingRef.current = false;
    }, 3200);
  };

  if (!track) {
    return (
      <div className="lyrics-empty-stage">
        <div className="lyrics-empty-card">
          <Disc3 size={38} />
          <h2>No Track Selected</h2>
          <p>Select a song from your library or import a YouTube link.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="cinema-lyrics-layout">
      {/* Left Artwork Stage (clean Apple Music proportions) */}
      <aside className="cinema-artwork-panel">
        <div className={`cinema-cover-wrap ${isPlaying ? 'is-playing' : ''}`}>
          {track.coverDataUrl ? (
            <img
              src={track.coverDataUrl}
              alt={track.title}
              className="cinema-cover-img"
            />
          ) : (
            <div className="cinema-cover-placeholder">
              <Disc3 size={56} />
            </div>
          )}
        </div>

        <div className="cinema-track-meta">
          <h1 className="cinema-track-title" title={track.title}>
            {track.title}
          </h1>
          <p className="cinema-track-artist">
            {track.artist}
            {track.album && track.album !== 'Single' ? ` — ${track.album}` : ''}
          </p>
        </div>

        {/* Subtle hover-revealed Sync Offset control */}
        <div className="sync-tuner">
          <button
            type="button"
            className="sync-tuner-btn"
            onClick={() => onChangeOffset(-0.25)}
            title="Delay lyrics (-0.25s)"
          >
            <Minus size={11} />
          </button>
          <span className="sync-tuner-value">
            Sync {syncOffset >= 0 ? `+${syncOffset.toFixed(2)}s` : `${syncOffset.toFixed(2)}s`}
          </span>
          <button
            type="button"
            className="sync-tuner-btn"
            onClick={() => onChangeOffset(0.25)}
            title="Advance lyrics (+0.25s)"
          >
            <Plus size={11} />
          </button>
          {syncOffset !== 0 && (
            <button
              type="button"
              className="sync-tuner-btn"
              onClick={() => onChangeOffset(0, true)}
              title="Reset sync offset"
            >
              <RotateCcw size={10} />
            </button>
          )}
        </div>
      </aside>

      {/* Right Synced Lyrics Scroll Stage */}
      <section
        className={`cinema-lyrics-scroll style-${lyricStyle}`}
        onWheel={handleManualScroll}
        onTouchMove={handleManualScroll}
      >
        {lines.length === 0 ? (
          <div className="lyrics-missing-state">
            <p>No lyrics found for this track yet.</p>
            <button
              type="button"
              className="mac-btn-primary"
              onClick={onFetchOnlineLyrics}
              disabled={isFetchingLyrics}
            >
              <Sparkles size={14} />
              <span>{isFetchingLyrics ? 'Searching LRCLIB...' : 'Fetch Synced Lyrics'}</span>
            </button>
          </div>
        ) : (
          <div className="lyrics-list-inner">
            <div className="lyrics-spacer" />
            {lines.map((line, index) => {
              const isActive = isSynced && index === activeIndex;
              const isPast = isSynced && activeIndex !== -1 && index < activeIndex;
              const distance = activeIndex === -1 ? 0 : Math.abs(index - activeIndex);

              let sweepProgress = 0;
              if (isActive && line.endTime && line.endTime > line.time) {
                sweepProgress = Math.min(
                  100,
                  Math.max(
                    0,
                    ((effectiveTime - line.time) / (line.endTime - line.time)) * 100
                  )
                );
              } else if (isActive || isPast) {
                sweepProgress = 100;
              }

              return (
                <button
                  key={line.id}
                  ref={isActive ? activeRef : null}
                  type="button"
                  onClick={() => isSynced && onSeek(Math.max(0, line.time - syncOffset))}
                  className={`lyric-line ${isActive ? 'is-active' : ''} ${
                    isPast ? 'is-past' : ''
                  } ${distance > 3 ? 'is-far' : ''}`}
                  style={
                    {
                      '--sweep': `${sweepProgress.toFixed(1)}%`,
                      '--dist': Math.min(distance, 5),
                    } as React.CSSProperties
                  }
                >
                  <span className="lyric-line-text">{line.text}</span>
                </button>
              );
            })}
            <div className="lyrics-spacer" />
          </div>
        )}
      </section>
    </div>
  );
};
