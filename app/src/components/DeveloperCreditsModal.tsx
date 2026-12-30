import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Sparkles,
  X,
} from 'lucide-react';

interface DeveloperCreditsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const DEVELOPER = {
  fullName: 'Vitthal Ganesh Shivane',
  initials: 'VS',
  role: 'Full-Stack Developer · TARS Technologies',
  location: 'Nagpur, India',
  bio: 'MERN & Desktop Engineer crafting scalable web platforms, RESTful APIs, and native-feeling desktop experiences.',
  portfolio: 'https://vitthalganeshshivane.vercel.app',
  github: 'https://github.com/vitthalganeshshivane',
  linkedin: 'https://linkedin.com/in/vitthalganeshshivane',
  email: 'vitthalganeshshivane@gmail.com',
  stack: ['React', 'TypeScript', 'Node.js', 'MongoDB', 'Tauri', 'Rust'],
};

export const DeveloperCreditsModal: React.FC<DeveloperCreditsModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(DEVELOPER.email).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="mac-modal-backdrop" onClick={onClose}>
      <div
        className="mac-modal-sheet dev-premium-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="dev-close-float"
          onClick={onClose}
          aria-label="Close developer credits"
        >
          <X size={14} />
        </button>

        {/* Hero Identity Header */}
        <div className="dev-hero-banner">
          <div className="dev-monogram">{DEVELOPER.initials}</div>
          <div className="dev-hero-text">
            <div className="dev-app-tag">
              <Sparkles size={11} />
              <span>Lyravielle v0.1 · Crafted by</span>
            </div>
            <h2 className="dev-full-name">{DEVELOPER.fullName}</h2>
            <p className="dev-role-line">{DEVELOPER.role}</p>
            <div className="dev-loc-line">
              <MapPin size={11} />
              <span>{DEVELOPER.location}</span>
            </div>
          </div>
        </div>

        <p className="dev-bio">{DEVELOPER.bio}</p>

        {/* Tech Stack Chips */}
        <div className="dev-stack-row">
          {DEVELOPER.stack.map((tech) => (
            <span key={tech} className="dev-stack-chip">
              {tech}
            </span>
          ))}
        </div>

        {/* 2x2 Premium Link Tiles */}
        <div className="dev-links-grid">
          <a
            href={DEVELOPER.github}
            target="_blank"
            rel="noreferrer"
            className="dev-link-tile"
          >
            <div className="dev-tile-top">
              <span className="dev-tile-kicker">GitHub</span>
              <ExternalLink size={12} />
            </div>
            <span className="dev-tile-val">@vitthalganeshshivane</span>
          </a>

          <a
            href={DEVELOPER.linkedin}
            target="_blank"
            rel="noreferrer"
            className="dev-link-tile"
          >
            <div className="dev-tile-top">
              <span className="dev-tile-kicker">LinkedIn</span>
              <ExternalLink size={12} />
            </div>
            <span className="dev-tile-val">in/vitthalganeshshivane</span>
          </a>

          <a
            href={DEVELOPER.portfolio}
            target="_blank"
            rel="noreferrer"
            className="dev-link-tile"
          >
            <div className="dev-tile-top">
              <span className="dev-tile-kicker">Portfolio</span>
              <Globe size={12} />
            </div>
            <span className="dev-tile-val">vitthalganeshshivane.vercel.app</span>
          </a>

          <div className="dev-link-tile">
            <div className="dev-tile-top">
              <span className="dev-tile-kicker">Email</span>
              <button
                type="button"
                className="dev-copy-btn"
                onClick={handleCopyEmail}
                title="Copy email address"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
              </button>
            </div>
            <a href={`mailto:${DEVELOPER.email}`} className="dev-tile-val dev-mail-link">
              <Mail size={11} />
              <span>{DEVELOPER.email}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
