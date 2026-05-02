import React from 'react';
import Icon from '../../ui/Icon';
import type { IconName } from '../../ui/Icon';
import { useOnboardingForm } from './hooks/useOnboardingForm';
import StepIdentity from './components/StepIdentity';
import StepPreferences from './components/StepPreferences';
import StepProfile from './components/StepProfile';

const Onboarding: React.FC = () => {
  const form = useOnboardingForm();

  return (
    <div className="auth-page min-h-screen bg-gradient-warm dark:bg-gradient-to-br dark:from-brown-900 dark:via-silver-900 dark:to-brown-800 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Ambient Background Blobs */}
      <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full bg-brown-300/20 dark:bg-brown-600/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-15%] right-[-10%] w-[400px] h-[400px] rounded-full bg-amber-200/20 dark:bg-amber-700/10 blur-[100px] pointer-events-none" />
      <div className="absolute top-[40%] left-[60%] w-[300px] h-[300px] rounded-full bg-rose-200/15 dark:bg-rose-800/8 blur-[80px] pointer-events-none" />

      {/* Page Particles (Outside) */}
      <div className="auth-edu-particles" aria-hidden="true">
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487z" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4.26 10.147a60.436 60.436 0 00-.491 6.347A48.627 48.627 0 0112 20.904a48.627 48.627 0 018.232-4.41 60.46 60.46 0 00-.491-6.347m-15.482 0a50.57 50.57 0 00-2.658-.813A59.905 59.905 0 0112 3.493a59.902 59.902 0 0110.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.697 50.697 0 0112 13.489a50.702 50.702 0 017.74-3.342M6.75 15v-3.75m0 0l6-2.25m-6 2.25l6 2.25" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 18v-5.25m0 0a6.01 6.01 0 001.5-.189m-1.5.189a6.01 6.01 0 01-1.5-.189m3.75 7.478a12.06 12.06 0 01-4.5 0m3.75 2.383a14.406 14.406 0 01-3 0M14.25 18v-.192c0-.983.658-1.823 1.508-2.316a7.5 7.5 0 10-7.517 0c.85.493 1.509 1.333 1.509 2.316V18" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="3" /><path d="M12 2v4m0 12v4M2 12h4m12 0h4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 3l18 18M3 21h18L3 3z" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="4" y="2" width="16" height="20" rx="2" /><path d="M8 6h8M8 10h8M8 14h4" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714a2.25 2.25 0 00.659 1.591L19 14.5m-4.75-11.396c.251.023.501.05.75.082M5 14.5l-1.456 1.455a1.5 1.5 0 001.06 2.545h14.793a1.5 1.5 0 001.06-2.545L19 14.5" /></svg></span>
            {/* New 8 icons for fuller background */}
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V10.332A48.315 48.315 0 0012 9.75c-2.551 0-5.056.2-7.5.582V21M3 21h18M12 6.75h.008v.008H12V6.75z" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M15.362 5.214A8.252 8.252 0 0112 21 8.25 8.25 0 016.038 7.048 8.287 8.287 0 009 9.6a8.983 8.983 0 013.361-6.867 8.21 8.21 0 003 2.48z" /><path strokeLinecap="round" strokeLinejoin="round" d="M12 18a3.75 3.75 0 00.495-7.467 5.99 5.99 0 00-1.925 3.546 5.974 5.974 0 01-2.133-1A3.75 3.75 0 0012 18z" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5M9 11.25v1.5M12 9v3.75m3-6v6" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714a2.25 2.25 0 00.659 1.591L19 14.5m-4.75-11.396c.251.023.501.05.75.082M5 14.5l-1.456 1.455a1.5 1.5 0 001.06 2.545h14.793a1.5 1.5 0 001.06-2.545L19 14.5" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6a7.5 7.5 0 107.5 7.5h-7.5V6z" /><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 10.5H21A7.5 7.5 0 0013.5 3v7.5z" /></svg></span>
      </div>

      <div className="auth-card-layer max-w-2xl w-full relative z-10">
        {/* iOS Glass Card */}
        <div className="landing-glass-card-static rounded-[28px] overflow-hidden">
          <div className="auth-content">
            {/* Top Gradient Accent */}
            <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-brown-400/60 via-amber-400/80 to-brown-500/60" />

            {/* Step Indicator */}
            <div className="px-8 pt-8 pb-4">
              <div className="flex items-center justify-between relative">
                <div className="absolute top-5 left-[10%] right-[10%] h-[2px] bg-brown-200/40 dark:bg-white/[0.06] rounded-full" />
                <div
                  className="absolute top-5 left-[10%] h-[2px] bg-gradient-to-r from-brown-500 to-amber-500 rounded-full transition-all duration-700 ease-out"
                  style={{ width: `${((form.currentStep - 1) / (form.STEPS.length - 1)) * 80}%` }}
                />
                {form.STEPS.map((step) => (
                  <div key={step.id} className="flex flex-col items-center gap-2 relative z-10">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-500
                      ${form.currentStep >= step.id
                        ? 'bg-gradient-to-br from-brown-500 to-amber-600 text-white shadow-lg shadow-brown-500/30'
                        : 'bg-white/50 dark:bg-white/[0.05] border-[0.5px] border-brown-200/30 dark:border-white/[0.06] text-brown-300 dark:text-brown-600'
                      }`}>
                      {form.currentStep > step.id
                        ? <Icon name="check" className="h-5 w-5" />
                        : <Icon name={step.icon as IconName} className="h-4 w-4" />}
                    </div>
                    <span className={`text-[11px] font-semibold tracking-wider uppercase transition-all duration-300
                      ${form.currentStep >= step.id ? 'text-brown-700 dark:text-brown-200' : 'text-brown-400/60 dark:text-brown-600'}`}>
                      {step.title}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Step Header */}
            <div className="text-center px-8 pb-2">
              <h2 className="text-xl font-bold text-brown-900/90 dark:text-white/90">
                {form.STEPS[form.currentStep - 1]?.subtitle}
              </h2>
              <p className="text-[13px] text-brown-500/80 dark:text-brown-400/60 mt-1">
                {form.t('common.step') || 'Step'} {form.currentStep} {form.t('common.of') || 'of'} {form.STEPS.length}
              </p>
            </div>

            {/* Error Banner */}
            {form.error && (
              <div className="mx-8 mb-2 p-4 rounded-2xl bg-red-50/80 dark:bg-red-900/20 border-[0.5px] border-red-200/60 dark:border-red-700/30 text-red-600 dark:text-red-400 text-[14px] backdrop-blur-lg">
                {form.error}
              </div>
            )}

            {/* Content Area */}
            <div className="px-8 py-4 min-h-[380px]">
              {form.currentStep === 1 && (
                <StepIdentity
                  data={form.data}
                  handleUsernameChange={form.handleUsernameChange}
                  usernameStatus={form.usernameStatus}
                  usernameError={form.usernameError}
                  daysInMonth={form.daysInMonth}
                  setData={form.setData}
                  t={form.t}
                />
              )}
              {form.currentStep === 2 && (
                <StepPreferences
                  data={form.data}
                  setData={form.setData}
                  customSubjectInput={form.customSubjectInput}
                  setCustomSubjectInput={form.setCustomSubjectInput}
                  addCustomSubject={form.addCustomSubject}
                  removeCustomSubject={form.removeCustomSubject}
                  toggleArrayItem={form.toggleArrayItem}
                  t={form.t}
                />
              )}
              {form.currentStep === 3 && (
                <StepProfile
                  data={form.data}
                  setData={form.setData}
                  interestInput={form.interestInput}
                  setInterestInput={form.setInterestInput}
                  addInterest={form.addInterest}
                  addTimeSlot={form.addTimeSlot}
                  removeTimeSlot={form.removeTimeSlot}
                  updateTimeSlot={form.updateTimeSlot}
                  handlePhotoUpload={form.handlePhotoUpload}
                  photoPreview={form.photoPreview}
                  t={form.t}
                />
              )}
            </div>

            {/* Bottom Navigation */}
            <div className="px-8 pb-8 pt-4">
              <div className="flex items-center justify-between gap-4">
                <button
                  onClick={form.handleBack}
                  disabled={form.currentStep === 1 || form.isSubmitting}
                  className={`px-5 py-3 rounded-2xl text-[14px] font-semibold transition-all duration-300
                    ${form.currentStep === 1
                      ? 'opacity-0 pointer-events-none w-0 px-0'
                      : 'text-brown-600 dark:text-brown-400 hover:bg-brown-100/60 dark:hover:bg-white/[0.06] active:scale-[0.97]'
                    }`}
                >
                  {form.t('common.back') || 'Back'}
                </button>

                <div className="flex items-center gap-3">
                  <button
                    onClick={form.currentStep === 3 ? form.handleComplete : form.handleNext}
                    disabled={!form.canProceed || form.isSubmitting}
                    className="px-8 py-3.5 rounded-2xl text-[14px] font-bold transition-all duration-300
                      bg-gradient-to-r from-brown-600 to-amber-600
                      text-white shadow-lg shadow-brown-600/25
                      hover:shadow-xl hover:shadow-brown-600/30 hover:scale-[1.02]
                      active:scale-[0.98]
                      disabled:opacity-40 disabled:shadow-none disabled:scale-100 disabled:cursor-not-allowed
                      flex items-center gap-2"
                  >
                    {form.isSubmitting ? (
                      <div className="flex items-center gap-2">
                        <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/30 border-t-white" />
                        <span>{form.t('common.processing') || 'Processing...'}</span>
                      </div>
                    ) : (
                      <>
                        <span>{form.currentStep === 3 ? (form.t('onboarding.complete') || 'Finish') : (form.t('common.next') || 'Next')}</span>
                        <Icon name="chevron-right" className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

        <p className="text-center text-[11px] text-brown-400/50 dark:text-brown-600/50 mt-5 font-medium tracking-wider">
          StudyNest
        </p>
      </div>
  );
};

export default Onboarding;
