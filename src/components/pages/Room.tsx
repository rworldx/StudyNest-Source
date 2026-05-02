import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import MeetingRoom from '../meeting/MeetingRoom';
import SEO from '../common/SEO';
import { useLanguage } from '../../contexts/LanguageContext';

const Room: React.FC = () => {
  const { meetingId } = useParams<{ meetingId: string }>();
  const navigate = useNavigate();
  const { t } = useLanguage();

  const handleLeave = () => {
    navigate('/dashboard');
  };

  if (!meetingId || meetingId === 'undefined') {
    return (
      <div className="flex items-center justify-center h-screen bg-black text-white p-4">
        <div className="text-center max-w-sm">
          <div className="w-16 h-16 bg-red-500/10 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <svg className="w-8 h-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m0 0v2m0-2h2m-2 0H10m11 3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold mb-2">{t('meeting.accessDenied') || 'Access Denied'}</h2>
          <p className="text-white/60 mb-8">{t('meeting.unauthorizedText') || 'Invalid meeting link or session expired.'}</p>
          <button
            onClick={() => navigate('/dashboard')}
            className="w-full py-4 bg-white/10 hover:bg-white/20 rounded-xl transition-all font-semibold"
          >
            {t('common.goBack') || 'Go Back'}
          </button>
        </div>
      </div>
    );
  }

  // Use the REAL MeetingRoom component
  return (
    <>
      <SEO title={`Study Room ${meetingId.slice(-8)}`} />
      <MeetingRoom
        meetingId={meetingId}
        roomTitle={`Room ${meetingId.slice(-8)}`}
        isInstant={true}
        onLeave={handleLeave}
      />
    </>
  );
};

export default Room;