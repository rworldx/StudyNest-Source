export const from24To12 = (time: string): { h: string; m: string; ap: 'AM' | 'PM' } => {
  if (!time || !/^\d{2}:\d{2}$/.test(time)) return { h: '12', m: '00', ap: 'AM' } as const;
  const [hhStr, mmStr] = String(time ?? '').split(':');
  let hh = parseInt(hhStr, 10);
  if (isNaN(hh)) hh = 0;
  const ap: 'AM' | 'PM' = hh >= 12 ? 'PM' : 'AM';
  hh = hh % 12;
  if (hh === 0) hh = 12;
  return { h: String(hh).padStart(2, '0'), m: mmStr, ap } as const;
};

export const to24From12 = (h12: string, m: string, ap: 'AM' | 'PM'): string => {
  const hNum = parseInt(h12 || '12', 10);
  const h = isNaN(hNum) ? 12 : Math.max(1, Math.min(12, hNum));
  const mmNum = parseInt(m || '00', 10);
  const mm = isNaN(mmNum) ? 0 : Math.max(0, Math.min(59, mmNum));
  let hh = h % 12;
  if (ap === 'PM') hh += 12;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};
