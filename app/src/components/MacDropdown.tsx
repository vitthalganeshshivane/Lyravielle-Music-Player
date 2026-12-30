import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface DropdownOption<T extends string> {
  value: T;
  label: string;
  description?: string;
  icon?: React.ReactNode;
}

interface MacDropdownProps<T extends string> {
  value: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  label?: string;
  icon?: React.ReactNode;
  align?: 'left' | 'right';
  compact?: boolean;
}

export function MacDropdown<T extends string>({
  value,
  options,
  onChange,
  label,
  icon,
  align = 'right',
  compact = false,
}: MacDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value) || options[0];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEsc);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div className="mac-dropdown" ref={containerRef}>
      <button
        type="button"
        className={`mac-dropdown-trigger ${open ? 'is-open' : ''} ${compact ? 'is-compact' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={label ? `${label}: ${selected?.label}` : selected?.label}
      >
        {icon && <span className="mac-dropdown-icon">{icon}</span>}
        {!compact && (
          <span className="mac-dropdown-text">
            {label ? <span className="mac-dropdown-prefix">{label}: </span> : null}
            <span>{selected?.label}</span>
          </span>
        )}
        <ChevronDown
          size={11}
          strokeWidth={2.2}
          className={`mac-dropdown-chevron ${open ? 'is-rotated' : ''}`}
        />
      </button>

      {open && (
        <div
          className={`mac-dropdown-menu align-${align}`}
          role="listbox"
          data-tauri-drag-region="false"
          onMouseDown={(e) => e.stopPropagation()}
        >
          {label && <div className="mac-dropdown-header">{label}</div>}
          <div className="mac-dropdown-list">
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  data-tauri-drag-region="false"
                  className={`mac-dropdown-item ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                >
                  <span className="mac-dropdown-check">
                    {isSelected ? <Check size={12} strokeWidth={2.6} /> : null}
                  </span>
                  <span className="mac-dropdown-item-label">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
