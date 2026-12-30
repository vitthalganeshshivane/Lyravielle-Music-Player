import React from 'react';
import { Disc3, ListMusic, Pin, Play, X } from 'lucide-react';
import type { PinItem, Playlist, TrackInfo } from '../types';

interface PinsViewProps {
  pins: PinItem[];
  tracks: TrackInfo[];
  playlists: Playlist[];
  currentTrackId: string | null;
  isPlaying: boolean;
  onPlayTrack: (track: TrackInfo) => void;
  onOpenPlaylist: (playlistId: string) => void;
  onUnpin: (pinId: string) => void;
}

export const PinsView: React.FC<PinsViewProps> = ({
  pins,
  tracks,
  playlists,
  currentTrackId,
  isPlaying,
  onPlayTrack,
  onOpenPlaylist,
  onUnpin,
}) => {
  const pinnedTracks = pins.filter((p) => p.kind === 'track');
  const pinnedPlaylists = pins.filter((p) => p.kind === 'playlist');

  if (pins.length === 0) {
    return (
      <div className="lyrics-empty-stage">
        <Pin size={38} />
        <h3>No Pinned Items Yet</h3>
        <p>
          Click the Pin icon on any song or playlist to feature it here on your Pins
          dashboard.
        </p>
      </div>
    );
  }

  return (
    <div className="home-editorial-scroll">
      {pinnedTracks.length > 0 && (
        <section className="editorial-section">
          <div className="editorial-section-heading">
            <span>Pinned Songs</span>
          </div>
          <div className="pins-dashboard-grid">
            {pinnedTracks.map((pin) => {
              const track = tracks.find((t) => t.id === pin.targetId);
              const isCurrent = track && track.id === currentTrackId;
              return (
                <div
                  key={pin.id}
                  className={`pin-dash-card ${isCurrent ? 'is-current' : ''}`}
                  onClick={() => track && onPlayTrack(track)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && track && onPlayTrack(track)}
                >
                  <div className="pin-dash-art">
                    {track?.coverDataUrl || pin.coverDataUrl ? (
                      <img
                        src={track?.coverDataUrl || pin.coverDataUrl}
                        alt={pin.label}
                      />
                    ) : (
                      <Disc3 size={34} />
                    )}
                    <div className="album-play-badge">
                      {isCurrent && isPlaying ? (
                        <span className="eq-mini">
                          <i />
                          <i />
                          <i />
                        </span>
                      ) : (
                        <Play size={15} fill="currentColor" />
                      )}
                    </div>
                    <button
                      type="button"
                      className="pin-dash-remove"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUnpin(pin.id);
                      }}
                      title="Unpin"
                    >
                      <X size={12} />
                    </button>
                  </div>
                  <div className="album-square-title">{pin.label}</div>
                  <div className="album-square-artist">{pin.sublabel}</div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {pinnedPlaylists.length > 0 && (
        <section className="editorial-section">
          <div className="editorial-section-heading">
            <span>Pinned Playlists</span>
          </div>
          <div className="pins-dashboard-grid">
            {pinnedPlaylists.map((pin) => {
              const pl = playlists.find((p) => p.id === pin.targetId);
              const firstTrack = pl
                ? tracks.find((t) => t.id === pl.trackIds[0])
                : undefined;
              return (
                <div
                  key={pin.id}
                  className="pin-dash-card"
                  onClick={() => onOpenPlaylist(pin.targetId)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) =>
                    e.key === 'Enter' && onOpenPlaylist(pin.targetId)
                  }
                >
                  <div className="pin-dash-art">
                    {firstTrack?.coverDataUrl ? (
                      <img src={firstTrack.coverDataUrl} alt={pin.label} />
                    ) : (
                      <ListMusic size={34} />
                    )}
                    <button
                      type="button"
                      className="pin-dash-remove"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUnpin(pin.id);
                      }}
                      title="Unpin"
                    >
                      <X size={12} />
                    </button>
                  </div>
                  <div className="album-square-title">{pin.label}</div>
                  <div className="album-square-artist">
                    {pl ? `${pl.trackIds.length} songs` : pin.sublabel}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="bottom-capsule-spacer" />
    </div>
  );
};
