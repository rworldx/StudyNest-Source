import React from 'react';
import { TrendingUp, Briefcase } from 'lucide-react';
import Icon from '../../../ui/Icon';
import { countries } from '../../../../data/countries';
import { User as AppUser, TimeSlot, WeeklyActivity } from '../../../../types';
import WeeklyActivityChart from './WeeklyActivityChart';

interface ProfileSectionProps {
  currentUser: AppUser;
  isOwnProfile: boolean;
  t: (key: string) => string;
  minutesSatToFri: number[] | null;
  partners: AppUser[];
  partnerCount: number;
}

const ProfileSection: React.FC<ProfileSectionProps> = ({ currentUser, isOwnProfile, t, minutesSatToFri, partners, partnerCount }) => {
  const renderWeeklyActivity = () => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const weeklyActivity = (currentUser?.weeklyActivity || []) as WeeklyActivity[];
    const maxHours = Math.max(...weeklyActivity.map((day: WeeklyActivity) => day.hours), 4);

    return (
      <div className="grid grid-cols-7 gap-2 mb-4">
        {days.map((day: string, index: number) => {
          const dayData = weeklyActivity[index];
          const hours = dayData?.hours || 0;
          const height = maxHours > 0 ? (hours / maxHours) * 100 : 0;

          return (
            <div key={day} className="text-center">
              <div className="h-20 flex items-end justify-center mb-2">
                <div
                  className="w-6 bg-gradient-brown rounded-t-lg transition-all duration-500"
                  style={{ height: `${height}%`, minHeight: hours > 0 ? '4px' : '0px' }}
                />
              </div>
              <div className="text-xs text-brown-600 dark:text-brown-400 mb-1">{day}</div>
              <div className="text-sm font-medium text-brown-900 dark:text-brown-100">{hours}h</div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {isOwnProfile && <WeeklyActivityChart t={t} isOwnProfile={isOwnProfile} minutesSatToFri={minutesSatToFri} />}
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <div className="bg-gradient-warm dark:bg-gradient-to-br dark:from-brown-900 dark:to-silver-900 rounded-xl p-4 text-center">
          <Icon name="bolt" className="h-6 w-6 text-yellow-500 mx-auto mb-2" />
          <div className="text-2xl font-bold text-brown-900 dark:text-brown-100">{currentUser?.streak || 0}</div>
          <div className="text-sm text-brown-600 dark:text-brown-400">{t('dashboard.studyStreak')}</div>
        </div>
        <div className="bg-gradient-warm dark:bg-gradient-to-br dark:from-brown-900 dark:to-silver-900 rounded-xl p-4 text-center">
          <Icon name="book-open" className="h-6 w-6 text-brown-600 dark:text-brown-400 mx-auto mb-2" />
          <div className="text-2xl font-bold text-brown-900 dark:text-brown-100">{Math.floor(currentUser?.studyHours || 0)}</div>
          <div className="text-sm text-brown-600 dark:text-brown-400">{t('common.totalHours')}</div>
        </div>
        <div className="bg-gradient-warm dark:bg-gradient-to-br dark:from-brown-900 dark:to-silver-900 rounded-xl p-4 text-center">
          <Icon name="users" className="h-6 w-6 text-brown-600 dark:text-brown-400 mx-auto mb-2" />
          <div className="text-2xl font-bold text-brown-900 dark:text-brown-100">
            {isOwnProfile
              ? (partnerCount ?? partners.length ?? 0)
              : (currentUser?.stats?.partnersConnected ?? 0)
            }
          </div>
          <div className="text-sm text-brown-600 dark:text-brown-400">{t('nav.partners')}</div>
        </div>
      </div>

      {/* Personal Information */}
      <div className="glass-element glass-transition p-6">
        <h3 className="text-lg font-semibold text-brown-900 dark:text-brown-100 mb-4">{t('profile.personalInfo')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {currentUser?.location && (
            <div className="flex items-center space-x-3">
              <Icon name="map-pin" className="h-5 w-5 text-brown-500 dark:text-brown-500" />
              <div>
                <p className="text-sm text-brown-600 dark:text-brown-400">{t('profile.location')}</p>
                <p className="text-brown-900 dark:text-brown-100">
                  {typeof currentUser.location === 'string'
                    ? currentUser.location
                    : `${currentUser.location?.city || ''}${currentUser.location?.city && currentUser.location?.country ? ', ' : ''}${currentUser.location?.country || ''}`}
                </p>
              </div>
            </div>
          )}
          {currentUser?.age && (
            <div className="flex items-center space-x-3">
              <Icon name="user" className="h-5 w-5 text-brown-500 dark:text-brown-500" />
              <div>
                <p className="text-sm text-brown-600 dark:text-brown-400">{t('profile.age')}</p>
                <p className="text-brown-900 dark:text-brown-100">{currentUser.age}</p>
              </div>
            </div>
          )}
          {currentUser?.country && (
            <div className="flex items-center space-x-3">
              <Icon name="globe" className="h-5 w-5 text-brown-500 dark:text-brown-500" />
              <div>
                <p className="text-sm text-brown-600 dark:text-brown-400">{t('profile.country')}</p>
                <p className="text-brown-900 dark:text-brown-100">
                  {((): string => {
                    try {
                      const match = countries.find(c => c.name === currentUser.country);
                      if (match?.flag) return `${match.flag} ${currentUser.country}`;
                      return currentUser.country;
                    } catch { return currentUser.country; }
                  })()}
                </p>
              </div>
            </div>
          )}
          {currentUser?.phoneNumber && (
            <div className="flex items-center space-x-3">
              <Icon name="phone" className="h-5 w-5 text-brown-500 dark:text-brown-500" />
              <div>
                <p className="text-sm text-brown-600 dark:text-brown-400">{t('auth.phoneNumber')}</p>
                <p className="text-brown-900 dark:text-brown-100">{currentUser.phoneNumber}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Academic Information */}
      <div className="glass-element p-6">
        <h3 className="text-lg font-semibold text-brown-900 dark:text-brown-100 mb-4">{t('profile.academicInfo')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {currentUser?.university && (
            <div className="flex items-center space-x-3">
              <Icon name="graduation-cap" className="h-5 w-5 text-brown-500 dark:text-brown-500" />
              <div>
                <p className="text-sm text-brown-600 dark:text-brown-400">{t('profile.universitySchool')}</p>
                <p className="text-brown-900 dark:text-brown-100">{currentUser.university}</p>
              </div>
            </div>
          )}
          {currentUser?.major && (
            <div className="flex items-center space-x-3">
              <Icon name="book-open" className="h-5 w-5 text-brown-500 dark:text-brown-500" />
              <div>
                <p className="text-sm text-brown-600 dark:text-brown-400">{t('profile.major')}</p>
                <p className="text-brown-900 dark:text-brown-100">{currentUser.major}</p>
              </div>
            </div>
          )}
          {currentUser?.department && (
            <div className="flex items-center space-x-3">
              <Briefcase className="h-5 w-5 text-brown-500 dark:text-brown-500" />
              <div>
                <p className="text-sm text-brown-600 dark:text-brown-400">{t('profile.department')}</p>
                <p className="text-brown-900 dark:text-brown-100">{currentUser.department}</p>
              </div>
            </div>
          )}
          {currentUser?.academicYear && (
            <div className="flex items-center space-x-3">
              <Icon name="calendar-days" className="h-5 w-5 text-brown-500 dark:text-brown-500" />
              <div>
                <p className="text-sm text-brown-600 dark:text-brown-400">{t('profile.academicYear')}</p>
                <p className="text-brown-900 dark:text-brown-100">{currentUser.academicYear}</p>
              </div>
            </div>
          )}
          {currentUser?.expectedGraduation && (
            <div className="flex items-center space-x-3">
              <Icon name="star" className="h-5 w-5 text-brown-500 dark:text-brown-500" />
              <div>
                <p className="text-sm text-brown-600 dark:text-brown-400">{t('profile.expectedGraduation')}</p>
                <p className="text-brown-900 dark:text-brown-100">{new Date(currentUser.expectedGraduation).getFullYear()}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Weekly Activity (legacy chart for other users) */}
      {!isOwnProfile && (
        <div className="glass-element p-6">
          <h3 className="text-lg font-semibold text-brown-900 dark:text-brown-100 mb-4 flex items-center">
            <TrendingUp className={`h-5 w-5 mr-2`} />
            {t('sessions.weeklyActivity')}
          </h3>
          {renderWeeklyActivity()}
        </div>
      )}

      {/* About Section */}
      {currentUser?.bio && (
        <div className="glass-element glass-transition p-6">
          <h3 className="text-lg font-semibold text-brown-900 dark:text-brown-100 mb-4">{t('common.about')}</h3>
          <p className="text-brown-700 dark:text-brown-300 leading-relaxed">{currentUser.bio}</p>
        </div>
      )}

      {/* Subjects */}
      {currentUser?.subjects && currentUser.subjects.length > 0 && (
        <div className="glass-element p-6">
          <h3 className="text-lg font-semibold text-brown-900 dark:text-brown-100 mb-4">{t('common.subjects')}</h3>
          <div className="flex flex-wrap gap-2">
            {currentUser.subjects.map((subject: string) => (
              <span key={subject} className="px-3 py-1 bg-brown-100 dark:bg-brown-700 text-brown-800 dark:text-brown-200 text-sm rounded-full">
                {subject}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Study Preferences */}
      <div className="glass-element p-6">
        <h3 className="text-lg font-semibold text-brown-900 dark:text-brown-100 mb-4">{t('profile.studyPreferences')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <h4 className="font-medium text-brown-900 dark:text-brown-100 mb-2">{t('common.level')}</h4>
            <p className="text-brown-700 dark:text-brown-300 capitalize">{currentUser?.level === 'advanced' ? t('profile.advanced') : currentUser?.level === 'intermediate' ? (t('profile.intermediate') || 'Intermediate') : currentUser?.level === 'beginner' ? (t('profile.beginner') || 'Beginner') : currentUser?.level}</p>
          </div>
          <div>
            <h4 className="font-medium text-brown-900 dark:text-brown-100 mb-2">{t('common.studyStyle')}</h4>
            <p className="text-brown-700 dark:text-brown-300 capitalize">{currentUser?.studyStyle === 'visual' ? t('profile.visual') : currentUser?.studyStyle === 'auditory' ? (t('profile.auditory') || 'Auditory') : currentUser?.studyStyle === 'kinesthetic' ? (t('profile.kinesthetic') || 'Kinesthetic') : currentUser?.studyStyle === 'reading' ? (t('profile.reading') || 'Reading/Writing') : currentUser?.studyStyle}</p>
          </div>
        </div>
      </div>

      {/* Experience & Interests */}
      {(currentUser?.experiences || (currentUser?.interests && currentUser.interests.length > 0)) && (
        <div className="glass-element p-6">
          <h3 className="text-lg font-semibold text-brown-900 dark:text-brown-100 mb-4">{t('profile.experienceInterests')}</h3>
          {currentUser?.experiences && (
            <div className="mb-4">
              <h4 className="font-medium text-brown-900 dark:text-brown-100 mb-2">{t('profile.experiences')}</h4>
              <p className="text-brown-700 dark:text-brown-300">{currentUser.experiences}</p>
            </div>
          )}
          {currentUser?.interests && currentUser.interests.length > 0 && (
            <div>
              <h4 className="font-medium text-brown-900 dark:text-brown-100 mb-2">{t('profile.interests')}</h4>
              <div className="flex flex-wrap gap-2">
                {currentUser.interests.map((interest: string, index: number) => (
                  <span key={index} className="px-3 py-1 bg-brown-100 dark:bg-brown-700 text-brown-800 dark:text-brown-200 text-sm rounded-full">
                    {interest}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Available Times */}
      {currentUser?.availableTimes && currentUser.availableTimes.length > 0 && (
        <div className="glass-element p-6">
          <h3 className="text-lg font-semibold text-brown-900 dark:text-brown-100 mb-4">{t('common.availableTimes')}</h3>
          <div className="space-y-2">
            {currentUser.availableTimes.map((time: TimeSlot, index: number) => {
              const fmt = (t: string) => {
                if (!t || !/^\d{2}:\d{2}$/.test(t)) return t;
                const [hh, mm] = String(t ?? '').split(':').map((n) => parseInt(n, 10));
                const ap = (hh >= 12) ? 'PM' : 'AM';
                const h12 = ((hh % 12) || 12);
                return `${String(h12).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${ap}`;
              };
              return (
                <div key={index} className="flex items-center space-x-2">
                  <Icon name="clock" className="h-4 w-4 text-brown-500 dark:text-brown-500" />
                  <span className="text-brown-700 dark:text-brown-300">
                    {time.day}: {fmt(time.startTime)} - {fmt(time.endTime)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfileSection;
