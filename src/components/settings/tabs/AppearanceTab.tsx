import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Icon, { IconName } from '../../ui/Icon';
import { getThemePalette, contrastRatio, normalizeToHex, type ThemePaletteKey, type ThemePaletteResult } from '../../../utils/themePalette';

const WCAG_AA_THRESHOLD = 4.5;

const SWATCH_KEYS: { key: ThemePaletteKey; labelKey: string; fallbackLabel: string }[] = [
  { key: 'bgPrimary',    labelKey: 'settings.background', fallbackLabel: 'Background' },
  { key: 'bgSecondary',  labelKey: 'settings.surface',    fallbackLabel: 'Surface' },
  { key: 'textPrimary',  labelKey: 'settings.text',       fallbackLabel: 'Text' },
  { key: 'accent',       labelKey: 'settings.accent',     fallbackLabel: 'Accent' },
  { key: 'border',       labelKey: 'settings.border',     fallbackLabel: 'Border' },
  { key: 'danger',       labelKey: 'settings.danger',     fallbackLabel: 'Danger' },
  { key: 'success',      labelKey: 'settings.success',    fallbackLabel: 'Success' },
  { key: 'textSecondary',labelKey: 'settings.secondary',  fallbackLabel: 'Secondary' },
];

function hexToRgb(hex: string): string | null {
  const h = hex.replace('#', '');
  if (h.length !== 6) return null;
  return `${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)}`;
}

function computeTooltipPos(rect: DOMRect) {
  const TOOLTIP_W = 164;
  const GAP = 8;
  const MARGIN = 12;
  const aboveY = rect.top - GAP;
  const belowY = rect.bottom + GAP;
  const placeAbove = aboveY > 80;
  let left = rect.left + rect.width / 2 - TOOLTIP_W / 2;
  left = Math.max(MARGIN, Math.min(left, window.innerWidth - TOOLTIP_W - MARGIN));
  return {
    top: placeAbove ? undefined : belowY,
    bottom: placeAbove ? window.innerHeight - aboveY : undefined,
    left,
    width: TOOLTIP_W,
  };
}

