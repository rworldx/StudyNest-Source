import React, { useState } from 'react';
import Icon, { IconName } from '../../../ui/Icon';
import { CreateSessionData } from '../types';
import { ModalShell } from '../../../common/ModalShell';
import PartnerPickerModal from '../../../common/PartnerPickerModal';
import { from24To12, to24From12 } from '../utils/sessionFormatters';

interface CreateSessionFormProps {
  session: CreateSessionData;
  setSession: (session: CreateSessionData) => void;
  onSave: () => void;
  onClose: () => void;
  t: (key: string) => string;
}

export const CreateSessionForm: React.FC<CreateSessionFormProps> = ({ session, setSession, onSave, onClose, t }) => {
  const [showPicker, setShowPicker] = useState(false);

  const specificValid = session.type !== 'specific' || (session.specificUsers?.length > 0);
  
  return (
    <ModalShell
      isOpen={true}
      onClose={onClose}
      title={t('sessions.createNewSession')}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Session Title */}
        <div>
          <label className="block text-sm font-medium text-brown-900 dark:text-brown-200 mb-2">
            {t('sessions.sessionTitle')}
          </label>
          <input
            type="text"
            value={session.title}
            onChange={(e) => setSession({ ...session, title: e.target.value })}
            placeholder={t('sessions.enterSessionTitle')}
            className="w-full glass-input rounded-xl focus:ring-2 focus:ring-brown-500 px-4 py-2.5 text-brown-900 dark:text-white"
          />
        </div>

        {/* Subject */}
        <div>
          <label className="block text-sm font-medium text-brown-900 dark:text-brown-200 mb-2">
            {t('sessions.subject')}
          </label>
          <input
            type="text"
            value={session.subject}
            onChange={(e) => setSession({ ...session, subject: e.target.value })}
            placeholder={t('sessions.enterSubject') || 'Enter subject (e.g. Physics, Math...)'}
            className="w-full glass-input rounded-xl focus:ring-2 focus:ring-brown-500 px-4 py-2.5 text-brown-900 dark:text-white"
          />
        </div>

        {/* Description */}
        <div>
          <label className="block text-sm font-medium text-brown-900 dark:text-brown-200 mb-2">
            {t('sessions.description')}
          </label>
          <textarea
            value={session.description}
            onChange={(e) => setSession({ ...session, description: e.target.value })}
            placeholder={t('sessions.describeStudying')}
            rows={3}
            className="w-full glass-input rounded-xl focus:ring-2 focus:ring-brown-500 px-4 py-2.5 text-brown-900 dark:text-white"
          />
        </div>

        {/* Date and Time */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-brown-900 dark:text-brown-200 mb-2">
              {t('sessions.date')}
            </label>
            <input
              type="date"
              value={session.date}
              onChange={(e) => setSession({ ...session, date: e.target.value })}
              min={new Date().toISOString().split('T')[0]}
              className="w-full glass-input rounded-xl focus:ring-2 focus:ring-brown-500 px-4 py-2.5 text-brown-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-brown-900 dark:text-brown-200 mb-2">
              {t('sessions.time')}
            </label>
            {(() => {
              const curr = from24To12(session.time || '');
              const hourOptions = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
              const minuteOptions = ['00', '15', '30', '45'];
              return (
                <div className="flex items-center gap-2">
                  <select
                    value={curr.h}
                    onChange={(e) => setSession({ ...session, time: to24From12(e.target.value, curr.m, curr.ap) })}
                    className="glass-input rounded-xl focus:ring-2 focus:ring-brown-500 px-3 py-2.5"
                  >
                    {hourOptions.map((h) => (<option key={h} value={h}>{h}</option>))}
                  </select>
                  <span className="opacity-70 text-brown-900 dark:text-white">:</span>
                  <select
                    value={curr.m}
                    onChange={(e) => setSession({ ...session, time: to24From12(curr.h, e.target.value, curr.ap) })}
                    className="glass-input rounded-xl focus:ring-2 focus:ring-brown-500 px-3 py-2.5"
                  >
                    {minuteOptions.map((m) => (<option key={m} value={m}>{m}</option>))}
                  </select>
                  <select
                    value={curr.ap}
                    onChange={(e) => setSession({ ...session, time: to24From12(curr.h, curr.m, e.target.value as 'AM' | 'PM') })}
                    className="glass-input rounded-xl focus:ring-2 focus:ring-brown-500 px-3 py-2.5"
                  >
                    <option value="AM">{t('common.am') || 'AM'}</option>
                    <option value="PM">{t('common.pm') || 'PM'}</option>
                  </select>
                </div>
              );
            })()}
          </div>
        </div>

        {/* Duration */}
        <div>
          <label className="block text-sm font-medium text-brown-900 dark:text-brown-200 mb-2">
            {t('sessions.duration')}
          </label>
          <div className="rounded-2xl p-3 md:p-4 bg-white/40 dark:bg-white/5 border border-white/30 dark:border-white/10">
            <div className="grid grid-cols-3 gap-2">
              <div className="relative rounded-xl">
                <select
                  value={session.hours}
                  onChange={(e) => setSession({ ...session, hours: e.target.value })}
                  className="w-full appearance-none pl-3 pr-8 py-2.5 rounded-xl focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100 bg-white/20 dark:bg-black/10"
                >
                  {Array.from({ length: 8 }, (_, i) => (
                    <option key={i} value={String(i + 1).padStart(2, '0')}>
                      {i + 1} {t('sessions.hoursShort')}
                    </option>
                  ))}
                </select>
                <Icon name="chevron-right" className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rotate-90 h-4 w-4 text-brown-400" />
              </div>
              <div className="relative rounded-xl">
                <select
                  value={session.minutes}
                  onChange={(e) => setSession({ ...session, minutes: e.target.value })}
                  className="w-full appearance-none pl-3 pr-8 py-2.5 rounded-xl focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100 bg-white/20 dark:bg-black/10"
                >
                  {['00', '15', '30', '45'].map(min => (
                    <option key={min} value={min}>{min} {t('sessions.minShort')}</option>
                  ))}
                </select>
                <Icon name="chevron-right" className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rotate-90 h-4 w-4 text-brown-400" />
              </div>
              <div className="relative">
                <div className="w-full rounded-xl px-3 py-2.5 text-brown-700 dark:text-brown-200 flex items-center justify-center opacity-70 bg-white/40 dark:bg-white/5 border border-white/30 dark:border-white/10">
                  00
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Session Type */}
        <div>
          <label className="block text-sm font-medium text-brown-900 dark:text-brown-200 mb-2">
            {t('sessions.sessionType')}
          </label>
          <div className="space-y-2">
            {([
              { value: 'public', label: t('sessions.public'), icon: 'globe' },
              { value: 'partners', label: t('sessions.partnersOnly'), icon: 'users' },
              { value: 'specific', label: t('sessions.specificPeople'), icon: 'user-check' }
            ] as const).map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setSession({ ...session, type: option.value, ...(option.value !== 'specific' ? { specificUsers: [] } : {}) })}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-all ${session.type === option.value
                  ? 'border-brown-500 bg-brown-500/10'
                  : 'border-white/30 dark:border-white/10 hover:bg-white/50 dark:hover:bg-white/5'
                  }`}
              >
                <span className="flex items-center">
                  <Icon name={option.icon as IconName} className="h-4 w-4 mr-2 text-brown-600 dark:text-brown-400" />
                  {option.label}
                </span>
                <span className={`h-5 w-5 inline-block rounded-full ${session.type === option.value ? 'bg-brown-600' : 'bg-brown-300 dark:bg-brown-600'}`} />
              </button>
            ))}
          </div>

          {session.type === 'specific' && (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => setShowPicker(true)}
                className="w-full flex items-center justify-between p-3 rounded-xl ring-1 ring-brown-300/30 dark:ring-white/10 bg-white/30 dark:bg-white/5 hover:bg-white/50 dark:hover:bg-white/10 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Icon name="user-plus" className="h-5 w-5 text-brown-600 dark:text-brown-300" />
                  <span className="text-brown-800 dark:text-white text-sm font-medium">
                    {session.specificUsers?.length
                      ? `${session.specificUsers.length} ${t('sessions.peopleSelected') || 'people selected'}`
                      : (t('sessions.selectSpecificPeople') || 'Select people')
                    }
                  </span>
                </div>
                <Icon name="chevron-right" className="h-4 w-4 text-brown-400 dark:text-white/40" />
              </button>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="pt-4 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-2xl border-2 border-brown-100 dark:border-brown-800 text-brown-600 dark:text-brown-400 font-bold hover:bg-brown-50 dark:hover:bg-brown-800 transition-all active:scale-95"
          >
            {t('common.cancel') || 'Cancel'}
          </button>
          <button
            onClick={onSave}
            disabled={!session.title || !session.subject || !session.date || !session.time || !specificValid}
            className="flex-1 py-3 bg-gradient-to-r from-brown-500 to-brown-600 text-white rounded-2xl font-bold shadow-lg shadow-brown-500/25 hover:shadow-brown-500/40 transition-all hover:-translate-y-0.5 active:scale-95 disabled:opacity-50 disabled:translate-y-0 disabled:shadow-none"
          >
            {t('sessions.createSession')}
          </button>
        </div>
      </div>

      {showPicker && (
        <PartnerPickerModal
          initialSelected={session.specificUsers || []}
          onClose={() => setShowPicker(false)}
          onDone={(ids) => {
            setSession({ ...session, specificUsers: ids });
            setShowPicker(false);
          }}
        />
      )}
    </ModalShell>
  );
};
