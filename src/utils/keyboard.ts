import type React from "react";

/**
 * 🔒 Unified Keyboard Guard Utility (WhatsApp-Grade)
 */
export interface KeyboardGuardOptions {
  blockOnSelection?: boolean; // default true
  blockOnEmpty?: boolean;     // default true
}

/**
 * Checks if the Enter key press should be blocked based on IME state, selection, or empty content.
 * Returns true if the send action should be BLOCKED.
 */
export const shouldBlockEnterSend = (
  e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>,
  value: string,
  options: KeyboardGuardOptions = {}
): boolean => {
  const { blockOnSelection = true, blockOnEmpty = true } = options;

  // Only care about Enter
  const key = e.key;
  const code = (e as unknown as KeyboardEvent).code;
  const isEnter = key === "Enter" || code === "Enter" || code === "NumpadEnter";
  if (!isEnter) return false;

  // Allow Shift+Enter (newline)
  if (e.shiftKey) return false;

  // IME composition guard (React + native + legacy 229)
  const anyE = e as unknown as { isComposing?: boolean; nativeEvent?: { isComposing?: boolean }; keyCode?: number; which?: number };
  const isComposing =
    Boolean(anyE.isComposing) ||
    Boolean(anyE.nativeEvent?.isComposing) ||
    anyE.keyCode === 229 ||
    anyE.which === 229;

  if (isComposing) return true;

  // Selection guard (optional)
  if (blockOnSelection) {
    const el = e.currentTarget as HTMLTextAreaElement | HTMLInputElement;
    const start = typeof el.selectionStart === "number" ? el.selectionStart : 0;
    const end = typeof el.selectionEnd === "number" ? el.selectionEnd : 0;
    if (end > start) return true;
  }

  // Empty guard (optional)
  if (blockOnEmpty && !String(value ?? "").trim()) return true;

  return false; // OK to send
};

/**
 * High-level helper to handle "Enter to Send" consistently across the app.
 * Only calls e.preventDefault() and send() if the guard allows it.
 */
export const onEnterToSend = (
  e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>,
  value: string,
  send: () => void,
  options: KeyboardGuardOptions = {}
) => {
  const key = e.key;
  const code = (e as unknown as KeyboardEvent).code;

  const isEnter = key === "Enter" || code === "Enter" || code === "NumpadEnter";
  if (!isEnter) return;          // ✅ Don't touch other keys
  if (e.shiftKey) return;        // ✅ Shift+Enter = new line

  if (shouldBlockEnterSend(e, value, options)) return;

  e.preventDefault();            // ✅ Only for real Enter
  send();
};
