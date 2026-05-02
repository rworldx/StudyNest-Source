import React from 'react';
import Icon from '../../../ui/Icon';
import { countryNames } from '../../../../data/countryNames';
import { DAYS_OF_WEEK, GLASS_INPUT_CLASS, GLASS_SELECT_CLASS, LABEL_CLASS } from '../types';
import type { OnboardingData } from '../types';

interface StepProfileProps {
  data: OnboardingData;
  setData: React.Dispatch<React.SetStateAction<OnboardingData>>;
  interestInput: string;
  setInterestInput: (v: string) => void;
  addInterest: () => void;
  addTimeSlot: () => void;
  removeTimeSlot: (index: number) => void;
  updateTimeSlot: (index: number, field: string, value: string) => void;
  handlePhotoUpload: (event: React.ChangeEvent<HTMLInputElement>) => void;
  photoPreview: string | null;
  t: (key: string) => string;
}

const StepProfile: React.FC<StepProfileProps> = ({
  data, setData, interestInput, setInterestInput, addInterest,
  addTimeSlot, removeTimeSlot, updateTimeSlot, handlePhotoUpload, photoPreview, t,
}) => (
  <div className="space-y-6 animate-fadeIn max-h-[58vh] overflow-y-auto pr-1 custom-scrollbar">

    {/* Academic Details */}
    <div className="space-y-3">
      <h3 className={LABEL_CLASS}>{t('onboarding.academicDetails') || 'Academic Info'}</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <input className={GLASS_INPUT_CLASS} placeholder={t('onboarding.university.placeholder') || 'University / School'} value={data.university} onChange={e => setData(prev => ({ ...prev, university: e.target.value }))} />
        <input className={GLASS_INPUT_CLASS} placeholder={t('onboarding.major.placeholder') || 'Major'} value={data.major} onChange={e => setData(prev => ({ ...prev, major: e.target.value }))} />
        <input className={GLASS_INPUT_CLASS} placeholder={t('onboarding.department.placeholder') || 'Department'} value={data.department} onChange={e => setData(prev => ({ ...prev, department: e.target.value }))} />
        <select className={`${GLASS_SELECT_CLASS} w-full`} value={data.academicYear} onChange={e => setData(prev => ({ ...prev, academicYear: e.target.value }))}>
          <option value="">{t('onboarding.academicYear') || 'Academic Year'}</option>
          <option value="year1">{t('onboarding.year1') || 'Year 1 / Freshman'}</option>
          <option value="year2">{t('onboarding.year2') || 'Year 2 / Sophomore'}</option>
          <option value="year3">{t('onboarding.year3') || 'Year 3 / Junior'}</option>
          <option value="year4">{t('onboarding.year4') || 'Year 4 / Senior'}</option>
          <option value="year5plus">{t('onboarding.year5plus') || 'Year 5+'}</option>
          <option value="graduate">{t('onboarding.graduate') || 'Graduate Student'}</option>
        </select>
        <input className={GLASS_INPUT_CLASS} placeholder={t('onboarding.expectedGraduation.placeholder') || 'Expected Graduation (Year)'} value={data.expectedGraduation} onChange={e => setData(prev => ({ ...prev, expectedGraduation: e.target.value }))} />
      </div>
    </div>

    {/* Location */}
    <div className="space-y-3">
      <h3 className={LABEL_CLASS}>{t('onboarding.location') || 'Location'}</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <select className={`${GLASS_SELECT_CLASS} w-full`} value={data.country} onChange={e => setData(prev => ({ ...prev, country: e.target.value }))}>
          <option value="">{t('onboarding.selectCountry') || 'Select Country'}</option>
          {countryNames.map(c => <option key={c.code} value={c.name}>{c.flag} {c.name}</option>)}
        </select>
        <input className={GLASS_INPUT_CLASS} placeholder={t('onboarding.cityPlaceholder') || 'City'} value={data.city} onChange={e => setData(prev => ({ ...prev, city: e.target.value }))} />
      </div>
    </div>

    {/* Interests */}
    <div className="space-y-3">
      <h3 className={LABEL_CLASS}>{t('onboarding.interests') || 'Interests'}</h3>
      {data.interests.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {data.interests.map(interest => (
            <span key={interest} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-medium bg-brown-100/80 dark:bg-brown-800/40 text-brown-700 dark:text-brown-300 backdrop-blur-sm">
              {interest}
              <button onClick={() => setData(prev => ({ ...prev, interests: prev.interests.filter(i => i !== interest) }))} className="hover:text-red-500 transition-colors">
                <Icon name="x" className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="relative">
        <input
          className={GLASS_INPUT_CLASS}
          placeholder={t('onboarding.interestsPlaceholder') || 'Add an interest (e.g., Photography, Gaming)...'}
          value={interestInput}
          onChange={e => setInterestInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addInterest(); } }}
        />
        {interestInput.trim() && (
          <button onClick={addInterest} className="absolute right-3 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-xl text-[12px] font-semibold bg-brown-600 text-white hover:bg-brown-700 transition-colors">
            {t('common.add') || 'Add'}
          </button>
        )}
      </div>
    </div>

    {/* Experiences */}
    <div>
      <label className={LABEL_CLASS}>{t('onboarding.experiences') || 'Experiences'}</label>
      <textarea
        value={data.experiences}
        onChange={e => setData(prev => ({ ...prev, experiences: e.target.value }))}
        className={`${GLASS_INPUT_CLASS} resize-none`}
        rows={3}
        placeholder={t('onboarding.experiencesPlaceholder') || 'Share your study experiences, achievements, or skills...'}
      />
    </div>

    {/* Nickname */}
    <div>
      <label className={LABEL_CLASS}>{t('onboarding.profile.nicknameLabel') || 'Display Nickname'}</label>
      <input type="text" value={data.nickname} onChange={e => setData(prev => ({ ...prev, nickname: e.target.value }))} className={GLASS_INPUT_CLASS} placeholder={t('onboarding.profile.nicknamePlaceholder') || 'How should we call you?'} />
    </div>

    {/* Profile Picture */}
    <div>
      <label className={LABEL_CLASS}>{t('onboarding.profilePicture') || 'Profile Picture'}</label>
      <div className="flex items-center gap-6 p-5 rounded-2xl border-[0.5px] border-brown-200/30 dark:border-white/[0.06] bg-white/40 dark:bg-white/[0.03] backdrop-blur-xl">
        <div className="relative group flex-shrink-0">
          <div className="w-20 h-20 rounded-full border-2 border-brown-300 dark:border-brown-600 bg-brown-200/50 dark:bg-white/[0.08] flex items-center justify-center overflow-hidden shadow-inner transition-transform duration-300 group-hover:scale-105">
            {photoPreview ? (
              <img src={photoPreview} alt="avatar" className="w-full h-full object-cover" />
            ) : (
              <Icon name="user" className="h-10 w-10 text-brown-400 dark:text-brown-500" />
            )}
          </div>
          <label className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-brown-600 text-white flex items-center justify-center cursor-pointer shadow-lg hover:bg-brown-700 transition-colors border-2 border-white dark:border-brown-900">
            <Icon name="camera" className="h-4 w-4" />
            <input type="file" className="hidden" accept="image/*" onChange={handlePhotoUpload} />
          </label>
        </div>
        <div className="flex-1 space-y-1">
          <h4 className="text-[14px] font-bold text-brown-800 dark:text-brown-200">{t('onboarding.uploadPhoto') || 'Upload Photo'}</h4>
          <p className="text-[12px] text-brown-500 dark:text-brown-400 leading-relaxed">
            {t('onboarding.dragDropPhoto') || 'Add a professional photo to get 30% more match requests.'}
          </p>
          <button
            onClick={() => document.getElementById('avatar-upload-onboarding')?.click()}
            className="text-[12px] font-bold text-brown-600 dark:text-brown-400 hover:underline flex items-center gap-1"
          >
            {t('common.clickToUpload') || 'Click to Upload'}
            <input id="avatar-upload-onboarding" type="file" className="hidden" accept="image/*" onChange={handlePhotoUpload} />
          </button>
        </div>
      </div>
    </div>

    {/* Bio */}
    <div>
      <label className={LABEL_CLASS}>{t('onboarding.profile.bioLabel') || 'Bio'}</label>
      <textarea value={data.bio} onChange={e => setData(prev => ({ ...prev, bio: e.target.value }))} className={`${GLASS_INPUT_CLASS} resize-none`} rows={3} placeholder={t('onboarding.profile.bioPlaceholder') || 'Tell us a bit about yourself...'} />
    </div>

    {/* Privacy Toggle */}
    <div className="flex items-center justify-between p-5 rounded-2xl border-[0.5px] border-brown-200/30 dark:border-white/[0.06] bg-white/40 dark:bg-white/[0.03] backdrop-blur-xl">
      <div>
        <div className="font-semibold text-[14px] text-brown-800 dark:text-brown-200">{t('onboarding.privateAccount') || 'Private Profile'}</div>
        <div className="text-[12px] text-brown-500 dark:text-brown-400 mt-0.5">{t('onboarding.privateAccountDesc') || 'Only friends can see your details'}</div>
      </div>
      <button
        onClick={() => setData(prev => ({ ...prev, isPrivate: !prev.isPrivate }))}
        className={`w-[52px] h-[32px] rounded-full transition-all duration-300 relative shadow-inner ${data.isPrivate ? 'bg-brown-600' : 'bg-brown-200/80 dark:bg-white/[0.12]'}`}
      >
        <div className={`absolute top-[3px] w-[26px] h-[26px] rounded-full bg-white shadow-md transition-all duration-300 ${data.isPrivate ? 'right-[3px]' : 'left-[3px]'}`} />
      </button>
    </div>

    {/* Available Study Times */}
    <div className="space-y-3">
      <h3 className={LABEL_CLASS}>{t('onboarding.availableTimes') || 'Available Study Times'}</h3>
      {data.availableTimes.length > 0 && (
        <div className="space-y-2">
          {data.availableTimes.map((slot, i) => (
            <div key={i} className="flex items-center gap-2 p-3 rounded-2xl border-[0.5px] border-brown-200/30 dark:border-white/[0.06] bg-white/40 dark:bg-white/[0.03] backdrop-blur-xl">
              <select className={`${GLASS_SELECT_CLASS} flex-1 py-3 text-[13px]`} value={slot.day} onChange={e => updateTimeSlot(i, 'day', e.target.value)}>
                {DAYS_OF_WEEK.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
              <input type="time" className={`${GLASS_SELECT_CLASS} py-3 text-[13px]`} value={slot.startTime} onChange={e => updateTimeSlot(i, 'startTime', e.target.value)} />
              <span className="text-brown-400 text-[13px]">—</span>
              <input type="time" className={`${GLASS_SELECT_CLASS} py-3 text-[13px]`} value={slot.endTime} onChange={e => updateTimeSlot(i, 'endTime', e.target.value)} />
              <button onClick={() => removeTimeSlot(i)} className="p-1.5 rounded-xl text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
      <button
        onClick={addTimeSlot}
        className="w-full py-3 rounded-2xl border-[0.5px] border-dashed border-brown-300/50 dark:border-white/[0.1] text-[13px] font-semibold text-brown-500 dark:text-brown-400 hover:bg-white/50 dark:hover:bg-white/[0.04] transition-all duration-300"
      >
        + {t('onboarding.addTimeSlot') || 'Add Time Slot'}
      </button>
      <p className="text-[11px] text-brown-400/60 pl-1">{t('onboarding.setTimesLaterDesc') || 'You can always set this later from your profile.'}</p>
    </div>

  </div>
);

export default StepProfile;
