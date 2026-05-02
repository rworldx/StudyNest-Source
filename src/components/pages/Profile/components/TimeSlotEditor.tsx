import React from 'react';
import Icon from '../../../ui/Icon';
import { TimeSlot } from '../../../../types';
import { EditForm } from '../types';

interface TimeSlotEditorProps {
  editForm: EditForm;
  handleAddTimeSlot: () => void;
  handleRemoveTimeSlot: (index: number) => void;
  handleTimeSlotChange: (index: number, field: keyof TimeSlot, value: string) => void;
  t: (key: string) => string;
}

const toMinutes = (t: string): number => {
  if (!t || t.indexOf(':') === -1) return -1;
  const [h, m] = String(t ?? '').split(':').map((n) => Number(n));
  return (isNaN(h) || isNaN(m)) ? -1 : (h * 60 + m);
};

const to24From12 = (h12: string, m: string, ap: 'AM' | 'PM'): string => {
  const hNum = parseInt(h12 || '12', 10);
  const h = isNaN(hNum) ? 12 : Math.max(1, Math.min(12, hNum));
  const mmNum = parseInt(m || '00', 10);
  const mm = isNaN(mmNum) ? 0 : Math.max(0, Math.min(59, mmNum));
  let hh = h % 12;
  if (ap === 'PM') hh += 12;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

const from24To12 = (time: string): { h: string; m: string; ap: 'AM' | 'PM' } => {
  if (!time || !/^\d{2}:\d{2}$/.test(time)) return { h: '12', m: '00', ap: 'AM' } as const;
  const [hhStr, mmStr] = String(time ?? '').split(':');
  let hh = parseInt(hhStr, 10);
  if (isNaN(hh)) hh = 0;
  const ap: 'AM' | 'PM' = hh >= 12 ? 'PM' : 'AM';
  hh = hh % 12;
  if (hh === 0) hh = 12;
  return { h: String(hh).padStart(2, '0'), m: mmStr, ap } as const;
};

const hourOptions12 = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const minuteOptions = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
const dayOrder = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

const TimeSlotEditor: React.FC<TimeSlotEditorProps> = ({ editForm, handleAddTimeSlot, handleRemoveTimeSlot, handleTimeSlotChange, t }) => {
  // Detect overlaps per day
  const conflictIdx = new Set<number>();
  const groups = new Map<string, Array<{ s: number; e: number; idx: number }>>();

  (editForm.availableTimes || []).forEach((slot: TimeSlot, idx: number) => {
    const s = toMinutes(slot?.startTime || '');
    const e = toMinutes(slot?.endTime || '');
    const day = slot?.day || 'Saturday';
    if (!groups.has(day)) groups.set(day, []);
    groups.get(day)!.push({ s, e, idx });
  });
  dayOrder.forEach((d) => {
    const arr = (groups.get(d) || []).filter(x => x.s >= 0 && x.e > x.s);
    arr.sort((a, b) => a.s - b.s);
    for (let i = 1; i < arr.length; i++) {
      if (arr[i].s < arr[i - 1].e) {
        conflictIdx.add(arr[i - 1].idx);
        conflictIdx.add(arr[i].idx);
      }
    }
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <label className="block text-sm font-medium text-brown-700 dark:text-brown-300">
          {t('common.availableTimes')}
        </label>
        <button
          type="button"
          onClick={handleAddTimeSlot}
          className="group relative overflow-hidden glass-button px-3 py-2 text-sm font-medium inline-flex items-center gap-2 hover:shadow-md active:scale-[0.98] transition-all"
        >
          <span className="hover-bg" />
          <Icon name="plus" className="h-4 w-4" />
          <span>{t('profile.addTimeSlot')}</span>
        </button>
      </div>
      <div className="space-y-4 max-w-3xl">
        {(editForm.availableTimes || []).map((slot: TimeSlot, index: number) => {
          const { h: sh12, m: sm12, ap: sap } = from24To12(slot.startTime || '09:00');
          const { h: eh12, m: em12, ap: eap } = from24To12(slot.endTime || '17:00');
          const startM = toMinutes(slot.startTime || '');
          const endM = toMinutes(slot.endTime || '');
          const hasRangeError = startM < 0 || endM < 0 || endM <= startM;
          const hasConflict = conflictIdx.has(index);
          const isError = hasRangeError || hasConflict;
          return (
            <div
              key={index}
              className={`group grid grid-cols-1 md:grid-cols-5 gap-5 md:gap-6 p-4 rounded-lg backdrop-blur-sm hover:shadow transition-all animate-[slideInFromRight_0.3s_cubic-bezier(0.4,0,0.2,1)] ${isError ? 'ring-1 ring-red-300/70 dark:ring-red-500/60 bg-red-50/50 dark:bg-red-900/20' : 'ring-1 ring-brown-200/60 dark:ring-brown-700/60 bg-white/40 dark:bg-brown-700/30'}`}
            >
              <div className="rounded-md ring-1 ring-brown-200/60 dark:ring-brown-700/60 bg-white/60 dark:bg-brown-700/40 p-3">
                <label className="block text-[11px] uppercase tracking-wide text-brown-500 dark:text-brown-300 mb-2">{t('profile.day') || 'Day'}</label>
                <div className="relative overflow-visible">
                  <span className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-brown-400 left-3`}>
                    <Icon name="calendar" className="h-4 w-4" />
                  </span>
                  <select
                    value={slot.day}
                    onChange={(e) => handleTimeSlotChange(index, 'day', e.target.value)}
                    className={`glass-select pl-10 text-base h-12 leading-normal rounded-md focus:ring-2 focus:ring-brown-500 w-full sm:w-[180px] max-w-full text-brown-900 dark:text-brown-100`}
                  >
                    <option value="Saturday">Saturday</option>
                    <option value="Sunday">Sunday</option>
                    <option value="Monday">Monday</option>
                    <option value="Tuesday">Tuesday</option>
                    <option value="Wednesday">Wednesday</option>
                    <option value="Thursday">Thursday</option>
                    <option value="Friday">Friday</option>
                  </select>
                </div>
              </div>
              <div className="rounded-md ring-1 ring-brown-200/60 dark:ring-brown-700/60 bg-white/60 dark:bg-brown-700/40 p-3">
                <label className="block text-[11px] uppercase tracking-wide text-brown-500 dark:text-brown-300 mb-2">{t('profile.start') || 'Start'}</label>
                <div className="flex flex-wrap gap-2 items-end">
                  <select
                    value={sh12}
                    onChange={(e) => handleTimeSlotChange(index, 'startTime', to24From12(e.target.value, sm12, sap))}
                    className="glass-select text-lg h-12 px-3 py-3 min-w-[110px] leading-tight rounded-lg focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100"
                  >
                    {hourOptions12.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                  <select
                    value={sm12}
                    onChange={(e) => handleTimeSlotChange(index, 'startTime', to24From12(sh12, e.target.value, sap))}
                    className="glass-select text-lg h-12 px-3 py-3 min-w-[110px] leading-tight rounded-lg focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100"
                  >
                    {minuteOptions.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                  <select
                    value={sap}
                    onChange={(e) => handleTimeSlotChange(index, 'startTime', to24From12(sh12, sm12, e.target.value as 'AM' | 'PM'))}
                    className="glass-select text-lg h-12 px-3 py-3 min-w-[90px] leading-tight rounded-lg focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100"
                  >
                    <option value="AM">AM</option>
                    <option value="PM">PM</option>
                  </select>
                </div>
              </div>
              <div className="rounded-md ring-1 ring-brown-200/60 dark:ring-brown-700/60 bg-white/60 dark:bg-brown-700/40 p-3">
                <label className="block text-[11px] uppercase tracking-wide text-brown-500 dark:text-brown-300 mb-2">{t('profile.finish') || 'Finish'}</label>
                <div className="flex flex-wrap gap-2 items-end">
                  <select
                    value={eh12}
                    onChange={(e) => handleTimeSlotChange(index, 'endTime', to24From12(e.target.value, em12, eap))}
                    className="glass-select text-lg h-12 px-3 py-3 min-w-[110px] leading-tight rounded-lg focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100"
                  >
                    {hourOptions12.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                  <select
                    value={em12}
                    onChange={(e) => handleTimeSlotChange(index, 'endTime', to24From12(eh12, e.target.value, eap))}
                    className="glass-select text-lg h-12 px-3 py-3 min-w-[110px] leading-tight rounded-lg focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100"
                  >
                    {minuteOptions.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                  <select
                    value={eap}
                    onChange={(e) => handleTimeSlotChange(index, 'endTime', to24From12(eh12, em12, e.target.value as 'AM' | 'PM'))}
                    className="glass-select text-lg h-12 px-3 py-3 min-w-[90px] leading-tight rounded-lg focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100"
                  >
                    <option value="AM">AM</option>
                    <option value="PM">PM</option>
                  </select>
                </div>
              </div>
              <div className="md:col-span-2 flex items-end justify-end">
                <button
                  type="button"
                  onClick={() => handleRemoveTimeSlot(index)}
                  className="relative overflow-hidden inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm text-red-700 dark:text-red-300 ring-1 ring-red-300/60 dark:ring-red-500/50 bg-red-50/70 dark:bg-red-900/20 hover:bg-red-100/80 dark:hover:bg-red-900/30 transition-all"
                  aria-label="Remove time slot"
                >
                  <span className="hover-bg" />
                  <Icon name="trash" className="h-4 w-4" />
                  <span>{t('common.remove')}</span>
                </button>
              </div>
            </div>
          );
        })}
        {editForm.availableTimes.length === 0 && (
          <p className="text-brown-600 dark:text-brown-400 text-sm text-center py-4">
            {t('profile.noAvailableTimes')}
          </p>
        )}
      </div>
    </div>
  );
};

export default TimeSlotEditor;
