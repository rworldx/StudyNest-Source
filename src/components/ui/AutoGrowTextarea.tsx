import React, { useLayoutEffect, useRef } from "react";

type Props = Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange" | "value"> & {
  value: string;
  onValueChange: (value: string) => void;
  maxRows?: number;
  maxLines?: number;
};

export const AutoGrowTextarea = React.forwardRef<HTMLTextAreaElement, Props>(
  ({ value, onValueChange, maxRows = 5, maxLines = 20, ...props }, forwardedRef) => {
    const internalRef = useRef<HTMLTextAreaElement | null>(null);

    // Sync forwarded ref with internal ref
    const ref = (node: HTMLTextAreaElement | null) => {
      internalRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef) {
        forwardedRef.current = node;
      }
    };

    useLayoutEffect(() => {
      const el = internalRef.current;
      if (!el) return;

      const style = window.getComputedStyle(el);
      const lineHeight = parseFloat(style.lineHeight || "20");
      // Add a tiny buffer or borders if necessary, but usually lineHeight * maxRows is enough
      const maxHeight = lineHeight * maxRows + parseFloat(style.paddingTop || "0") + parseFloat(style.paddingBottom || "0");

      el.style.height = "auto";
      const next = Math.min(el.scrollHeight, maxHeight);
      el.style.height = `${next}px`;
      el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
    }, [value, maxRows]);

    const raf2 = (fn: () => void) => requestAnimationFrame(() => requestAnimationFrame(fn));

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const el = e.target;
      const start = el.selectionStart ?? 0;
      const end = el.selectionEnd ?? start;

      // Standardize \r\n to \n
      const normalized = (el.value || '').replace(/\r\n/g, '\n');
      const lines = normalized.split('\n');
      
      if (lines.length > maxLines) {
        // Enforce max lines using split logic
        const truncatedValue = lines.slice(0, maxLines).join('\n');
        onValueChange(truncatedValue);
        
        // Restore caret position (clamped) using selection range for stability
        raf2(() => {
          const internalEl = internalRef.current;
          if (internalEl) {
            const newStart = Math.min(start, truncatedValue.length);
            const newEnd = Math.min(end, truncatedValue.length);
            internalEl.setSelectionRange(newStart, newEnd);
          }
        });
        return;
      }

      onValueChange(normalized);
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      e.preventDefault();
      const clip = e.clipboardData.getData('text');
      if (!clip) return;

      const el = internalRef.current;
      if (!el) return;

      const start = el.selectionStart ?? 0;
      const end = el.selectionEnd ?? start;
      const currentVal = el.value || '';

      // Standardize incoming text
      const normalizedPaste = clip.replace(/\r\n/g, '\n');
      
      // Merge into current value at selection range
      const before = currentVal.slice(0, start);
      const after = currentVal.slice(end);
      const combined = (before + normalizedPaste + after).replace(/\r\n/g, '\n');
      
      const lines = combined.split('\n');
      const finalValue = lines.length > maxLines ? lines.slice(0, maxLines).join('\n') : combined;

      onValueChange(finalValue);

      // Delta-based caret restoration logic: how much actually got inserted after truncation
      const oldLen = currentVal.length;
      const newLen = finalValue.length;
      const removed = end - start;
      const inserted = Math.max(0, newLen - (oldLen - removed));
      const newPos = Math.min(start + inserted, finalValue.length);

      raf2(() => {
        const internalEl = internalRef.current;
        if (internalEl) {
          internalEl.setSelectionRange(newPos, newPos);
        }
      });
    };

    return (
      <textarea
        ref={ref}
        rows={1}
        {...props}
        value={value}
        onChange={handleChange}
        onPaste={handlePaste}
      />
    );
  }
);

AutoGrowTextarea.displayName = "AutoGrowTextarea";
