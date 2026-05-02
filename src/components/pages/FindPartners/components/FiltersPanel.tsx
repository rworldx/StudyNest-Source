import React from 'react';
import Icon from '../../../ui/Icon';
import { SUBJECT_OPTIONS, to24From12, from24To12, type Filters } from '../types';

interface FiltersPanelProps {
  filters: Filters;
  updateFilter: <K extends keyof Filters>(key: K, value: Filters[K]) => void;
  orderedCountryNames: Array<{ code: string; name: string; flag: string }>;
  t: (key: string) => string;
}

const FiltersPanel: React.FC<FiltersPanelProps> = ({ filters, updateFilter, orderedCountryNames, t }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 pt-4 mt-4 border-t border-white/10 dark:border-white/5 w-full">
    {/* Subject Filter */}
    <div>
      <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
        {t('partners.subject')}
      </label>
      <div className="rounded-lg transition-all duration-200 hover:shadow-md hover:shadow-brown-500/10">
        <input
          type="text"
          placeholder={t('partners.typeToSearchSubjects')}
          className="w-full rounded-md px-3 py-2 mb-2 border border-brown-300 dark:border-brown-600 bg-white dark:bg-black/10 text-brown-900 dark:text-brown-100 transition-all duration-200 hover:shadow-md hover:shadow-brown-500/10 focus:ring-2 focus:ring-brown-500"
          onChange={(e) => {
            const raw = e.target.value.trim();
            const q = raw.toLowerCase();
            if (q.length === 0) {
              updateFilter('subjects', []);
              return;
            }
            const matched = SUBJECT_OPTIONS.filter(s => s.toLowerCase().includes(q)).slice(0, 8);
            const unique = Array.from(new Set([raw, ...matched]));
            updateFilter('subjects', unique);
          }}
        />
        <div className="flex flex-wrap gap-2">
          {filters.subjects.map((s) => (
            <button key={s} onClick={() => updateFilter('subjects', filters.subjects.filter(x => x !== s))} className="px-2 py-1 text-xs rounded-full bg-brown-100 dark:bg-brown-700 text-brown-700 dark:text-brown-200">
              {s} ✕
            </button>
          ))}
        </div>
      </div>
    </div>

    {/* Level Filter */}
    <div>
      <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
        {t('partners.level')}
      </label>
      <div className="relative transition-all duration-200 hover:shadow-md hover:shadow-brown-500/10">
        <select
          value={filters.level}
          onChange={(e) => updateFilter('level', e.target.value)}
          className="w-full glass-card appearance-none pl-3 pr-10 py-2 text-sm text-brown-900 dark:text-brown-100 bg-white/20 dark:bg-black/10 rounded-lg transition-all duration-200 hover:shadow-md hover:shadow-brown-500/10 focus:ring-2 focus:ring-brown-500"
        >
          <option value="">{t('partners.allLevels')}</option>
          <option value="beginner">{t('partners.beginner')}</option>
          <option value="intermediate">{t('partners.intermediate')}</option>
          <option value="advanced">{t('partners.advanced')}</option>
        </select>
        <Icon name="chevron-right" className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none transform rotate-90 text-brown-500 dark:text-brown-300" />
      </div>
    </div>

    {/* Study Style Filter */}
    <div>
      <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
        {t('partners.studyStyle')}
      </label>
      <div className="relative transition-all duration-200 hover:shadow-md hover:shadow-brown-500/10">
        <select
          value={filters.studyStyle}
          onChange={(e) => updateFilter('studyStyle', e.target.value)}
          className="w-full glass-card appearance-none pl-3 pr-10 py-2 text-sm text-brown-900 dark:text-brown-100 bg-white/20 dark:bg-black/10 rounded-lg transition-all duration-200 hover:shadow-md hover:shadow-brown-500/10 focus:ring-2 focus:ring-brown-500"
        >
          <option value="">{t('partners.allStyles')}</option>
          <option value="visual">{t('partners.visual')}</option>
          <option value="auditory">{t('partners.auditory')}</option>
          <option value="kinesthetic">{t('partners.kinesthetic')}</option>
          <option value="reading">{t('partners.reading')}</option>
        </select>
        <Icon name="chevron-right" className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none transform rotate-90 text-brown-500 dark:text-brown-300" />
      </div>
    </div>

    {/* Online Status Filter */}
    <div>
      <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
        {t('partners.status')}
      </label>
      <div className="relative transition-all duration-200 hover:shadow-md hover:shadow-brown-500/10">
        <select
          value={filters.isOnline === null ? '' : filters.isOnline.toString()}
          onChange={(e) => updateFilter('isOnline', e.target.value === '' ? null : e.target.value === 'true')}
          className="w-full glass-card appearance-none pl-3 pr-10 py-2 text-sm text-brown-900 dark:text-brown-100 bg-white/20 dark:bg-black/10 rounded-lg transition-all duration-200 hover:shadow-md hover:shadow-brown-500/10 focus:ring-2 focus:ring-brown-500"
        >
          <option value="">{t('partners.allUsers')}</option>
          <option value="true">{t('partners.onlineOnly')}</option>
          <option value="false">{t('partners.offline')}</option>
        </select>
        <Icon name="chevron-right" className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none transform rotate-90 text-brown-500 dark:text-brown-300" />
      </div>
    </div>

    {/* Country Filter */}
    <div>
      <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
        {t('partners.country')}
      </label>
      <div className="relative transition-all duration-200 hover:shadow-md hover:shadow-brown-500/10">
        <select
          value={filters.country}
          onChange={(e) => updateFilter('country', e.target.value)}
          className="w-full glass-card appearance-none pl-3 pr-10 py-2 text-sm text-brown-900 dark:text-brown-100 bg-white/20 dark:bg-black/10 rounded-lg transition-all duration-200 hover:shadow-md hover:shadow-brown-500/10 focus:ring-2 focus:ring-brown-500"
        >
          <option value="">{t('partners.allCountries')}</option>
          {orderedCountryNames.map(c => (
            <option key={c.code} value={c.name}>{c.flag} {c.name}</option>
          ))}
        </select>
        <Icon name="chevron-right" className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none transform rotate-90 text-brown-500 dark:text-brown-300" />
      </div>
    </div>

    {/* Availability Filter */}
    <div className="col-span-1">
      <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
        {t('partners.availability')}
      </label>
      <div className="x-style-card w-full p-3 rounded-xl ring-1 ring-brown-200/60 dark:ring-brown-700/60 bg-white/40 dark:bg-brown-700/30 flex flex-wrap items-center gap-3 transition-all duration-300 hover:shadow-md hover:shadow-brown-500/10">
        {/* Day selector */}
        <div className="relative">
          <div className="text-[11px] uppercase tracking-wide text-brown-500 dark:text-brown-300 mb-1 flex items-center gap-1">
            <Icon name="calendar" className="h-3.5 w-3.5" /> {t('profile.day') || 'Day'}
          </div>
          <div className="relative overflow-visible">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brown-400">
              <Icon name="chevron-right" className="h-3.5 w-3.5 rotate-90" />
            </span>
            <select
              value={filters.availability.day}
              onChange={(e) => updateFilter('availability', { ...filters.availability, day: e.target.value })}
              className="glass-select pl-8 pr-8 py-2 text-sm rounded-lg focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100 transition-all duration-200 hover:shadow-md hover:shadow-brown-500/10"
            >
              <option value="">{t('partners.anyDay')}</option>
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

        {/* Time selector (12h) */}
        {(() => {
          const curr = from24To12(filters.availability.time || '');
          const hourOptions = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
          return (
            <div className="flex items-end gap-2">
              <div>
                <div className="text-[11px] uppercase tracking-wide text-brown-500 dark:text-brown-300 mb-1 flex items-center gap-1">
                  <Icon name="clock" className="h-3.5 w-3.5" /> {t('sessions.time')}
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={curr.h}
                    onChange={(e) => {
                      const t24 = to24From12(e.target.value, '00', curr.ap);
                      updateFilter('availability', { ...filters.availability, time: t24 });
                    }}
                    className="glass-select text-sm px-2 py-2 rounded-lg focus:ring-2 focus:ring-brown-500 transition-all duration-200 hover:shadow-md hover:shadow-brown-500/10"
                  >
                    {hourOptions.map((h) => (<option key={h} value={h}>{h}</option>))}
                  </select>
                  <select
                    value={curr.ap}
                    onChange={(e) => {
                      const ap = (e.target.value as 'AM' | 'PM');
                      const t24 = to24From12(curr.h, '00', ap);
                      updateFilter('availability', { ...filters.availability, time: t24 });
                    }}
                    className="glass-select text-sm px-2 py-2 rounded-lg focus:ring-2 focus:ring-brown-500 transition-all duration-200 hover:shadow-md hover:shadow-brown-500/10"
                  >
                    <option value="AM">AM</option>
                    <option value="PM">PM</option>
                  </select>
                  <span className="text-xs text-brown-500 dark:text-brown-300 ml-1">AM/PM</span>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  </div>
);

export default FiltersPanel;
