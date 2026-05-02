import React from 'react';
import Icon from '../../../ui/Icon';
import { SUBJECT_OPTIONS, GLASS_INPUT_CLASS, LABEL_CLASS } from '../types';
import type { OnboardingData } from '../types';

interface StepPreferencesProps {
  data: OnboardingData;
  setData: React.Dispatch<React.SetStateAction<OnboardingData>>;
  customSubjectInput: string;
  setCustomSubjectInput: (v: string) => void;
  addCustomSubject: () => void;
  removeCustomSubject: (subject: string) => void;
  toggleArrayItem: (array: string[], item: string) => string[];
  t: (key: string) => string;
}

const StepPreferences: React.FC<StepPreferencesProps> = ({
  data, setData, customSubjectInput, setCustomSubjectInput,
  addCustomSubject, removeCustomSubject, toggleArrayItem, t,
}) => (
  <div className="space-y-7 animate-fadeIn">
    {/* Subjects */}
    <div>
      <label className={LABEL_CLASS}>
        {t('onboarding.subjects.label') || 'Subjects'} <span className="text-red-400">*</span>
      </label>
      <div className="flex flex-wrap gap-2.5">
        {SUBJECT_OPTIONS.map(subj => (
          <button
            key={subj.value}
            onClick={() => setData(prev => ({ ...prev, subjects: toggleArrayItem(prev.subjects, subj.value) }))}
            className={`px-4 py-2.5 rounded-2xl text-[13px] font-semibold border-[0.5px] transition-all duration-300 backdrop-blur-lg
              ${data.subjects.includes(subj.value)
                ? 'bg-brown-600/90 text-white border-brown-500 shadow-lg shadow-brown-600/20 scale-[1.03]'
                : 'bg-white/50 dark:bg-white/[0.05] border-brown-200/40 dark:border-white/[0.08] text-brown-700 dark:text-brown-300 hover:bg-white/70 dark:hover:bg-white/[0.1] hover:border-brown-300/60'
              }`}
          >
            {t(subj.key) || subj.value}
          </button>
        ))}
      </div>

      {/* Custom subject chips */}
      {data.customSubjects.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-3">
          {data.customSubjects.map(subj => (
            <span key={subj} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-[13px] font-semibold bg-amber-600/90 text-white border-[0.5px] border-amber-500">
              {subj}
              <button onClick={() => removeCustomSubject(subj)} className="hover:text-amber-200 transition-colors">
                <Icon name="x" className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Custom subject input */}
      <div className="mt-3 relative">
        <input
          type="text"
          value={customSubjectInput}
          onChange={e => setCustomSubjectInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustomSubject(); } }}
          className={GLASS_INPUT_CLASS}
          placeholder={t('onboarding.subjects.addCustom') || 'Add a custom subject...'}
        />
        {customSubjectInput.trim() && (
          <button
            onClick={addCustomSubject}
            className="absolute right-3 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-xl text-[12px] font-semibold bg-brown-600 text-white hover:bg-brown-700 transition-colors"
          >
            {t('common.add') || 'Add'}
          </button>
        )}
        <p className="text-[11px] text-brown-400/60 mt-1 pl-1">{t('onboarding.subjects.addHint') || 'Press Enter to add'}</p>
      </div>
    </div>

    {/* Learning Style */}
    <div>
      <label className={LABEL_CLASS}>
        {t('onboarding.learningStyle.label') || t('onboarding.learningStyle') || 'Learning Style'} <span className="text-red-400">*</span>
      </label>
      <div className="grid grid-cols-2 gap-3">
        {[
          { id: 'visual', emoji: '👁️', label: t('onboarding.learningStyle.visual') || 'Visual', desc: t('onboarding.learningStyle.visualDesc') || 'Images & Diagrams' },
          { id: 'auditory', emoji: '👂', label: t('onboarding.learningStyle.auditory') || 'Auditory', desc: t('onboarding.learningStyle.auditoryDesc') || 'Listening & Discussing' },
          { id: 'kinesthetic', emoji: '✋', label: t('onboarding.learningStyle.kinesthetic') || 'Kinesthetic', desc: t('onboarding.learningStyle.kinestheticDesc') || 'Hands-on Practice' },
          { id: 'reading', emoji: '📝', label: t('onboarding.learningStyle.reading') || 'Reading', desc: t('onboarding.learningStyle.readingDesc') || 'Reading & Writing' }
        ].map(style => (
          <button
            key={style.id}
            onClick={() => setData(prev => ({ ...prev, learningStyle: style.id }))}
            className={`p-4 rounded-2xl border-[0.5px] text-left transition-all duration-300 backdrop-blur-lg
              ${data.learningStyle === style.id
                ? 'bg-brown-50/80 dark:bg-brown-800/30 border-brown-400/60 ring-1 ring-brown-400/30 shadow-lg shadow-brown-500/10'
                : 'bg-white/40 dark:bg-white/[0.04] border-brown-200/30 dark:border-white/[0.06] hover:bg-white/60 dark:hover:bg-white/[0.08] hover:border-brown-300/50'
              }`}
          >
            <div className="text-2xl mb-1.5">{style.emoji}</div>
            <div className="font-semibold text-[14px] text-brown-800 dark:text-brown-200">{style.label}</div>
            <div className="text-[12px] text-brown-500 dark:text-brown-400 mt-0.5">{style.desc}</div>
          </button>
        ))}
      </div>
    </div>

    {/* Study Level */}
    <div>
      <label className={LABEL_CLASS}>
        {t('onboarding.studyLevel.label') || t('onboarding.studyLevel') || 'Study Level'} <span className="text-red-400">*</span>
      </label>
      <div className="flex gap-3">
        {[
          { id: 'beginner', emoji: '🌱' },
          { id: 'intermediate', emoji: '📚' },
          { id: 'advanced', emoji: '🎓' }
        ].map(level => (
          <button
            key={level.id}
            onClick={() => setData(prev => ({ ...prev, studyLevel: level.id }))}
            className={`flex-1 py-4 rounded-2xl border-[0.5px] font-semibold text-[14px] transition-all duration-300 backdrop-blur-lg
              ${data.studyLevel === level.id
                ? 'bg-brown-600/90 text-white border-brown-500 shadow-lg shadow-brown-600/20'
                : 'bg-white/40 dark:bg-white/[0.04] border-brown-200/30 dark:border-white/[0.06] text-brown-700 dark:text-brown-300 hover:bg-white/60 dark:hover:bg-white/[0.08]'
              }`}
          >
            <div className="text-xl mb-1">{level.emoji}</div>
            {t(`onboarding.${level.id}`) || level.id}
          </button>
        ))}
      </div>
    </div>
  </div>
);

export default StepPreferences;
