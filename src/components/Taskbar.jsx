/**
 * Windows 7 Aero Bottom Taskbar & Start Menu popover.
 *
 * Features:
 * - Glowing Start Orb launching a two-column quick Start Menu
 * - Pinned screen tabs with cursor-tracked hover light & active underline
 * - Right System Tray with live local clock, search button, and theme switcher
 * - Inline Samsung pop accent swatch picker inside the Start Menu
 */

import React, { useEffect, useState } from 'react';
import { ACCENT_PRESETS, APP_META, PAGES } from '../config/theme.js';
import Icon from '../Icons.jsx';

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export default function Taskbar({
  page,
  isLight,
  accentId,
  onNavigate,
  onAdd,
  onSearch,
  onExport,
  onToggleTheme,
  onAccentChange,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const now = useClock();

  const timeText = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  const dateText = now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });

  const handleTrackGlow = e => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--hx', `${((e.clientX - rect.left) / rect.width) * 100}%`);
    e.currentTarget.style.setProperty('--hy', `${((e.clientY - rect.top) / rect.height) * 100}%`);
  };

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = e => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <>
      {menuOpen && (
        <>
          <div className="start-menu-backdrop" onClick={() => setMenuOpen(false)} aria-hidden="true" />
          <div className="start-menu" role="dialog" aria-label="Start menu">
            <div className="start-menu-main">
              {PAGES.map(item => (
                <button
                  type="button"
                  key={item.id}
                  className={`start-menu-item ${page === item.id ? 'active' : ''}`}
                  onClick={() => {
                    onNavigate(item.id);
                    setMenuOpen(false);
                  }}
                >
                  <span className="start-item-icon">
                    <Icon name={item.icon} size={17} />
                  </span>
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.desc}</small>
                  </span>
                </button>
              ))}
              <div className="start-menu-search">
                <button
                  type="button"
                  className="start-side-link"
                  onClick={() => {
                    setMenuOpen(false);
                    onSearch();
                  }}
                >
                  <Icon name="search" size={16} />
                  Search transactions (⌘K)
                </button>
              </div>
            </div>

            <div className="start-menu-side">
              <div className="start-side-header">
                <span className="brand-mark">
                  <svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
                    <path
                      d="m5 9 4 12 5-14 5 14 4-12"
                      stroke="currentColor"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <div>
                  <strong>{APP_META.name}</strong>
                  <small>Saved on device</small>
                </div>
              </div>

              <button
                type="button"
                className="start-side-link"
                onClick={() => {
                  setMenuOpen(false);
                  onAdd();
                }}
              >
                <Icon name="plus" size={16} />
                New transaction
              </button>
              <button
                type="button"
                className="start-side-link"
                onClick={() => {
                  setMenuOpen(false);
                  onExport();
                }}
              >
                <Icon name="download" size={16} />
                Export JSON backup
              </button>
              <button
                type="button"
                className="start-side-link"
                onClick={() => {
                  onToggleTheme();
                }}
              >
                <Icon name={isLight ? 'moon' : 'sun'} size={16} />
                {isLight ? 'Switch to Aero Dark' : 'Switch to Aero Light'}
              </button>

              <span className="start-accent-label">Pop Accent</span>
              <div className="accent-swatches" role="group" aria-label="Pop accent color">
                {ACCENT_PRESETS.map(preset => (
                  <button
                    type="button"
                    key={preset.id}
                    className={`accent-swatch ${accentId === preset.id ? 'selected' : ''}`}
                    style={{ background: preset.gradient }}
                    title={preset.name}
                    aria-label={preset.name}
                    aria-pressed={accentId === preset.id}
                    onClick={() => onAccentChange(preset.id)}
                  />
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      <footer className="aero-taskbar">
        <div className="taskbar-left">
          <button
            type="button"
            className={`start-orb ${menuOpen ? 'open' : ''}`}
            aria-label="Open Start menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(open => !open)}
          >
            <svg viewBox="0 0 28 28" width="20" height="20" fill="none" aria-hidden="true">
              <path
                d="m5 9 4 12 5-14 5 14 4-12"
                stroke="currentColor"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          <nav className="taskbar-apps" aria-label="Primary navigation">
            {PAGES.map(item => (
              <button
                type="button"
                key={item.id}
                className={`task-item ${page === item.id ? 'active' : ''}`}
                aria-current={page === item.id ? 'page' : undefined}
                onPointerMove={handleTrackGlow}
                onClick={() => {
                  onNavigate(item.id);
                  setMenuOpen(false);
                }}
              >
                <Icon name={item.icon} size={18} />
                <span className="task-label">{item.label}</span>
                <span className="task-short">{item.short}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="system-tray">
          <button
            type="button"
            className="tray-btn"
            onClick={onSearch}
            aria-label="Search transactions"
            title="Search (⌘K)"
          >
            <Icon name="search" size={16} />
          </button>
          <button
            type="button"
            className="tray-btn"
            onClick={onToggleTheme}
            aria-label="Switch color theme"
            title={isLight ? 'Switch to Aero Dark' : 'Switch to Aero Light'}
          >
            <Icon name={isLight ? 'moon' : 'sun'} size={16} />
          </button>
          <div className="tray-clock" aria-label={`Local time ${timeText}`}>
            <span>{timeText}</span>
            <small>{dateText}</small>
          </div>
        </div>
      </footer>
    </>
  );
}
