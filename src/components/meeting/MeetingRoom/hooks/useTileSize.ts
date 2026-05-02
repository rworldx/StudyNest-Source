import { useLayoutEffect, useState, RefObject } from 'react';

/**
 * Computes the largest square tile size that fits `cols × rows` of tiles
 * inside a container, accounting for the gap between tiles.
 *
 * Returns 0 until the container has been measured.
 *
 * Re-measures via ResizeObserver — automatically responds to:
 *   - viewport resize
 *   - sidebar open/close (which shrinks the stage)
 *   - device rotation
 *   - browser zoom
 */
export function useTileSize(
  containerRef: RefObject<HTMLElement>,
  cols: number,
  rows: number,
  gap: number,
): number {
  const [size, setSize] = useState(0);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      if (width <= 0 || height <= 0) return;
      const tileW = (width  - gap * (cols - 1)) / cols;
      const tileH = (height - gap * (rows - 1)) / rows;
      const next  = Math.max(0, Math.floor(Math.min(tileW, tileH)));
      setSize(prev => (prev === next ? prev : next));
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [containerRef, cols, rows, gap]);

  return size;
}
