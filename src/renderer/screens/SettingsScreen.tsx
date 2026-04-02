import React, { useState, useCallback } from 'react';
import type { AppSettings } from '../../shared/types';
import { DEFAULT_SETTINGS } from '../../shared/types';
import './SettingsScreen.css';

const COLOUR_OPTIONS: { value: AppSettings['backgroundColour']; label: string }[] = [
  { value: 'cream', label: 'Cream' },
  { value: 'light-blue', label: 'Blue' },
  { value: 'light-green', label: 'Green' },
];

const MIN_FONT_SIZE = 24;
const MAX_FONT_SIZE = 48;
const FONT_SIZE_STEP = 2;

export interface SettingsScreenProps {
  /** Current settings. Falls back to defaults. */
  settings?: AppSettings;
  /** Called when any setting changes. */
  onSettingsChange?: (updated: AppSettings) => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings: initialSettings,
  onSettingsChange,
}) => {
  const [settings, setSettings] = useState<AppSettings>(
    initialSettings ?? { ...DEFAULT_SETTINGS },
  );

  const update = useCallback(
    (partial: Partial<AppSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...partial };
        /* Enforce font size minimum */
        if (next.fontSize < MIN_FONT_SIZE) next.fontSize = MIN_FONT_SIZE;
        if (next.fontSize > MAX_FONT_SIZE) next.fontSize = MAX_FONT_SIZE;
        /* Clamp volume */
        if (next.volume < 0) next.volume = 0;
        if (next.volume > 1) next.volume = 1;
        onSettingsChange?.(next);
        return next;
      });
    },
    [onSettingsChange],
  );

  const handleReset = () => {
    const defaults = { ...DEFAULT_SETTINGS };
    setSettings(defaults);
    onSettingsChange?.(defaults);
  };

  return (
    <section aria-label="Settings">
      <h1>Settings</h1>
      <p className="settings-subtitle">Customise your learning experience</p>

      <div className="settings-form">
        {/* Background colour */}
        <div className="settings-group" role="radiogroup" aria-labelledby="bg-colour-label">
          <span id="bg-colour-label" className="settings-group-label">
            Background colour
          </span>
          <div className="settings-colour-options">
            {COLOUR_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                className={`settings-colour-btn settings-colour-btn--${opt.value}${
                  settings.backgroundColour === opt.value ? ' settings-colour-btn--selected' : ''
                }`}
                role="radio"
                aria-checked={settings.backgroundColour === opt.value}
                aria-label={`${opt.label} background`}
                onClick={() => update({ backgroundColour: opt.value })}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Volume */}
        <div className="settings-group">
          <label htmlFor="volume-slider" className="settings-group-label">
            Volume
          </label>
          <div className="settings-slider-row">
            <span aria-hidden="true">🔈</span>
            <input
              id="volume-slider"
              type="range"
              className="settings-slider"
              min={0}
              max={1}
              step={0.05}
              value={settings.volume}
              onChange={(e) => update({ volume: parseFloat(e.target.value) })}
              aria-valuemin={0}
              aria-valuemax={1}
              aria-valuenow={settings.volume}
            />
            <span aria-hidden="true">🔊</span>
            <span className="settings-slider-value">
              {Math.round(settings.volume * 100)}%
            </span>
          </div>
        </div>

        {/* Context sentences toggle */}
        <div className="settings-group">
          <span className="settings-group-label">Context sentences</span>
          <div className="settings-toggle-row">
            <button
              className={`settings-toggle-btn${settings.showContextSentences ? ' settings-toggle-btn--on' : ''}`}
              role="switch"
              aria-checked={settings.showContextSentences}
              aria-label="Show context sentences"
              onClick={() => update({ showContextSentences: !settings.showContextSentences })}
            >
              <span className="settings-toggle-knob" />
            </button>
            <span className="settings-toggle-label">
              {settings.showContextSentences ? 'Shown' : 'Hidden'}
            </span>
          </div>
        </div>

        {/* Font size */}
        <div className="settings-group">
          <span className="settings-group-label">Font size</span>
          <div className="settings-fontsize-row">
            <button
              className="settings-fontsize-btn"
              onClick={() => update({ fontSize: settings.fontSize - FONT_SIZE_STEP })}
              disabled={settings.fontSize <= MIN_FONT_SIZE}
              aria-label="Decrease font size"
            >
              −
            </button>
            <span className="settings-fontsize-value" aria-live="polite">
              {settings.fontSize}pt
            </span>
            <button
              className="settings-fontsize-btn"
              onClick={() => update({ fontSize: settings.fontSize + FONT_SIZE_STEP })}
              disabled={settings.fontSize >= MAX_FONT_SIZE}
              aria-label="Increase font size"
            >
              +
            </button>
          </div>
          <p className="settings-fontsize-preview" style={{ fontSize: `${settings.fontSize}px` }}>
            Preview text
          </p>
        </div>

        {/* Reset */}
        <button className="settings-reset-btn" onClick={handleReset}>
          Reset to defaults
        </button>
      </div>
    </section>
  );
};
