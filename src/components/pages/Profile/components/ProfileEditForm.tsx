import React from 'react';
import { AdvancedImage } from '@cloudinary/react';
import { Camera } from 'lucide-react';
import Icon from '../../../ui/Icon';
import { User as AppUser, TimeSlot } from '../../../../types';
import { EditForm, StudyLevel, StudyStyle } from '../types';
import TimeSlotEditor from './TimeSlotEditor';

interface ProfileEditFormProps {
  editForm: EditForm;
  setEditForm: React.Dispatch<React.SetStateAction<EditForm>>;
  currentUser: AppUser;
  photoPreview: string | null;
  buildAvatar: (publicId?: string | null) => ReturnType<import('@cloudinary/url-gen').Cloudinary['image']> | null;
  handlePhotoUpload: (event: React.ChangeEvent<HTMLInputElement>) => void;
  handleUsernameChange: (value: string) => void;
  usernameStatus: 'checking' | 'available' | 'taken' | '';
  usernameError: string;
  orderedCountryNames: { code: string; name: string; flag: string }[];
  handleAddTimeSlot: () => void;
  handleRemoveTimeSlot: (index: number) => void;
  handleTimeSlotChange: (index: number, field: keyof TimeSlot, value: string) => void;
  formError: string | null;
  t: (key: string) => string;
}

