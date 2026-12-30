import React from 'react';
import { FolderOpen, HardDrive, RefreshCw, ShieldCheck } from 'lucide-react';
import type { DataFolderInfo } from '../types';

interface SettingsViewProps {
  defaultMusicDir: string;
  dataInfo: DataFolderInfo | null;
  playlistsCount: number;
  pinsCount: number;
  onChooseDefaultFolder: () => void;
  onRescanLibrary: () => void;
  onOpenDataFolder: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  defaultMusicDir,
  dataInfo,
  playlistsCount,
  pinsCount,
  onChooseDefaultFolder,
  onRescanLibrary,
  onOpenDataFolder,
}) => {
  return (
    <div className="settings-scroll">
      <div className="settings-group">
        <div className="settings-group-header">
          <HardDrive size={16} />
          <div>
            <h3>Default Music Library Folder</h3>
            <p>
              Lyravielle automatically scans this folder on launch and saves YouTube
              downloads here.
            </p>
          </div>
        </div>

        <div className="settings-path-row">
          <code className="settings-path-box">
            {defaultMusicDir || 'Not configured'}
          </code>
          <button
            type="button"
            className="mac-btn-primary"
            onClick={onChooseDefaultFolder}
          >
            <FolderOpen size={14} />
            <span>Change Folder</span>
          </button>
          <button
            type="button"
            className="mac-btn-secondary"
            onClick={onRescanLibrary}
          >
            <RefreshCw size={14} />
            <span>Rescan</span>
          </button>
        </div>
      </div>

      <div className="settings-group">
        <div className="settings-group-header">
          <ShieldCheck size={16} />
          <div>
            <h3>Persistent User Data &amp; Lyrics Vault (.lyravielle)</h3>
            <p>
              Just like VS Code&apos;s <code>.vscode</code> folder, your playlists, pins,
              preferences, and synced <code>.lrc</code> lyrics are stored safely outside
              the app so they survive reinstalls.
            </p>
          </div>
        </div>

        <div className="settings-stats-grid">
          <div className="settings-stat-card">
            <span className="stat-num">{dataInfo?.cachedLyricsCount ?? 0}</span>
            <span className="stat-label">Cached .lrc Lyrics</span>
          </div>
          <div className="settings-stat-card">
            <span className="stat-num">{playlistsCount}</span>
            <span className="stat-label">Saved Playlists</span>
          </div>
          <div className="settings-stat-card">
            <span className="stat-num">{pinsCount}</span>
            <span className="stat-label">Pinned Items</span>
          </div>
        </div>

        <div className="settings-path-row">
          <code className="settings-path-box">
            {dataInfo?.dataDir || '~/.lyravielle'}
          </code>
          <button
            type="button"
            className="mac-btn-secondary"
            onClick={onOpenDataFolder}
          >
            <FolderOpen size={14} />
            <span>Open .lyravielle Folder</span>
          </button>
        </div>
      </div>

      <div className="bottom-capsule-spacer" />
    </div>
  );
};
