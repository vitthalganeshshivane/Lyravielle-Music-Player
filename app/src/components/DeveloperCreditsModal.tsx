import React, { useState } from 'react';
import {
  Check,
  Copy,
  Disc3,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  X,
} from 'lucide-react';

interface DeveloperCreditsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const DEVELOPER = {
  fullName: 'Vitthal Ganesh Shivane',
  role: 'Full-Stack Developer · TARS Technologies',
  location: 'Nagpur, India',
  bio: 'MERN & Desktop Engineer crafting scalable web platforms, RESTful APIs, and native-feeling desktop software.',
  portfolio: 'https://vitthalganeshshivane.vercel.app',
  github: 'https://github.com/vitthalganeshshivane',
  linkedin: 'https://linkedin.com/in/vitthalganeshshivane',
  email: 'vitthalganeshshivane@gmail.com',
  stack: ['React', 'TypeScript', 'Tauri', 'Rust', 'Node.js', 'MongoDB'],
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
        className="mac-modal-sheet about-app-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="dev-close-float"
          onClick={onClose}
          aria-label="Close App Info"
        >
          <X size={14} />
        </button>

        {/* Centered Apple-style App Emblem */}
        <div className="about-app-header">
          <div className="about-app-squircle">
            <Disc3 size={30} strokeWidth={1.8} />
          </div>
          <h2 className="about-app-name">Lyravielle</h2>
          <span className="about-app-version">Version 0.1.0 · macOS Tahoe Edition</span>
        </div>

        <div className="about-divider" />

        {/* Developer Attribution */}
        <div className="about-dev-section">
          <div className="about-dev-kicker">DEVELOPED BY</div>
          <div className="about-dev-name">{DEVELOPER.fullName}</div>
          <div className="about-dev-role">{DEVELOPER.role}</div>
          <div className="about-dev-loc">
            <MapPin size={11} />
            <span>{DEVELOPER.location}</span>
          </div>
          <p className="about-dev-bio">{DEVELOPER.bio}</p>
        </div>

        <div className="about-stack-pills">
          {DEVELOPER.stack.map((tech) => (
            <span key={tech} className="about-stack-pill">
              {tech}
            </span>
          ))}
        </div>

        {/* Clean Action Rows */}
        <div className="about-links-box">
          <a
            href={DEVELOPER.github}
            target="_blank"
            rel="noreferrer"
            className="about-link-row"
          >
            <span className="about-link-title">GitHub</span>
            <span className="about-link-url">github.com/vitthalganeshshivane</span>
            <ExternalLink size={12} />
          </a>

          <a
            href={DEVELOPER.linkedin}
            target="_blank"
            rel="noreferrer"
            className="about-link-row"
          >
            <span className="about-link-title">LinkedIn</span>
            <span className="about-link-url">linkedin.com/in/vitthalganeshshivane</span>
            <ExternalLink size={12} />
          </a>

          <a
            href={DEVELOPER.portfolio}
            target="_blank"
            rel="noreferrer"
            className="about-link-row"
          >
            <span className="about-link-title">Portfolio</span>
            <span className="about-link-url">vitthalganeshshivane.vercel.app</span>
            <Globe size={12} />
          </a>

          <div className="about-link-row">
            <span className="about-link-title">Email</span>
            <a href={`mailto:${DEVELOPER.email}`} className="about-link-url about-mail">
              <Mail size={11} />
              <span>{DEVELOPER.email}</span>
            </a>
            <button
              type="button"
              className="dev-copy-btn"
              onClick={handleCopyEmail}
              title="Copy email"
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
