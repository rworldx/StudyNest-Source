import React, { useCallback, useRef } from 'react';
import { VariableSizeList as List } from 'react-window';

type NoteType = import('../../types').Note;

export const VirtualizedNotesList: React.FC<{
  notes: NoteType[];
  renderRow: (note: NoteType, index: number) => React.ReactNode;
  estimatedItemSize?: number;
}> = ({ notes, renderRow, estimatedItemSize = 180 }) => {
  const listRef = useRef<List>(null);
  // Estimate variable item heights by content length
  const getItemSize = useCallback((index: number) => {
    const n = notes[index];
    const base = 140;
    const contentLen = String(n?.content || '').length;
    const media = n?.mediaUrl ? 160 : 0;
    const extra = Math.min(400, Math.ceil(contentLen / 220) * 22);
    return base + media + extra;
  }, [notes]);

  const Row = useCallback(({ index, style }: { index: number; style: React.CSSProperties }) => (
    <div style={style}>
      {renderRow(notes[index], index)}
    </div>
  ), [notes, renderRow]);

  const itemKey = useCallback((index: number) => String(notes[index]?.id || index), [notes]);

  const itemCount = notes.length;
  const height = Math.min(window.innerHeight - 200, 800);

  return (
    <List
      ref={listRef}
      height={height}
      itemCount={itemCount}
      itemSize={getItemSize}
      overscanCount={5}
      estimatedItemSize={estimatedItemSize}
      width={'100%'}
      itemKey={itemKey}
    >
      {Row}
    </List>
  );
};

export default VirtualizedNotesList;


