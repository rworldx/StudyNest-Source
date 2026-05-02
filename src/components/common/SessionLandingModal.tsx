import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useToast } from '../../contexts/ToastContext';
import apiService from '../../services/api';
import { Calendar, Clock, Users, User, Shield, LogIn, CheckCircle, Play } from 'lucide-react';
import Icon from '../ui/Icon';
import UniversalShareModal from './UniversalShareModal';
import { ModalShell } from './ModalShell';

interface SessionDetailsModalProps {
  session: import('../../types').StudySession; // Can be full session or preview
  isOpen: boolean;
  onClose: () => void;
}

const SessionDetailsModal: React.FC<SessionDetailsModalProps> = ({ session, isOpen, onClose }) => {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [isJoining, setIsJoining] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  if (!isOpen || !session) return null;

  const isOwner = user && session.creator && ((session.creator as { id: string }).id === user.id || (session.creator as unknown as string) === user.id);
  const isParticipant = user && Array.isArray(session.participants) && 
    session.participants.some((p: import('../../types').SessionParticipant) => (typeof p.user === 'object' ? p.user.id : p.user) === user.id);

  const startAt = new Date(session.scheduledFor || 0);
  const duration = session.durationMinutes || 60;
  const endAt = new Date(startAt.getTime() + duration * 60000);
  const now = new Date();

  const isPast = now > endAt;
  const isActive = now >= startAt && now <= endAt;
  const isUpcoming = now < startAt;

  const handleAction = async () => {
    if (!user) {
      // Security: returnTo logic
      const returnTo = encodeURIComponent(window.location.pathname);
      navigate(`/login?returnTo=${returnTo}`);
      return;
    }

    if (isPast) return;

    if (isActive || isUpcoming) {
      setIsJoining(true);
      try {
        if (!isParticipant && !isOwner) {
          await apiService.joinSession((session.id || session._id) as string);
          showToast({ message: t('sessions.joinedSuccess'), type: 'success' });
        }
        
        if (isActive) {
          navigate(`/sessions/${session.id || session._id}/room`);
        }
      } catch {
        showToast({ message: t('sessions.joinFailed'), type: 'error' });
      } finally {
        setIsJoining(false);
      }
    }
  };

  const getStatusBadge = () => {
    if (isPast) return <span className="px-2 py-1 bg-gray-500/20 text-gray-400 rounded-full text-xs font-medium border border-gray-500/30">{t('sessions.past')}</span>;
    if (isActive) return <span className="px-2 py-1 bg-green-500/20 text-green-400 rounded-full text-xs font-medium border border-green-500/30 animate-pulse">{t('sessions.active')}</span>;
    return <span className="px-2 py-1 bg-blue-500/20 text-blue-400 rounded-full text-xs font-medium border border-blue-500/30">{t('sessions.upcoming')}</span>;
  };

  return (
    <>
      <ModalShell
        isOpen={isOpen}
        onClose={onClose}
        title={session.title}
        maxWidth="max-w-lg"
        paddingClass="p-0"
      >
        <div className="relative overflow-hidden rounded-t-[inherit]">
          {/* Header Image/Pattern */}
          <div className="h-32 bg-gradient-to-br from-indigo-600/30 via-purple-600/20 to-pink-600/30 relative overflow-hidden">
            <div className="absolute top-4 right-4 flex gap-2">
              <button 
                onClick={() => setIsShareModalOpen(true)}
                className="p-2 bg-black/20 hover:bg-black/40 rounded-full transition-colors backdrop-blur-md border border-white/10"
                title={t('share.title') || 'Share'}
              >
                <Icon name="share" className="w-5 h-5 text-white" />
              </button>
            </div>
            
            <div className="absolute -bottom-10 left-6 p-4 bg-white dark:bg-brown-800 border-4 border-white dark:border-brown-900 rounded-2xl shadow-xl transition-transform hover:scale-110">
               {session.type === 'public' ? (
                 <Users className="w-8 h-8 text-blue-500" />
               ) : (
                 <Shield className="w-8 h-8 text-amber-500" />
               )}
            </div>
          </div>

          <div className="pt-14 px-6 sm:px-8 pb-8">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h2 className="text-2xl font-bold text-brown-900 dark:text-white mb-1 leading-tight">{session.title}</h2>
                <p className="text-indigo-600 dark:text-indigo-400 font-bold text-xs uppercase tracking-widest">{session.subject}</p>
              </div>
              {getStatusBadge()}
            </div>

            <p className="text-brown-600 dark:text-white/60 text-sm leading-relaxed mb-8 font-medium">
              {session.description || t('sessions.noDescription')}
            </p>

            <div className="grid grid-cols-2 gap-3 mb-8">
              <div className="flex items-center gap-3 p-3.5 bg-brown-50 dark:bg-white/5 rounded-2xl border border-brown-100 dark:border-white/5 group hover:border-indigo-500/30 transition-all font-inter">
                <Calendar className="w-5 h-5 text-brown-400 dark:text-white/40 group-hover:text-indigo-500" />
                <div>
                  <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-brown-400 dark:text-white/30 mb-0.5">{t('common.date')}</p>
                  <p className="text-sm text-brown-900 dark:text-white font-bold">{startAt.toLocaleDateString(language === 'ar' ? 'ar-EG' : 'en-US', { day: 'numeric', month: 'short' })}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3.5 bg-brown-50 dark:bg-white/5 rounded-2xl border border-brown-100 dark:border-white/5 group hover:border-indigo-500/30 transition-all font-inter">
                <Clock className="w-5 h-5 text-brown-400 dark:text-white/40 group-hover:text-indigo-500" />
                <div>
                  <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-brown-400 dark:text-white/30 mb-0.5">{t('common.time')}</p>
                  <p className="text-sm text-brown-900 dark:text-white font-bold">{startAt.toLocaleTimeString(language === 'ar' ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' })}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3.5 bg-brown-50 dark:bg-white/5 rounded-2xl border border-brown-100 dark:border-white/5 group hover:border-indigo-500/30 transition-all font-inter">
                <Users className="w-5 h-5 text-brown-400 dark:text-white/40 group-hover:text-indigo-500" />
                <div>
                  <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-brown-400 dark:text-white/30 mb-0.5">{t('sessions.participants')}</p>
                  <p className="text-sm text-brown-900 dark:text-white font-bold">{(session.participants?.length || 0)} / {session.maxParticipants || 50}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3.5 bg-brown-50 dark:bg-white/5 rounded-2xl border border-brown-100 dark:border-white/5 group hover:border-indigo-500/30 transition-all font-inter">
                <User className="w-5 h-5 text-brown-400 dark:text-white/40 group-hover:text-indigo-500" />
                <div>
                  <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-brown-400 dark:text-white/30 mb-0.5">{t('sessions.host')}</p>
                  <p className="text-sm text-brown-900 dark:text-white font-bold truncate">{session.host?.name || t('common.unknown')}</p>
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={handleAction}
                disabled={isPast || isJoining}
                className={`flex-[2] flex items-center justify-center gap-2.5 py-4 px-6 rounded-2xl font-bold transition-all duration-200 ${
                  isPast 
                    ? 'bg-brown-100 dark:bg-white/5 text-brown-400 dark:text-white/20 cursor-not-allowed'
                    : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 active:scale-95'
                }`}
              >
                {!user ? (
                  <>
                    <LogIn className="w-5 h-5" />
                    {t('deeplink.loginToContinue')}
                  </>
                ) : isPast ? (
                  t('sessions.finished')
                ) : isJoining ? (
                  <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin" />
                ) : isActive ? (
                  <>
                    <Play className="w-5 h-5 fill-current" />
                    {t('sessions.join')}
                  </>
                ) : isParticipant || isOwner ? (
                  <>
                    <CheckCircle className="w-5 h-5" />
                    {t('sessions.registered')}
                  </>
                ) : (
                  t('sessions.register')
                )}
              </button>
              
              <button
                onClick={onClose}
                className="flex-1 py-4 px-6 bg-white dark:bg-brown-800 text-brown-600 dark:text-brown-300 font-bold rounded-2xl transition-all border-2 border-brown-100 dark:border-brown-700 hover:bg-brown-50 dark:hover:bg-brown-700 active:scale-95"
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      </ModalShell>

      <UniversalShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        itemType="session"
        itemData={{
          id: (session.id || session._id) as string,
          title: session.title,
          contentSnippet: session.description
        }}
      />
    </>
  );
};

export default SessionDetailsModal;
