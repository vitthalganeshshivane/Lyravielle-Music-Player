import React, { useState } from 'react';
import { ListMusic, Pin, Play, Plus, Trash2 } from 'lucide-react';
import type { Playlist, TrackInfo } from '../types';

interface PlaylistsViewProps {
  playlists: Playlist[];
  tracks: TrackInfo[];
  pinnedIds: Set<string>;
  onOpenPlaylist: (playlistId: string) => void;
  onPlayPlaylist: (playlist: Playlist) => void;
  onCreatePlaylist: (name: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onTogglePinPlaylist: (playlist: Playlist) => void;
}

export const PlaylistsView: React.FC<PlaylistsViewProps> = ({
  playlists,
  tracks,
  pinnedIds,
  onOpenPlaylist,
  onPlayPlaylist,
  onCreatePlaylist,
  onDeletePlaylist,
  onTogglePinPlaylist,
}) => {
  const [newName, setNewName] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const trackMap = new Map(tracks.map((t) => [t.id, t]));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreatePlaylist(newName.trim());
    setNewName('');
    setShowCreate(false);
  };

  return (
    <div className="home-editorial-scroll">
      <div className="playlists-dash-toolbar">
        <p className="playlists-dash-sub">
          {playlists.length} {playlists.length === 1 ? 'playlist' : 'playlists'} · Deleting
          a playlist keeps all audio files safe on disk
        </p>
        <button
          type="button"
          className="mac-btn-primary"
          onClick={() => setShowCreate((s) => !s)}
        >
          <Plus size={14} />
          <span>New Playlist</span>
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleSubmit} className="playlist-create-inline">
          <input
            type="text"
            placeholder="Enter playlist name..."
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            autoFocus
          />
          <button type="submit" className="mac-btn-primary">
            Create
          </button>
          <button
            type="button"
            className="mac-btn-secondary"
            onClick={() => setShowCreate(false)}
          >
            Cancel
          </button>
        </form>
      )}

      {playlists.length === 0 ? (
        <div className="lyrics-empty-stage">
          <ListMusic size={38} />
          <h3>No Playlists Yet</h3>
          <p>Click &ldquo;New Playlist&rdquo; to organize your songs and drag-reorder them.</p>
        </div>
      ) : (
        <div className="pins-dashboard-grid">
          {playlists.map((pl) => {
            const firstTrack = pl.trackIds
              .map((id) => trackMap.get(id))
              .find(Boolean);
            const isPinned = pinnedIds.has(pl.id);
            return (
              <div
                key={pl.id}
                className="pin-dash-card"
                onClick={() => onOpenPlaylist(pl.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onOpenPlaylist(pl.id)}
              >
                <div className="pin-dash-art">
                  {firstTrack?.coverDataUrl ? (
                    <img src={firstTrack.coverDataUrl} alt={pl.name} />
                  ) : (
                    <ListMusic size={34} />
                  )}
                  {pl.trackIds.length > 0 && (
                    <button
                      type="button"
                      className="album-play-badge"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPlayPlaylist(pl);
                      }}
                      title="Play Playlist"
                    >
                      <Play size={15} fill="currentColor" />
                    </button>
                  )}
                  <div className="pl-card-top-actions">
                    <button
                      type="button"
                      className={`pin-dash-mini ${isPinned ? 'is-pinned' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onTogglePinPlaylist(pl);
                      }}
                      title={isPinned ? 'Unpin' : 'Pin to Sidebar'}
                    >
                      <Pin size={11} />
                    </button>
                    <button
                      type="button"
                      className="pin-dash-mini danger"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeletePlaylist(pl.id);
                      }}
                      title="Delete Playlist"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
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
      )}

      <div className="bottom-capsule-spacer" />
    </div>
  );
};
