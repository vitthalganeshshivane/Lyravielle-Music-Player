import React, { useState } from 'react';
import { Code2, ExternalLink, Mail, Pencil, Sparkles, X } from 'lucide-react';
import type { DeveloperProfile } from '../types';

interface DeveloperCreditsModalProps {
  isOpen: boolean;
  profile: DeveloperProfile;
  onSave: (next: DeveloperProfile) => void;
  onClose: () => void;
}

export const DeveloperCreditsModal: React.FC<DeveloperCreditsModalProps> = ({
  isOpen,
  profile,
  onSave,
  onClose,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<DeveloperProfile>(profile);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    setIsEditing(false);
  };

  return (
    <div className="mac-modal-backdrop" onClick={onClose}>
      <div
        className="mac-modal-sheet credits-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mac-modal-header">
          <div className="mac-modal-title-group">
            <div className="mac-modal-badge">
              <Sparkles size={15} />
            </div>
            <div>
              <h3>Lyravielle · Developer Credits</h3>
              <p>Built with React, TypeScript &amp; Tauri</p>
            </div>
          </div>
          <div className="credits-header-actions">
            <button
              type="button"
              className="mac-icon-btn"
              onClick={() => {
                setDraft(profile);
                setIsEditing((v) => !v);
              }}
              title="Edit Developer Info"
            >
              <Pencil size={13} />
            </button>
            <button
              type="button"
              className="mac-icon-btn"
              onClick={onClose}
              aria-label="Close credits"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {isEditing ? (
          <form onSubmit={handleSave} className="mac-modal-form">
            <div className="credits-edit-grid">
              <label className="credits-field">
                <span>Full Name</span>
                <input
                  type="text"
                  value={draft.fullName}
                  onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
                  placeholder="Your Full Name"
                  required
                />
              </label>
              <label className="credits-field">
                <span>Role / Title</span>
                <input
                  type="text"
                  value={draft.role}
                  onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                  placeholder="Creator & Lead Developer"
                />
              </label>
              <label className="credits-field">
                <span>GitHub URL</span>
                <input
                  type="url"
                  value={draft.github}
                  onChange={(e) => setDraft({ ...draft, github: e.target.value })}
                  placeholder="https://github.com/username"
                />
              </label>
              <label className="credits-field">
                <span>LinkedIn URL</span>
                <input
                  type="url"
                  value={draft.linkedin}
                  onChange={(e) => setDraft({ ...draft, linkedin: e.target.value })}
                  placeholder="https://linkedin.com/in/username"
                />
              </label>
              <label className="credits-field">
                <span>Email</span>
                <input
                  type="email"
                  value={draft.email}
                  onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                  placeholder="you@example.com"
                />
              </label>
            </div>
            <div className="mac-modal-actions">
              <button
                type="button"
                className="mac-btn-secondary"
                onClick={() => setIsEditing(false)}
              >
                Cancel
              </button>
              <button type="submit" className="mac-btn-primary">
                Save Credits
              </button>
            </div>
          </form>
        ) : (
          <div className="credits-card-body">
            <div className="credits-identity">
              <div className="credits-avatar">
                <Code2 size={22} />
              </div>
              <div>
                <div className="credits-name">{profile.fullName}</div>
                <div className="credits-role">{profile.role}</div>
              </div>
            </div>

            <div className="credits-links-list">
              <a
                href={profile.github || '#'}
                target="_blank"
                rel="noreferrer"
                className="credits-link-row"
              >
                <span className="credits-link-label">GitHub</span>
                <span className="credits-link-val">
                  {profile.github || 'Click pencil icon to add GitHub'}
                </span>
                <ExternalLink size={13} />
              </a>

              <a
                href={profile.linkedin || '#'}
                target="_blank"
                rel="noreferrer"
                className="credits-link-row"
              >
                <span className="credits-link-label">LinkedIn</span>
                <span className="credits-link-val">
                  {profile.linkedin || 'Click pencil icon to add LinkedIn'}
                </span>
                <ExternalLink size={13} />
              </a>

              <a
                href={profile.email ? `mailto:${profile.email}` : '#'}
                className="credits-link-row"
              >
                <span className="credits-link-label">Email</span>
                <span className="credits-link-val">
                  {profile.email || 'Click pencil icon to add Email'}
                </span>
                <Mail size={13} />
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