const ProfileEditForm: React.FC<ProfileEditFormProps> = ({
  editForm, setEditForm, currentUser, photoPreview, buildAvatar,
  handlePhotoUpload, handleUsernameChange, usernameStatus, usernameError,
  orderedCountryNames, handleAddTimeSlot, handleRemoveTimeSlot, handleTimeSlotChange,
  formError, t,
}) => (
    <div className="space-y-6">
      <div className="glass-element glass-themed rounded-2xl p-6">
        <h3 className="text-lg font-semibold text-brown-900 dark:text-brown-100 mb-6">{t('profile.editProfile')}</h3>

        {/* Photo Upload Section */}
        <div className="mb-6 text-center">
          <div className="w-32 h-32 bg-gradient-brown rounded-full flex items-center justify-center text-white text-4xl font-bold mx-auto mb-4 overflow-hidden">
            {(photoPreview || currentUser?.avatar || currentUser?.profileImage) ? (
              <img src={(photoPreview as string) || (currentUser?.avatar as string) || (currentUser?.profileImage as string)} alt="Profile" className="w-full h-full object-cover" />
            ) : (currentUser?.profileImagePublicId && import.meta.env.VITE_CLOUDINARY_CLOUD_NAME) ? (
              <AdvancedImage cldImg={buildAvatar(currentUser.profileImagePublicId) as NonNullable<ReturnType<typeof buildAvatar>>} className="w-full h-full object-cover" />
            ) : (
              currentUser?.nickname?.charAt(0) || currentUser?.name?.charAt(0) || '?'
            )}
          </div>
          <label className="glass-button relative overflow-hidden cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-brown-300 dark:border-brown-600 hover:border-brown-400 dark:hover:border-brown-500 transition-all focus-within:ring-2 focus-within:ring-brown-400">
            <span className="hover-bg"></span>
            <Camera className="h-4 w-4" />
            <span className="font-medium">{t('profile.changePhoto')}</span>
            <input
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />
          </label>
        </div>

        <div className="space-y-4">
          {/* Username field */}
          <div>
            <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
              {t('auth.username')}
            </label>
            <div className="relative">
              <input
                type="text"
                value={editForm.username}
                onChange={(e) => handleUsernameChange(e.target.value)}
                className={`w-full p-3 glass-input-modern rounded-lg focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100 ${usernameStatus === 'taken' ? 'border-red-500' :
                  usernameStatus === 'available' ? 'border-green-500' : ''
                  }`}
              />
              {usernameStatus === 'checking' && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  <div className="animate-spin h-5 w-5 border-2 border-brown-600 border-t-transparent rounded-full"></div>
                </div>
              )}
              {usernameStatus === 'available' && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  <Icon name="check" className="h-5 w-5 text-green-600" />
                </div>
              )}
              {usernameStatus === 'taken' && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  <Icon name="x" className="h-5 w-5 text-red-600" />
                </div>
              )}
            </div>
            {usernameError && (
              <p className="text-red-600 dark:text-red-400 text-sm mt-1">{usernameError}</p>
            )}
            {usernameStatus === 'available' && (
              <p className="text-green-600 dark:text-green-400 text-sm mt-1">Username is available!</p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
                {t('auth.nickname')}
              </label>
              <input
                type="text"
                value={editForm.nickname}
                onChange={(e) => setEditForm((prev: EditForm) => ({ ...prev, nickname: e.target.value }))}
                className="w-full p-3 glass-input-modern rounded-lg focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
                {t('profile.location')}
              </label>
              <input
                type="text"
                value={editForm.location as string}
                onChange={(e) => setEditForm((prev: EditForm) => ({ ...prev, location: e.target.value }))}
                className="w-full p-3 glass-input-modern rounded-lg focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
              {t('profile.bio')}
            </label>
            <textarea
              value={editForm.bio}
              onChange={(e) => setEditForm((prev: EditForm) => ({ ...prev, bio: e.target.value }))}
              rows={4}
              className="w-full p-3 glass-input-modern rounded-lg focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
                {t('profile.universitySchool')}
              </label>
              <input
                type="text"
                value={editForm.university}
                onChange={(e) => setEditForm((prev: EditForm) => ({ ...prev, university: e.target.value }))}
                className="w-full p-3 glass-input-modern rounded-lg focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
                {t('profile.major')}
              </label>
              <input
                type="text"
                value={editForm.major}
                onChange={(e) => setEditForm((prev: EditForm) => ({ ...prev, major: e.target.value }))}
                className="w-full p-3 glass-input-modern rounded-lg focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2 flex items-center gap-1.5">
                <Icon name="lock" className="h-3.5 w-3.5 text-brown-400" />
                {t('auth.phoneNumber') || 'Phone Number'}
              </label>
              <div className="p-3 glass-input-modern rounded-lg bg-white/40 dark:bg-brown-800/20 flex justify-between items-center border border-brown-200 dark:border-brown-700 min-h-[50px]">
                {currentUser?.phoneNumber ? (
                  <>
                    <div className="flex items-center gap-2 font-mono text-sm text-brown-900 dark:text-brown-100">
                      <span>{currentUser.phoneNumber}</span>
                      {currentUser?.isPhoneVerified && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-green-600 dark:text-green-400 font-medium px-1.5 py-0.5 bg-green-50 dark:bg-green-900/20 rounded-md border border-green-200 dark:border-green-800">
                          <Icon name="check" className="h-2.5 w-2.5" /> Verified
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-brown-500 flex items-center gap-1 whitespace-nowrap">
                      Change in Settings <Icon name="chevron-right" className="h-3 w-3" />
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-sm text-brown-400 dark:text-brown-500 italic">Not set</span>
                    <span className="text-xs text-brown-500 flex items-center gap-1 whitespace-nowrap">
                      Add in Settings <Icon name="chevron-right" className="h-3 w-3" />
                    </span>
                  </>
                )}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
                {t('profile.country')}
              </label>
              <div className="relative">
                <select
                  value={editForm.country}
                  onChange={(e) => setEditForm((prev: EditForm) => ({ ...prev, country: e.target.value }))}
                  className="w-full glass-select text-brown-900 dark:text-brown-100"
                >
                  <option value="">Select country</option>
                  {orderedCountryNames.map((c) => (
                    <option key={c.code} value={c.name}>{c.flag} {c.name}</option>
                  ))}
                </select>
                <Icon name="chevron-right" className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none transform rotate-90 text-brown-500 dark:text-brown-300" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2 flex items-center gap-1.5">
                <Icon name="lock" className="h-3.5 w-3.5 text-brown-400" />
                {t('profile.age')} / {t('profile.dobFormat') || 'Date of Birth'}
              </label>
              <div className="p-3 glass-input-modern rounded-lg bg-white/40 dark:bg-brown-800/20 flex justify-between items-center border border-brown-200 dark:border-brown-700 min-h-[50px]">
                {currentUser?.dateOfBirth ? (
                  <span className="text-sm text-brown-900 dark:text-brown-100">
                    {new Date(currentUser.dateOfBirth).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}
                  </span>
                ) : currentUser?.age ? (
                  <span className="text-sm text-brown-900 dark:text-brown-100">{currentUser.age} years old</span>
                ) : (
                  <span className="text-sm text-brown-400 dark:text-brown-500 italic">Not set</span>
                )}

                <span className="text-xs text-brown-500 flex items-center gap-1">
                  <Icon name="cog" className="h-3 w-3" /> Edit via Settings
                </span>
              </div>
              <p className="mt-1.5 text-xs text-brown-400 dark:text-brown-500 italic">
                Changing your birth date may affect matching and account features.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
                {t('profile.department')}
              </label>
              <input
                type="text"
                value={editForm.department}
                onChange={(e) => setEditForm((prev: EditForm) => ({ ...prev, department: e.target.value }))}
                className="w-full p-3 glass-input-modern rounded-lg focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
                {t('profile.academicYear')}
              </label>
              <input
                type="text"
                value={editForm.academicYear}
                onChange={(e) => setEditForm((prev: EditForm) => ({ ...prev, academicYear: e.target.value }))}
                className="w-full p-3 glass-input-modern rounded-lg focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
              {t('profile.expectedGraduationYear') || t('profile.expectedGraduation')}
            </label>
            <input
              type="number"
              min={1900}
              max={2100}
              step={1}
              value={editForm.expectedGraduation}
              onChange={(e) => setEditForm((prev: EditForm) => ({ ...prev, expectedGraduation: e.target.value }))}
              placeholder="YYYY"
              className="w-full p-3 glass-input-modern rounded-lg focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
              {t('profile.experiences')}
            </label>
            <textarea
              value={editForm.experiences}
              onChange={(e) => setEditForm((prev: EditForm) => ({ ...prev, experiences: e.target.value }))}
              rows={3}
              className="w-full p-3 glass-input-modern rounded-lg focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
              {t('common.subjects')} ({t('profile.commaSeparated')})
            </label>
            <input
              type="text"
              value={editForm.subjects}
              onChange={(e) => setEditForm((prev: EditForm) => ({ ...prev, subjects: e.target.value }))}
              className="w-full p-3 glass-input-modern rounded-lg focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
              {t('profile.interests')} ({t('profile.commaSeparated')})
            </label>
            <input
              type="text"
              value={editForm.interests}
              onChange={(e) => setEditForm((prev: EditForm) => ({ ...prev, interests: e.target.value }))}
              className="w-full p-3 glass-input-modern rounded-lg focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-brown-100"
            />
          </div>

          {/* Study Preferences */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
                {t('common.level')}
              </label>
              <select
                value={editForm.level}
                onChange={(e) => setEditForm((prev: EditForm) => ({ ...prev, level: e.target.value as StudyLevel }))}
                className="w-full glass-select text-brown-900 dark:text-brown-100"
              >
                <option value="beginner">{t('profile.beginner')}</option>
                <option value="intermediate">{t('profile.intermediate')}</option>
                <option value="advanced">{t('profile.advanced')}</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
                {t('common.studyStyle')}
              </label>
              <select
                value={editForm.studyStyle}
                onChange={(e) => setEditForm((prev: EditForm) => ({ ...prev, studyStyle: e.target.value as StudyStyle }))}
                className="w-full glass-select text-brown-900 dark:text-brown-100"
              >
                <option value="visual">{t('profile.visual')}</option>
                <option value="auditory">{t('profile.auditory')}</option>
                <option value="kinesthetic">{t('profile.kinesthetic')}</option>
                <option value="reading">{t('profile.reading')}</option>
              </select>
            </div>
          </div>

          {/* Available Times */}
          <TimeSlotEditor
            editForm={editForm}
            handleAddTimeSlot={handleAddTimeSlot}
            handleRemoveTimeSlot={handleRemoveTimeSlot}
            handleTimeSlotChange={handleTimeSlotChange}
            t={t}
          />
        </div>

        {/* Moved actions to header (top-right) while editing */}
        {formError && (
          <p className="mt-3 text-sm text-red-600 dark:text-red-400">{formError}</p>
        )}
      </div>
    </div>
);

export default ProfileEditForm;