const SwatchCard: React.FC<{
  color: string;
  label: string;
  isDefined: boolean;
  t: (key: string) => string;
}> = ({ color, label, isDefined, t }) => {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pos, setPos] = useState<ReturnType<typeof computeTooltipPos> | null>(null);
  const swatchRef = useRef<HTMLDivElement>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>();
  const leaveTimer = useRef<ReturnType<typeof setTimeout>>();

  const hex = normalizeToHex(color);
  const displayValue = hex || color;
  const glowRgb = hex ? hexToRgb(hex) : null;

  const show = useCallback(() => {
    clearTimeout(leaveTimer.current);
    if (!swatchRef.current) return;
    setPos(computeTooltipPos(swatchRef.current.getBoundingClientRect()));
    setOpen(true);
  }, []);

  const scheduleHide = useCallback(() => {
    leaveTimer.current = setTimeout(() => setOpen(false), 120);
  }, []);

  const cancelHide = useCallback(() => {
    clearTimeout(leaveTimer.current);
  }, []);

  const handleCopy = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(displayValue);
      setCopied(true);
      clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 1200);
    } catch { /* clipboard not available */ }
  }, [displayValue]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const onClick = (e: MouseEvent) => {
      if (swatchRef.current && !swatchRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onEsc);
    document.addEventListener('pointerdown', onClick, true);
    return () => {
      document.removeEventListener('keydown', onEsc);
      document.removeEventListener('pointerdown', onClick, true);
    };
  }, [open]);

  useEffect(() => () => {
    clearTimeout(copyTimer.current);
    clearTimeout(leaveTimer.current);
  }, []);

  return (
    <>
      <div
        ref={swatchRef}
        className={`space-y-1.5${isDefined ? '' : ' opacity-40'}`}
        onMouseEnter={show}
        onMouseLeave={scheduleHide}
        onFocus={show}
        onBlur={scheduleHide}
        tabIndex={0}
        role="button"
        aria-label={`${label}: ${displayValue}`}
      >
        <div
          className="w-full h-10 rounded-xl cursor-pointer motion-safe:transition-all motion-safe:duration-200 motion-safe:ease-out hover:motion-safe:-translate-y-0.5 hover:motion-safe:scale-[1.04] active:motion-safe:translate-y-0 active:motion-safe:scale-100"
          style={{
            backgroundColor: color,
            border: '1.5px solid rgba(255,255,255,0.18)',
            boxShadow: open && glowRgb
              ? `0 8px 24px rgba(${glowRgb}, 0.3), inset 0 1px 0 rgba(255,255,255,0.25)`
              : 'inset 0 1px 0 rgba(255,255,255,0.2), 0 1px 3px rgba(0,0,0,0.08)',
          }}
        />
        <p className="text-xs text-brown-500 dark:text-brown-400 text-center truncate">{label}</p>
      </div>

      {open && pos && createPortal(
        <div
          className="fixed z-[9999]"
          style={{ top: pos.top, bottom: pos.bottom, left: pos.left, width: pos.width }}
          onMouseEnter={cancelHide}
          onMouseLeave={scheduleHide}
        >
          <div
            className="rounded-2xl px-3.5 py-3 text-xs overflow-hidden motion-safe:animate-[tooltipIn_150ms_ease-out]"
            style={{
              background: 'rgba(255,255,255,0.55)',
              WebkitBackdropFilter: 'blur(40px) saturate(180%)',
              backdropFilter: 'blur(40px) saturate(180%)',
              border: '1px solid rgba(255,255,255,0.3)',
              boxShadow: '0 8px 32px rgba(0,0,0,0.12), 0 1px 2px rgba(0,0,0,0.06)',
              color: '#1a1207',
            }}
          >
            <div className="flex items-center gap-2">
              <span
                className="w-4 h-4 rounded-full flex-shrink-0"
                style={{
                  backgroundColor: color,
                  border: '1.5px solid rgba(0,0,0,0.08)',
                  boxShadow: `0 0 6px rgba(${glowRgb || '0,0,0'}, 0.3)`,
                }}
              />
              <span className="font-semibold truncate">{label}</span>
            </div>
            <p className="font-mono mt-1.5 opacity-70 tracking-wide">{displayValue}</p>
            {!isDefined && (
              <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-medium bg-amber-100 text-amber-700">
                {t('settings.fallback') || 'Fallback'}
              </span>
            )}
            <button
              onClick={handleCopy}
              className="mt-2 w-full rounded-lg px-2 py-1.5 text-[11px] font-semibold tracking-wide transition-all duration-150 active:scale-95"
              style={{
                background: copied
                  ? 'linear-gradient(135deg, #16A34A, #22C55E)'
                  : `linear-gradient(135deg, ${color}, ${hex || color})`,
                color: '#fff',
                textShadow: '0 1px 2px rgba(0,0,0,0.15)',
                boxShadow: copied
                  ? '0 2px 8px rgba(22,163,74,0.3)'
                  : `0 2px 8px rgba(${glowRgb || '0,0,0'}, 0.25)`,
              }}
            >
              {copied ? (t('settings.copied') || 'Copied!') : (t('settings.copyColor') || 'Copy')}
            </button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
};

const PalettePreview: React.FC<{
  currentTheme: string;
  t: (key: string) => string;
}> = ({ currentTheme, t }) => {
  const [result, setResult] = useState<ThemePaletteResult | null>(null);

  useLayoutEffect(() => {
    setResult(getThemePalette(currentTheme));
  }, [currentTheme]);

  if (!result) return null;

  const { palette, defined } = result;
  const ratio = contrastRatio(palette.textPrimary, palette.bgSecondary);

  return (
    <div className="glass-element p-5">
      <h5 className="text-sm font-semibold text-brown-500 dark:text-brown-400 uppercase tracking-wider mb-3 flex items-center gap-2">
        <span>🖌️</span>{t('settings.colorPalette') || 'Color Palette'}
      </h5>
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
        {SWATCH_KEYS.map(({ key, labelKey, fallbackLabel }) => (
          <SwatchCard
            key={key}
            color={palette[key]}
            label={t(labelKey) || fallbackLabel}
            isDefined={defined[key]}
            t={t}
          />
        ))}
      </div>
      {ratio !== null && ratio < WCAG_AA_THRESHOLD && (
        <p className="mt-3 text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
          <span>⚠</span>
          {t('settings.lowContrast') || 'Low contrast'} ({ratio.toFixed(1)}:1)
        </p>
      )}
    </div>
  );
};

import type { Theme } from '../../../contexts/ThemeContext';

interface AppearanceTabProps {
  currentTheme: string;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  t: (key: string) => string;
}

const AppearanceTab: React.FC<AppearanceTabProps> = ({ currentTheme, theme, setTheme, t }) => {
  const themeOptions: { value: Theme; label: string; icon: IconName; description: string }[] = [
    { value: 'app-light', label: t('settings.theme.appLight'), icon: 'sun', description: t('settings.theme.appLightDesc') },
    { value: 'app-dark', label: t('settings.theme.appDark'), icon: 'moon', description: t('settings.theme.appDarkDesc') },
    { value: 'standard-light', label: t('settings.theme.standardLight'), icon: 'sun', description: t('settings.theme.standardLightDesc') },
    { value: 'standard-dark', label: t('settings.theme.standardDark'), icon: 'moon', description: t('settings.theme.standardDarkDesc') },
    { value: 'rose-light', label: t('settings.theme.roseLight'), icon: 'heart', description: t('settings.theme.roseLightDesc') },
    { value: 'auto', label: t('settings.theme.auto'), icon: 'desktop', description: t('settings.theme.autoDesc') }
  ];

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="glass-element p-5">
        <h5 className="text-sm font-semibold text-brown-500 dark:text-brown-400 uppercase tracking-wider mb-4 flex items-center gap-2">
          <span>🎨</span>{t('settings.themeTitle') || 'Theme Selection'}
        </h5>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {themeOptions.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setTheme(opt.value)}
              className={`p-4 rounded-2xl border-2 transition-all text-left flex flex-col gap-2 group ${theme === opt.value
                ? 'border-brown-500 bg-white dark:bg-brown-800/50 shadow-md'
                : 'border-brown-100 dark:border-brown-800/50 hover:border-brown-300 dark:hover:border-brown-700 hover:bg-white/50 dark:hover:bg-brown-800/30'
                }`}
            >
              <div className="flex items-center justify-between">
                <div className={`p-2 rounded-xl transition-colors ${theme === opt.value ? 'bg-gradient-brown text-white shadow-sm' : 'bg-brown-100 dark:bg-brown-800 text-brown-500 dark:text-brown-400'}`}>
                  <Icon name={opt.icon} className="h-5 w-5" />
                </div>
                {theme === opt.value && (
                  <div className="h-2 w-2 rounded-full bg-brown-500" />
                )}
              </div>
              <div>
                <p className="font-semibold text-brown-900 dark:text-brown-100">{opt.label}</p>
                <p className="text-xs text-brown-500 dark:text-brown-400 line-clamp-2">{opt.description}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      <PalettePreview currentTheme={currentTheme} t={t} />
    </div>
  );
};

export default AppearanceTab;
