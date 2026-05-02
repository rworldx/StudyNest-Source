import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { apiService } from '../../services/api';
import Icon from '../ui/Icon';
import SessionDetailsModal from '../common/SessionLandingModal';
import { PageSkeleton } from '../common/Skeletons';
import { tSafe } from '../../utils/i18nSafe';
import { StudySession } from '../../types';

const SessionLanding: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const { user, isLoading: authLoading } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [session, setSession] = useState<StudySession | null>(null);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [exists, setExists] = useState(true);
  const modalOpenedRef = useRef(false);

  useEffect(() => {
    const fetchSessionData = async () => {
      if (!sessionId) return;
      setLoading(true);
      try {
        let data;
        if (user) {
          // Logged in: fetch full session
          const response = await apiService.getSessionById(sessionId);
          data = response.session || response.data || response;
        } else {
          // Guest: fetch preview
          const response = await apiService.get(`/sessions/${sessionId}/preview`) as { exists: boolean; session: StudySession };
          if (response && response.exists) {
            data = response.session;
          } else {
            setExists(false);
          }
        }
        
        if (data) {
          setSession(data as StudySession);
          // Auto-open modal once data is ready, but only once
          if (!modalOpenedRef.current) {
            setIsModalOpen(true);
            modalOpenedRef.current = true;
          }
        } else {
          setExists(false);
        }
      } catch (error) {
        console.error('Session fetch error:', error);
        setExists(false);
      } finally {
        setLoading(false);
      }
    };

    if (!authLoading) {
      fetchSessionData();
    }
  }, [sessionId, user, authLoading]);

  const handleClose = () => {
    setIsModalOpen(false);
    // When modal closes on landing page, redirect to dashboard or previous page
    if (window.history.length > 2) { // 2 because of the landing page itself
      navigate(-1);
    } else {
      navigate('/dashboard?tab=sessions');
    }
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen bg-[var(--surface)] flex items-center justify-center p-8">
        <div className="w-full max-w-lg">
          <PageSkeleton rows={4} />
        </div>
      </div>
    );
  }

  if (!exists) {
    return (
      <div className="min-h-screen bg-[#0f1113] relative overflow-hidden flex flex-col items-center justify-center p-8 text-center">
        {/* Background glow */}
        <div className="absolute top-[-20%] right-[-20%] w-[50%] h-[50%] bg-red-500/10 rounded-full blur-[120px]" />
        
        <div className="relative z-10 max-w-sm w-full glass-card p-10 rounded-[2.5rem] border border-white/5 shadow-2xl">
          <div className="w-20 h-20 bg-gradient-to-br from-red-500/20 to-brown-500/20 rounded-3xl flex items-center justify-center mb-8 mx-auto -rotate-12 ring-1 ring-white/10 shadow-lg">
            <Icon name="x" className="w-10 h-10 text-red-500" />
          </div>
          <h1 className="text-3xl font-black text-white mb-3 tracking-tight">
            {tSafe(t, 'deeplink.notFound', 'Not Found')}
          </h1>
          <p className="text-gray-400 mb-10 text-sm leading-relaxed">
            {tSafe(t, 'deeplink.notFoundDesc', 'This study session has either finished or was cancelled by the host.')}
          </p>
          
          <button 
            onClick={() => navigate('/dashboard')}
            className="w-full px-8 py-4 bg-white/10 hover:bg-white/20 text-white rounded-2xl font-bold transition-all border border-white/10"
          >
            {tSafe(t, 'common.backToDashboard', 'Back to Dashboard')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--surface)]">
      {/* Background/Backdrop while modal is loading/open */}
      <div className="fixed inset-0 bg-gradient-to-br from-brown-500/10 via-transparent to-pink-500/10 pointer-events-none" />
      
      {session && (
        <SessionDetailsModal 
          session={session}
          isOpen={isModalOpen}
          onClose={handleClose}
        />
      )}
    </div>
  );
};

export default SessionLanding;
