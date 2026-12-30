import React from 'react';
import { CheckCircle2, CloudDownload, Gauge, X } from 'lucide-react';
import type { DownloadProgressEvent } from '../types';

interface DownloadProgressPanelProps {
  progress: DownloadProgressEvent | null;
  isDownloading: boolean;
  isComplete: boolean;
  error: string | null;
  onDismiss: () => void;
}

export const DownloadProgressPanel: React.FC<DownloadProgressPanelProps> = ({
  progress,
  isDownloading,
  isComplete,
  error,
  onDismiss,
}) => {
  if (!isDownloading && !isComplete && !error) return null;

  const pct = Math.min(100, Math.max(0, progress?.percent ?? 0));

  return (
    <div className="mac-download-panel" role="status" aria-live="polite">
      <div className="dl-panel-header">
        <div className="dl-panel-title">
          {isComplete ? (
            <CheckCircle2 size={15} className="dl-icon-done" />
          ) : (
            <CloudDownload size={15} className="dl-icon-active" />
          )}
          <span>
            {error
              ? 'Download Failed'
              : isComplete
                ? 'Track Ready'
                : progress?.stage || 'Preparing download...'}
          </span>
        </div>
        <div className="dl-panel-right">
          {!error && !isComplete && progress?.speed && progress.speed !== '—' && (
            <span className="dl-speed-badge">
              <Gauge size={11} />
              <span>{progress.speed}</span>
            </span>
          )}
          {!isDownloading && (
            <button
              type="button"
              className="dl-close-btn"
              onClick={onDismiss}
              aria-label="Dismiss download panel"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {error ? (
        <div className="dl-error-text">{error}</div>
      ) : (
        <>
          <div className="dl-progress-track">
            <div
              className={`dl-progress-fill ${isComplete ? 'is-done' : ''}`}
              style={{ width: `${isComplete ? 100 : pct}%` }}
            />
          </div>

          <div className="dl-panel-stats">
            <span>{isComplete ? '100%' : `${pct.toFixed(1)}%`}</span>
            <span>
              {progress?.downloaded && progress.downloaded !== '—'
                ? `${progress.downloaded} / ${progress.total}`
                : 'Initializing...'}
            </span>
            <span>
              {isComplete
                ? 'Synced & Added'
                : progress?.eta && progress.eta !== '—'
                  ? `ETA ${progress.eta}`
                  : ''}
            </span>
          </div>
        </>
      )}
    </div>
  );
};
