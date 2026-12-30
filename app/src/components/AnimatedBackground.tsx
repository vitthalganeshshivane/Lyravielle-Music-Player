import React from 'react';
import type { BackgroundThemeMode } from '../types';
import type { ThemePalette } from '../utils/colorExtract';

interface AnimatedBackgroundProps {
  palette: ThemePalette;
  mode: BackgroundThemeMode;
  isPlaying: boolean;
  energy: number; // 0..1 audio energy
}

export const AnimatedBackground: React.FC<AnimatedBackgroundProps> = ({
  palette,
  mode,
  isPlaying,
  energy,
}) => {
  const pulseScale = isPlaying ? 1 + energy * 0.14 : 1;

  return (
    <div
      className={`animated-bg mode-${mode} ${isPlaying ? 'is-playing' : ''}`}
      style={
        {
          '--orb-1': palette.primary,
          '--orb-2': palette.secondary,
          '--orb-3': palette.tertiary,
          '--pulse-scale': pulseScale.toFixed(3),
        } as React.CSSProperties
      }
      aria-hidden="true"
    >
      <div className="bg-orb orb-one" />
      <div className="bg-orb orb-two" />
      <div className="bg-orb orb-three" />
      <div className="bg-scrim" />
    </div>
  );
};
