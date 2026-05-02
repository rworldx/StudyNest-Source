export interface ThemePalette {
  bgPrimary: string;
  bgSecondary: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  border: string;
  danger: string;
  success: string;
}

export type ThemePaletteKey = keyof ThemePalette;

export type ThemePaletteDefinedMap = Record<ThemePaletteKey, boolean>;

export interface ThemePaletteResult {
  palette: ThemePalette;
  defined: ThemePaletteDefinedMap;
}

// ── Token reading ───────────────────────────────────────────────────

/**
 * Read a CSS variable, trying a chain of names. Returns the first
 * non-empty value or the hardcoded fallback at the end.
 */
function readChain(
  cs: CSSStyleDeclaration,
  names: string[],
  hardcodedFallback: string,
): { value: string; resolved: boolean } {
  for (const name of names) {
    const raw = cs.getPropertyValue(name).trim();
    if (raw) return { value: raw, resolved: true };
  }
  return { value: hardcodedFallback, resolved: false };
}

// Chains are ordered by UI consumption priority: the first token that
// the actual CSS/components consume comes first.  "Dead" or legacy
// tokens (defined but unused) go last as fallbacks.
const TOKEN_MAP: Record<ThemePaletteKey, { chain: string[]; fallback: string }> = {
  bgPrimary:    { chain: ['--bg-primary', '--bg'],                           fallback: '#ffffff' },
  bgSecondary:  { chain: ['--bg-secondary', '--surface'],                    fallback: '#f8f8f8' },
  textPrimary:  { chain: ['--text-primary', '--text'],                       fallback: '#000000' },
  textSecondary:{ chain: ['--text-secondary'],                               fallback: '#666666' },
  accent:       { chain: ['--accent-primary', '--accent', '--accent-color'], fallback: '#8B5E3C' },
  border:       { chain: ['--border-primary', '--border'],                   fallback: '#e0e0e0' },
  danger:       { chain: ['--error', '--danger'],                            fallback: '#DC2626' },
  success:      { chain: ['--success'],                                      fallback: '#16A34A' },
};

/**
 * Reads actual computed CSS variable values for a theme.
 * Prefers the real theme root (document.documentElement) when the requested
 * theme is the currently active one — this guarantees identical values to
 * what the browser actually renders. Falls back to a temporary probe div
 * for previewing non-active themes.
 */
export function getThemePalette(themeKey: string): ThemePaletteResult {
  const targetClass = `theme-${themeKey}`;
  const themeRoot =
    document.documentElement.classList.contains(targetClass) ? document.documentElement
    : document.body.classList.contains(targetClass) ? document.body
    : null;

  let el: HTMLElement;
  if (themeRoot) {
    el = themeRoot;
  } else {
    el = document.createElement('div');
    el.className = targetClass;
    el.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;width:0;height:0';
    document.body.appendChild(el);
  }

  const cs = getComputedStyle(el);
  const palette = {} as ThemePalette;
  const defined = {} as ThemePaletteDefinedMap;

  for (const key of Object.keys(TOKEN_MAP) as ThemePaletteKey[]) {
    const { chain, fallback } = TOKEN_MAP[key];
    const result = readChain(cs, chain, fallback);
    palette[key] = result.value;
    defined[key] = result.resolved;
  }

  if (!themeRoot) {
    document.body.removeChild(el);
  }

  return { palette, defined };
}

// ── Color parsing (hex + rgb + rgba) ────────────────────────────────

function parseColor(raw: string): [number, number, number] {
  const s = raw.trim();

  // #fff or #ffffff
  if (s.startsWith('#')) {
    const h = s.slice(1);
    const full = h.length === 3
      ? h[0]+h[0]+h[1]+h[1]+h[2]+h[2]
      : h;
    return [
      parseInt(full.slice(0, 2), 16) / 255,
      parseInt(full.slice(2, 4), 16) / 255,
      parseInt(full.slice(4, 6), 16) / 255,
    ];
  }

  // rgb(255, 255, 255) or rgba(255, 255, 255, 0.7)
  const match = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
  if (match) {
    return [
      parseFloat(match[1]) / 255,
      parseFloat(match[2]) / 255,
      parseFloat(match[3]) / 255,
    ];
  }

  throw new Error(`Unsupported color format: ${s}`);
}

/**
 * Normalize any supported color string to uppercase HEX (#RRGGBB).
 * Returns null if the format is unrecognized.
 */
export function normalizeToHex(raw: string): string | null {
  try {
    const s = raw.trim();
    if (s.startsWith('#')) {
      const h = s.slice(1);
      const full = h.length === 3
        ? h[0]+h[0]+h[1]+h[1]+h[2]+h[2]
        : h;
      return `#${full.toUpperCase()}`;
    }
    const match = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
    if (match) {
      const toHex = (n: string) => Math.round(parseFloat(n)).toString(16).padStart(2, '0');
      return `#${toHex(match[1])}${toHex(match[2])}${toHex(match[3])}`.toUpperCase();
    }
    return null;
  } catch {
    return null;
  }
}

// ── Contrast ratio (WCAG 2.1) ──────────────────────────────────────

function linearize(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function luminance(color: string): number {
  const [r, g, b] = parseColor(color).map(linearize);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Returns WCAG 2.1 contrast ratio, or null if either color can't be parsed.
 */
export function contrastRatio(fg: string, bg: string): number | null {
  try {
    const l1 = luminance(fg);
    const l2 = luminance(bg);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  } catch {
    return null;
  }
}
