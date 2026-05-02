/**
 * Safely translates a key, ensuring that the raw key is never shown if translation fails.
 * Some i18n configurations return the key itself if no translation is found.
 */
export function tSafe(t: (key: string) => string, key: string, fallback: string): string {
  const translated = t(key);
  // If translation returns the key itself or is empty, use fallback
  if (!translated || translated === key) {
    return fallback;
  }
  return translated;
}
