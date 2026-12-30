import React, { useState } from 'react';
import { Download, Link2, Sparkles, X } from 'lucide-react';

interface YouTubeImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDownload: (url: string) => Promise<void>;
  isDownloading: boolean;
  error?: string | null;
}

export const YouTubeImportModal: React.FC<YouTubeImportModalProps> = ({
  isOpen,
  onClose,
  onDownload,
  isDownloading,
  error,
}) => {
  const [url, setUrl] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() || isDownloading) return;
    await onDownload(url.trim());
    setUrl('');
  };

  return (
    <div className="mac-modal-backdrop" onClick={onClose}>
      <div className="mac-modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="mac-modal-header">
          <div className="mac-modal-title-group">
            <div className="mac-modal-badge">
              <Sparkles size={15} />
            </div>
            <div>
              <h3>Import from YouTube</h3>
              <p>Downloads 320k-grade MP3, HD cover art, ID3 tags &amp; synced lyrics</p>
            </div>
          </div>
          <button
            type="button"
            className="mac-icon-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mac-modal-form">
          <div className="mac-input-wrap">
            <Link2 size={16} className="mac-input-icon" />
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Paste YouTube or YouTube Music link..."
              autoFocus
              disabled={isDownloading}
              required
            />
          </div>

          {error && <div className="mac-modal-error">{error}</div>}

          <div className="mac-modal-actions">
            <button
              type="button"
              className="mac-btn-secondary"
              onClick={onClose}
              disabled={isDownloading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="mac-btn-primary"
              disabled={isDownloading || !url.trim()}
            >
              <Download size={15} />
              <span>{isDownloading ? 'Downloading & Syncing...' : 'Download Track'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
