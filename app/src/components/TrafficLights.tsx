import React from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';

export const TrafficLights: React.FC = () => {
  const handleClose = async () => {
    try {
      await getCurrentWindow().close();
    } catch {
      // Browser preview fallback
    }
  };

  const handleMinimize = async () => {
    try {
      await getCurrentWindow().minimize();
    } catch {
      // Browser preview fallback
    }
  };

  const handleMaximize = async () => {
    try {
      await getCurrentWindow().toggleMaximize();
    } catch {
      // Browser preview fallback
    }
  };

  return (
    <div className="traffic-lights" aria-label="Window controls">
      <button
        type="button"
        className="traffic-dot dot-close"
        onClick={handleClose}
        title="Close"
        aria-label="Close window"
      >
        <svg viewBox="0 0 12 12" className="traffic-glyph">
          <path d="M3.2 3.2L8.8 8.8M8.8 3.2L3.2 8.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </button>
      <button
        type="button"
        className="traffic-dot dot-min"
        onClick={handleMinimize}
        title="Minimize"
        aria-label="Minimize window"
      >
        <svg viewBox="0 0 12 12" className="traffic-glyph">
          <path d="M2.6 6H9.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </button>
      <button
        type="button"
        className="traffic-dot dot-max"
        onClick={handleMaximize}
        title="Maximize"
        aria-label="Maximize window"
      >
        <svg viewBox="0 0 12 12" className="traffic-glyph">
          <path d="M6 2.6V9.4M2.6 6H9.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
};
