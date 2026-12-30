import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Disc3,
  GripVertical,
  ListPlus,
  Pencil,
  Pin,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { Playlist, TrackInfo } from '../types';

interface PlaylistViewProps {
  playlist: Playlist;
  allTracks: TrackInfo[];
  currentTrackId: string | null;
  isPlaying: boolean;
  isPinned: boolean;
  onPlayTrack: (track: TrackInfo) => void;
  onReorderTracks: (playlistId: string, fromIndex: number, toIndex: number) => void;
  onRemoveTrack: (playlistId: string, trackId: string) => void;
  onAddTrack: (playlistId: string, trackId: string) => void;
  onRenamePlaylist: (playlistId: string, newName: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onTogglePinPlaylist: (playlist: Playlist) => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const PlaylistView: React.FC<PlaylistViewProps> = ({
  playlist,
  allTracks,
  currentTrackId,
  isPlaying,
  isPinned,
  onPlayTrack,
  onReorderTracks,
  onRemoveTrack,
  onAddTrack,
  onRenamePlaylist,
  onDeletePlaylist,
  onTogglePinPlaylist,
}) => {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [isRenaming, setIsRenaming] = useState(false);
  const [draftName, setDraftName] = useState(playlist.name);
  const [showAddSongs, setShowAddSongs] = useState(false);

  const trackMap = new Map(allTracks.map((t) => [t.id, t]));
  const playlistTracks = playlist.trackIds
    .map((id) => trackMap.get(id))
    .filter((t): t is TrackInfo => Boolean(t));

  const availableToAdd = allTracks.filter(
    (t) => !playlist.trackIds.includes(t.id)
  );

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftName.trim()) {
      onRenamePlaylist(playlist.id, draftName.trim());
    }
    setIsRenaming(false);
  };

  return (
    <div className="playlist-stage">
      {/* Playlist Header */}
      <div className="playlist-hero-header">
        <div className="playlist-cover-collage">
          {playlistTracks[0]?.coverDataUrl ? (
            <img src={playlistTracks[0].coverDataUrl} alt={playlist.name} />
          ) : (
            <Disc3 size={48} />
          )}
        </div>

        <div className="playlist-hero-info">
          <span className="hero-kicker">PLAYLIST</span>
          {isRenaming ? (
            <form onSubmit={handleRenameSubmit} className="playlist-rename-form">
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                autoFocus
                onBlur={handleRenameSubmit}
              />
              <button type="submit" className="mac-btn-primary">
                <Check size={14} />
              </button>
            </form>
          ) : (
            <h2 className="playlist-title">{playlist.name}</h2>
          )}
          <p className="playlist-sub">
            {playlistTracks.length}{' '}
            {playlistTracks.length === 1 ? 'song' : 'songs'} · Drag rows to reorder
          </p>

          <div className="playlist-actions-bar">
            {playlistTracks.length > 0 && (
              <button
                type="button"
                className="mac-btn-primary"
                onClick={() => onPlayTrack(playlistTracks[0])}
              >
                <Play size={14} fill="currentColor" />
                <span>Play</span>
              </button>
            )}
            <button
              type="button"
              className="mac-btn-secondary"
              onClick={() => setShowAddSongs((s) => !s)}
            >
              <ListPlus size={14} />
              <span>{showAddSongs ? 'Done Adding' : 'Add Songs'}</span>
            </button>
            <button
              type="button"
              className="mac-btn-secondary"
              onClick={() => {
                setDraftName(playlist.name);
                setIsRenaming(true);
              }}
              title="Rename Playlist"
            >
              <Pencil size={13} />
              <span>Rename</span>
            </button>
            <button
              type="button"
              className={`mac-btn-secondary ${isPinned ? 'is-pinned-btn' : ''}`}
              onClick={() => onTogglePinPlaylist(playlist)}
              title={isPinned ? 'Unpin Playlist' : 'Pin to Sidebar'}
            >
              <Pin size={13} />
              <span>{isPinned ? 'Pinned' : 'Pin'}</span>
            </button>
            <button
              type="button"
              className="mac-btn-danger"
              onClick={() => onDeletePlaylist(playlist.id)}
              title="Delete Playlist (keeps all song files safe)"
            >
              <Trash2 size={13} />
              <span>Delete Playlist</span>
            </button>
          </div>
        </div>
      </div>

      {/* Inline Add Songs Picker */}
      {showAddSongs && (
        <div className="playlist-add-drawer">
          <div className="add-drawer-header">
            <span>Add songs from your library</span>
            <button
              type="button"
              className="dl-close-btn"
              onClick={() => setShowAddSongs(false)}
            >
              <X size={13} />
            </button>
          </div>
          {availableToAdd.length === 0 ? (
            <div className="add-drawer-empty">All library songs are already in this playlist.</div>
          ) : (
            <div className="add-drawer-list">
              {availableToAdd.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="add-drawer-item"
                  onClick={() => onAddTrack(playlist.id, t.id)}
                >
                  <Plus size={14} className="add-plus-icon" />
                  <span className="add-item-title">{t.title}</span>
                  <span className="add-item-artist">{t.artist}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Draggable Playlist Tracks */}
      <div className="library-table">
        <div className="playlist-table-head">
          <span />
          <span>#</span>
          <span>Title</span>
          <span>Album</span>
          <span>Order / Actions</span>
        </div>

        <div className="library-table-body">
          {playlistTracks.length === 0 ? (
            <div className="lyrics-empty-stage">
              <p>This playlist is empty. Click &ldquo;Add Songs&rdquo; above to add tracks.</p>
            </div>
          ) : (
            playlistTracks.map((track, idx) => {
              const isCurrent = track.id === currentTrackId;
              const isDragTarget = dragOverIndex === idx && dragIndex !== idx;
              return (
                <div
                  key={track.id}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverIndex(idx);
                  }}
                  onDragLeave={() => setDragOverIndex(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIndex !== null && dragIndex !== idx) {
                      onReorderTracks(playlist.id, dragIndex, idx);
                    }
                    setDragIndex(null);
                    setDragOverIndex(null);
                  }}
                  onDragEnd={() => {
                    setDragIndex(null);
                    setDragOverIndex(null);
                  }}
                  className={`playlist-row ${isCurrent ? 'is-current' : ''} ${
                    isDragTarget ? 'is-drop-target' : ''
                  }`}
                  onClick={() => onPlayTrack(track)}
                >
                  <span className="drag-handle" title="Drag to reorder">
                    <GripVertical size={14} />
                  </span>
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
                  <span
                    className="playlist-row-actions"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="row-mini-btn"
                      disabled={idx === 0}
                      onClick={() => onReorderTracks(playlist.id, idx, idx - 1)}
                      title="Move Up"
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      className="row-mini-btn"
                      disabled={idx === playlistTracks.length - 1}
                      onClick={() => onReorderTracks(playlist.id, idx, idx + 1)}
                      title="Move Down"
                    >
                      <ArrowDown size={12} />
                    </button>
                    <span className="row-duration">{formatTime(track.duration)}</span>
                    <button
                      type="button"
                      className="row-mini-btn danger"
                      onClick={() => onRemoveTrack(playlist.id, track.id)}
                      title="Remove from playlist (file stays on disk)"
                    >
                      <X size={12} />
                    </button>
                  </span>
                </div>
              );
            })
          )}
          <div className="bottom-capsule-spacer" />
        </div>
      </div>
    </div>
  );
};
