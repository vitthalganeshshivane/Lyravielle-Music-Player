import React from 'react';
import { ChevronRight, Disc3, Heart, ListMusic, Mic2, Pin, Play } from 'lucide-react';
import type { Playlist, TrackInfo } from '../types';

interface HomeViewProps {
  tracks: TrackInfo[];
  playlists: Playlist[];
  currentTrackId: string | null;
  isPlaying: boolean;
  favorites: Set<string>;
  pinnedIds: Set<string>;
  onPlayTrack: (track: TrackInfo) => void;
  onToggleFavorite: (trackId: string) => void;
  onTogglePinTrack: (track: TrackInfo) => void;
  onOpenPlaylist: (playlistId: string) => void;
  onNavigate: (tab: 'library' | 'albums' | 'lyrics' | 'playlists') => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  tracks,
  playlists,
  currentTrackId,
  isPlaying,
  favorites,
  pinnedIds,
  onPlayTrack,
  onToggleFavorite,
  onTogglePinTrack,
  onOpenPlaylist,
  onNavigate,
}) => {
  const featured = tracks.slice(0, 3);
  const quickSongs = tracks.slice(0, 12);

  // Group unique albums
  const albumsMap = new Map<
    string,
    { album: string; artist: string; cover?: string; firstTrack: TrackInfo; count: number }
  >();
  for (const t of tracks) {
    const key = `${t.album}::${t.artist}`;
    const existing = albumsMap.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      albumsMap.set(key, {
        album: t.album,
        artist: t.artist,
        cover: t.coverDataUrl,
        firstTrack: t,
        count: 1,
      });
    }
  }
  const recentAlbums = Array.from(albumsMap.values()).slice(0, 6);

  const heroLabels = ['FEATURED TRACK', 'SYNCED LYRICS', 'TOP PICK'];

  return (
    <div className="home-editorial-scroll">
      {/* Featured 3-Card Hero Row (matching macOS Tahoe Music "New") */}
      {featured.length > 0 && (
        <section className="editorial-section">
          <div className="editorial-hero-grid">
            {featured.map((track, idx) => (
              <div
                key={track.id}
                className="hero-card"
                onClick={() => onPlayTrack(track)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onPlayTrack(track)}
              >
                <div className="hero-card-meta">
                  <span className="hero-kicker">
                    {track.lyricsFormat === 'lrc' ? 'SYNCED LYRICS' : heroLabels[idx % 3]}
                  </span>
                  <h3 className="hero-title">{track.title}</h3>
                  <p className="hero-subtitle">{track.artist}</p>
                </div>
                <div className="hero-art-box">
                  {track.coverDataUrl ? (
                    <img src={track.coverDataUrl} alt={track.title} />
                  ) : (
                    <div className="hero-art-placeholder">
                      <Disc3 size={42} />
                    </div>
                  )}
                  <div className="hero-play-overlay">
                    <span className="hero-play-circle">
                      <Play size={18} fill="currentColor" />
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3-Column Compact Song Grid (matching "Best New Songs >") */}
      {quickSongs.length > 0 && (
        <section className="editorial-section">
          <button
            type="button"
            className="editorial-section-heading"
            onClick={() => onNavigate('library')}
          >
            <span>Top Songs</span>
            <ChevronRight size={17} />
          </button>

          <div className="compact-songs-grid">
            {quickSongs.map((track) => {
              const isCurrent = track.id === currentTrackId;
              const isFav = favorites.has(track.id);
              return (
                <div
                  key={track.id}
                  className={`compact-song-row ${isCurrent ? 'is-current' : ''}`}
                  onClick={() => onPlayTrack(track)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && onPlayTrack(track)}
                >
                  <div className="compact-song-art">
                    {track.coverDataUrl ? (
                      <img src={track.coverDataUrl} alt={track.title} />
                    ) : (
                      <Disc3 size={18} />
                    )}
                    <div className="compact-art-hover">
                      {isCurrent && isPlaying ? (
                        <span className="eq-mini">
                          <i />
                          <i />
                          <i />
                        </span>
                      ) : (
                        <Play size={14} fill="currentColor" />
                      )}
                    </div>
                  </div>

                  <div className="compact-song-meta">
                    <span className="compact-song-title">{track.title}</span>
                    <span className="compact-song-artist">{track.artist}</span>
                  </div>

                  <div className="compact-song-actions">
                    {track.lyricsFormat === 'lrc' && (
                      <span
                        className="compact-lrc-dot"
                        title="Live synced lyrics available"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPlayTrack(track);
                          onNavigate('lyrics');
                        }}
                      >
                        <Mic2 size={12} />
                      </span>
                    )}
                    <button
                      type="button"
                      className={`compact-fav-btn ${pinnedIds.has(track.id) ? 'is-fav' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onTogglePinTrack(track);
                      }}
                      title={pinnedIds.has(track.id) ? 'Unpin' : 'Pin to Sidebar'}
                    >
                      <Pin size={12} />
                    </button>
                    <button
                      type="button"
                      className={`compact-fav-btn ${isFav ? 'is-fav' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(track.id);
                      }}
                      title={isFav ? 'Remove from Favorites' : 'Add to Favorites'}
                    >
                      <Heart size={13} fill={isFav ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Your Playlists Row */}
      {playlists.length > 0 && (
        <section className="editorial-section">
          <button
            type="button"
            className="editorial-section-heading"
            onClick={() => onNavigate('playlists')}
          >
            <span>Your Playlists</span>
            <ChevronRight size={17} />
          </button>

          <div className="albums-square-grid">
            {playlists.map((pl) => {
              const firstTrack = tracks.find((t) => t.id === pl.trackIds[0]);
              return (
                <div
                  key={pl.id}
                  className="album-square-card"
                  onClick={() => onOpenPlaylist(pl.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && onOpenPlaylist(pl.id)}
                >
                  <div className="album-square-art">
                    {firstTrack?.coverDataUrl ? (
                      <img src={firstTrack.coverDataUrl} alt={pl.name} />
                    ) : (
                      <div className="album-square-placeholder">
                        <ListMusic size={34} />
                      </div>
                    )}
                    {firstTrack && (
                      <div
                        className="album-play-badge"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPlayTrack(firstTrack);
                        }}
                      >
                        <Play size={15} fill="currentColor" />
                      </div>
                    )}
                  </div>
                  <div className="album-square-title">{pl.name}</div>
                  <div className="album-square-artist">
                    {pl.trackIds.length}{' '}
                    {pl.trackIds.length === 1 ? 'song' : 'songs'}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Albums Row (matching "New This Week >") */}
      {recentAlbums.length > 0 && (
        <section className="editorial-section">
          <button
            type="button"
            className="editorial-section-heading"
            onClick={() => onNavigate('albums')}
          >
            <span>Recently Added</span>
            <ChevronRight size={17} />
          </button>

          <div className="albums-square-grid">
            {recentAlbums.map((item) => (
              <div
                key={`${item.album}-${item.artist}`}
                className="album-square-card"
                onClick={() => onPlayTrack(item.firstTrack)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onPlayTrack(item.firstTrack)}
              >
                <div className="album-square-art">
                  {item.cover ? (
                    <img src={item.cover} alt={item.album} />
                  ) : (
                    <div className="album-square-placeholder">
                      <Disc3 size={34} />
                    </div>
                  )}
                  <div className="album-play-badge">
                    <Play size={15} fill="currentColor" />
                  </div>
                </div>
                <div className="album-square-title">{item.album}</div>
                <div className="album-square-artist">{item.artist}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="bottom-capsule-spacer" />
    </div>
  );
};
