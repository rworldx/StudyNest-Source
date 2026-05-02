import React from 'react';
import { countryNames } from '../../../../data/countryNames';
import { ProfileUser } from '../types';

interface UserProfileInfoProps {
  profile: ProfileUser;
  userNotesCount: number;
  showStudyActivity: boolean;
  t: (key: string) => string;
}

const fmtTime = (time: string) => {
  if (!time || !/^\d{2}:\d{2}$/.test(time)) return time;
  const [hh, mm] = time.split(':').map((n) => parseInt(n, 10));
  const ap = (hh >= 12) ? 'PM' : 'AM';
  const h12 = ((hh % 12) || 12);
  return `${String(h12).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${ap}`;
};

const UserProfileInfo: React.FC<UserProfileInfoProps> = ({ profile, userNotesCount, showStudyActivity, t }) => (
  <>
    {/* Basic Information */}
    <div className="glass-element glass-themed p-6 rounded-2xl mb-6">
      <h3 className="text-lg font-semibold text-brown-900 dark:text-brown-100 mb-4">{t('common.basicInfo')}</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-brown-800 dark:text-brown-200">
        {(profile.location && typeof profile.location === 'object' ? profile.location.country : (profile.location || profile.country)) && (
          <div>
            <div className="text-sm text-brown-600 dark:text-brown-400">{t('profile.country')}</div>
            <div>{(() => {
              const loc = profile.location;
              const name = (loc && typeof loc === 'object') ? loc.country : (loc || profile.country);
              const match = countryNames.find(c => c.name === name);
              return match ? `${match.flag} ${name}` : (name as string);
            })()}</div>
          </div>
        )}
        {profile.university && (
          <div>
            <div className="text-sm text-brown-600 dark:text-brown-400">{t('profile.universitySchool')}</div>
            <div>{profile.university}</div>
          </div>
        )}
        {profile.level && (
          <div>
            <div className="text-sm text-brown-600 dark:text-brown-400">{t('common.level')}</div>
            <div className="capitalize">{profile.level}</div>
          </div>
        )}
        {(profile.studyStyle || profile.learningStyle) && (
          <div>
            <div className="text-sm text-brown-600 dark:text-brown-400">{t('common.studyStyle')}</div>
            <div className="capitalize">{profile.studyStyle || profile.learningStyle}</div>
          </div>
        )}
      </div>
    </div>

    {/* Study Activity Stats */}
    {showStudyActivity && profile.stats && (
      <div className="glass-element glass-themed p-6 rounded-2xl mb-6">
        <h3 className="text-lg font-semibold text-brown-900 dark:text-brown-100 mb-4">{t('profile.studyActivity')}</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {typeof profile.streak === 'number' && (
            <div className="text-center p-4 bg-white/20 dark:bg-black/10 rounded-lg">
              <div className="text-2xl font-bold text-brown-900 dark:text-white">{profile.streak}</div>
              <div className="text-sm text-brown-600 dark:text-brown-400">{t('common.streak')}</div>
            </div>
          )}
          {typeof profile.stats.sessionsCompleted === 'number' && (
            <div className="text-center p-4 bg-white/20 dark:bg-black/10 rounded-lg">
              <div className="text-2xl font-bold text-brown-900 dark:text-white">{profile.stats.sessionsCompleted}</div>
              <div className="text-sm text-brown-600 dark:text-brown-400">{t('profile.totalSessions')}</div>
            </div>
          )}
          <div className="text-center p-4 bg-white/20 dark:bg-black/10 rounded-lg">
            <div className="text-2xl font-bold text-brown-900 dark:text-white">
              {(() => {
                const pc = profile.partnersCount;
                const spc = profile.stats?.partnersConnected;
                return typeof pc === 'number' ? pc : (typeof spc === 'number' ? spc : 0);
              })()}
            </div>
            <div className="text-sm text-brown-600 dark:text-brown-400">{t('profile.partnersCount')}</div>
          </div>
          <div className="text-center p-4 bg-white/20 dark:bg-black/10 rounded-lg">
            <div className="text-2xl font-bold text-brown-900 dark:text-white">{userNotesCount}</div>
            <div className="text-sm text-brown-600 dark:text-brown-400">{t('common.notes')}</div>
          </div>
        </div>
      </div>
    )}

    {/* Personal Information */}
    {(typeof profile.age === 'number' || profile.email || profile.phoneNumber) && (
      <div className="glass-element glass-themed p-6 rounded-2xl mb-6">
        <h3 className="text-lg font-semibold text-brown-900 dark:text-brown-100 mb-4">{t('profile.personalInfo')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-brown-800 dark:text-brown-200">
          {typeof profile.age === 'number' && (
            <div>
              <div className="text-sm text-brown-600 dark:text-brown-400">{t('profile.age')}</div>
              <div>{profile.age}</div>
            </div>
          )}
          {profile.email && profile.preferences?.privacy?.showEmail && (
            <div>
              <div className="text-sm text-brown-600 dark:text-brown-400">{t('common.email')}</div>
              <div>{profile.email}</div>
            </div>
          )}
          {profile.phoneNumber && profile.preferences?.privacy?.showPhone && (
            <div>
              <div className="text-sm text-brown-600 dark:text-brown-400">{t('common.phone')}</div>
              <div>{profile.phoneNumber}</div>
            </div>
          )}
        </div>
      </div>
    )}

    {/* Academic Information */}
    {(profile.major || profile.department || profile.academicYear || profile.expectedGraduation || (Array.isArray(profile.subjects) && profile.subjects.length > 0)) && (
      <div className="glass-element glass-themed p-6 rounded-2xl mb-6">
        <h3 className="text-lg font-semibold text-brown-900 dark:text-brown-100 mb-4">{t('profile.academicInfo')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-brown-800 dark:text-brown-200">
          {profile.major && (
            <div>
              <div className="text-sm text-brown-600 dark:text-brown-400">{t('profile.major')}</div>
              <div>{profile.major}</div>
            </div>
          )}
          {profile.department && (
            <div>
              <div className="text-sm text-brown-600 dark:text-brown-400">{t('profile.department')}</div>
              <div>{profile.department}</div>
            </div>
          )}
          {profile.academicYear && (
            <div>
              <div className="text-sm text-brown-600 dark:text-brown-400">{t('profile.academicYear')}</div>
              <div>{profile.academicYear}</div>
            </div>
          )}
          {profile.expectedGraduation && (
            <div>
              <div className="text-sm text-brown-600 dark:text-brown-400">{t('profile.expectedGraduation')}</div>
              <div>{new Date(String(profile.expectedGraduation)).getFullYear()}</div>
            </div>
          )}
          {Array.isArray(profile.subjects) && profile.subjects.length > 0 && (
            <div className="md:col-span-2">
              <div className="text-sm text-brown-600 dark:text-brown-400">{t('common.subjects')}</div>
              <div className="flex flex-wrap gap-2 mt-1">
                {profile.subjects.map((subject: string) => (
                  <span key={subject} className="px-3 py-1 bg-brown-100 dark:bg-brown-700 text-brown-800 dark:text-brown-200 text-sm rounded-full">
                    {subject}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    )}

    {/* Experiences */}
    {profile.experiences && (
      <div className="glass-element glass-themed p-6 rounded-2xl mb-6">
        <h3 className="text-lg font-semibold text-brown-900 dark:text-brown-100 mb-4">{t('profile.experiences')}</h3>
        <div className="text-brown-800 dark:text-brown-200 whitespace-pre-wrap">{profile.experiences}</div>
      </div>
    )}

    {/* Interests */}
    {Array.isArray(profile.interests) && profile.interests.length > 0 && (
      <div className="glass-element glass-themed p-6 rounded-2xl mb-6">
        <h3 className="text-lg font-semibold text-brown-900 dark:text-brown-100 mb-4">{t('profile.interests')}</h3>
        <div className="flex flex-wrap gap-2">
          {profile.interests.map((interest: string, index: number) => (
            <span key={index} className="px-3 py-1 bg-brown-100 dark:bg-brown-700 text-brown-800 dark:text-brown-200 text-sm rounded-full">
              {interest}
            </span>
          ))}
        </div>
      </div>
    )}

    {/* Available Times */}
    {Array.isArray(profile.availableTimes) && profile.availableTimes.length > 0 && (
      <div className="glass-element glass-themed p-6 rounded-2xl mb-6">
        <h3 className="text-lg font-semibold text-brown-900 dark:text-brown-100 mb-4">{t('common.availableTimes')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-brown-800 dark:text-brown-200">
          {profile.availableTimes.map((slot: { day: string; startTime: string; endTime: string }, idx: number) => (
            <div key={idx} className="flex justify-between bg-white/20 dark:bg-black/10 rounded-lg px-3 py-2">
              <span>{slot.day}</span>
              <span>{fmtTime(slot.startTime)} - {fmtTime(slot.endTime)}</span>
            </div>
          ))}
        </div>
      </div>
    )}
  </>
);

export default UserProfileInfo;
