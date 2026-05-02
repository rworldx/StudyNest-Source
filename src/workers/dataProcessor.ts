// Lightweight worker-friendly utilities only
// Lightweight worker-friendly utilities only
const ctx: Worker = self as unknown as Worker;

ctx.onmessage = (e: MessageEvent) => {
  const { type, data } = (e.data || {}) as { type: string, data: unknown };
  if (type === 'warmup') {
    // Touch a small computation to JIT
    let s = 0;
    for (let i = 0; i < 1000; i++) s += i;
    ctx.postMessage({ type: 'warmed', payload: s });
    return;
  }
  if (type === 'process') {
    // Example heavy-ish operation: sorting and mapping large arrays
    try {
      const arr = Array.isArray(data) ? (data as { id?: number }[]).slice() : [];
      arr.sort((a, b) => (a?.id || 0) - (b?.id || 0));
      const out = arr.map((x) => ({ ...x, processedAt: Date.now() }));
      ctx.postMessage({ type: 'done', payload: out });
    } catch (err) {
      ctx.postMessage({ type: 'error', payload: String(err) });
    }
  }
};


