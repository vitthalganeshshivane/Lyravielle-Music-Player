import React, { useMemo } from 'react';
import { Disc3, Play, UserRound } from 'lucide-react';
import type { TrackInfo } from '../types';

interface CatalogViewsProps {
  mode: 'artists' | 'albums';
  tracks: TrackInfo[];
  onPlayTrack: (track: TrackInfo) => void;
}

export const CatalogViews: React.FC<CatalogViewsProps> = ({
  mode,
  tracks,
  onPlayTrack,
}) => {
  const artists = useMemo(() => {
    const map = new Map<
      string,
      { name: string; count: number; cover?: string; firstTrack: TrackInfo }
    >();
    for (const t of tracks) {
      const cur = map.get(t.artist);
      if (cur) {
        cur.count += 1;
        if (!cur.cover && t.coverDataUrl) cur.cover = t.coverDataUrl;
      } else {
        map.set(t.artist, {
          name: t.artist,
          count: 1,
          cover: t.coverDataUrl,
          firstTrack: t,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [tracks]);

  const albums = useMemo(() => {
    const map = new Map<
      string,
      { album: string; artist: string; count: number; cover?: string; firstTrack: TrackInfo }
    >();
    for (const t of tracks) {
      const key = `${t.album}::${t.artist}`;
      const cur = map.get(key);
      if (cur) {
        cur.count += 1;
      } else {
        map.set(key, {
          album: t.album,
          artist: t.artist,
          count: 1,
          cover: t.coverDataUrl,
          firstTrack: t,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.album.localeCompare(b.album));
  }, [tracks]);

  if (mode === 'artists') {
    return (
      <div className="catalog-scroll">
        <div className="artists-circle-grid">
          {artists.map((a) => (
            <button
              key={a.name}
              type="button"
              className="artist-circle-card"
              onClick={() => onPlayTrack(a.firstTrack)}
            >
              <div className="artist-avatar">
                {a.cover ? (
                  <img src={a.cover} alt={a.name} />
                ) : (
                  <UserRound size={36} />
                )}
              </div>
              <span className="artist-name">{a.name}</span>
              <span className="artist-sub">
                {a.count} {a.count === 1 ? 'song' : 'songs'}
              </span>
            </button>
          ))}
        </div>
        <div className="bottom-capsule-spacer" />
      </div>
    );
  }

  return (
    <div className="catalog-scroll">
      <div className="albums-square-grid">
        {albums.map((al) => (
          <div
            key={`${al.album}-${al.artist}`}
            className="album-square-card"
            onClick={() => onPlayTrack(al.firstTrack)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && onPlayTrack(al.firstTrack)}
          >
            <div className="album-square-art">
              {al.cover ? (
                <img src={al.cover} alt={al.album} />
              ) : (
                <div className="album-square-placeholder">
                  <Disc3 size={34} />
                </div>
              )}
              <div className="album-play-badge">
                <Play size={15} fill="currentColor" />
              </div>
            </div>
            <div className="album-square-title">{al.album}</div>
            <div className="album-square-artist">
              {al.artist} · {al.count} {al.count === 1 ? 'song' : 'songs'}
            </div>
          </div>
        ))}
      </div>
      <div className="bottom-capsule-spacer" />
    </div>
  );
};
