import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../../../contexts/LanguageContext';
import { dataService } from '../../../../services/dataService';
import Icon from '../../../ui/Icon';
import { ModalShell } from '../../../common/ModalShell';

interface InviteToSessionModalProps {
  chatId: string;
  onClose: () => void;
}

const InviteToSessionModal: React.FC<InviteToSessionModalProps> = ({ chatId: _chatId, onClose }) => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<import('../../../../types').StudySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSession, setSelectedSession] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  // Fetch user's sessions
  useEffect(() => {
    let mounted = true;
    const fetchSessions = async () => {
      try {
        setLoading(true);
        const { sessions: userSessions } = await dataService.getSessions({ status: 'my' });
        // Filter for upcoming sessions only
        const upcomingSessions = userSessions.filter((session: import('../../../../types').StudySession) => {
          const startTime = new Date(session.scheduledFor || 0);
          return startTime > new Date();
        });
        if (mounted) setSessions(upcomingSessions || []);
      } catch (error) {
        console.error('Failed to fetch sessions:', error);
        if (mounted) setSessions([]);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchSessions();
    return () => { mounted = false; };
  }, []);

  const handleInvite = async () => {
    if (!selectedSession || !_chatId) return;

    try {
      setSending(true);
      const session = sessions.find(s => s.id === selectedSession);
      if (!session) return;

      // Create an invitation message in the chat using the standardized invite system
      await dataService.sendMessage(_chatId, '', 'system', 'invite', {
        kind: 'session',
        entityId: session.id,
        title: session.title,
        previewSubject: session.subject,
        previewSnippet: new Date(session.scheduledFor || 0).toLocaleString(language === 'ar' ? 'ar-OM' : 'en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        })
      });

      onClose();
    } catch (error) {
      console.error('Failed to send invitation:', error);
      alert(t('common.error') || 'Failed to send invitation');
    } finally {
      setSending(false);
    }
  };

  return (
    <ModalShell
      isOpen={true}
      onClose={onClose}
      title={t('sessions.inviteToSession') || 'Invite to Study Session'}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-6">
        <p className="text-brown-600 dark:text-brown-400 font-medium">
          {t('messages.selectSessionToInvite') || 'Select a study session to invite this contact to join.'}
        </p>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-12">
            <div className="w-10 h-10 border-4 border-brown-200 dark:border-brown-700 border-t-brown-600 dark:border-t-brown-400 rounded-full animate-spin mb-4"></div>
            <span className="text-sm font-bold text-brown-500">{t('common.loading')}</span>
          </div>
        ) : sessions.length === 0 ? (
          <div className="text-center py-10 bg-white/40 dark:bg-white/5 rounded-3xl border border-white/20 dark:border-white/10">
            <div className="w-20 h-20 bg-brown-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
              <Icon name="calendar" className="h-10 w-10 text-brown-600 dark:text-brown-400" />
            </div>
            <h3 className="text-lg font-black text-brown-900 dark:text-white mb-2">
              {t('sessions.noUpcomingSessions') || 'No Upcoming Sessions'}
            </h3>
            <p className="text-sm text-brown-600 dark:text-brown-300 font-medium mb-8 max-w-xs mx-auto">
              {t('sessions.createSessionBrief') || 'You need to create a study session before you can invite others.'}
            </p>
            <button
              onClick={() => {
                onClose();
                navigate('/dashboard?tab=study-sessions&create=true');
              }}
              className="px-8 py-3.5 bg-gradient-to-r from-brown-600 to-brown-700 text-white rounded-2xl font-bold transition-all shadow-xl shadow-brown-600/20 active:scale-95"
            >
              📚 {t('sessions.createSession') || 'Create Session'}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 max-h-[50vh] overflow-y-auto pr-2 custom-scrollbar">
              {sessions.map((session) => (
                <button
                  key={session.id}
                  onClick={() => setSelectedSession(session.id)}
                  className={`w-full p-5 rounded-[2rem] border-2 transition-all text-left flex items-center gap-4 group ${selectedSession === session.id
                    ? 'border-brown-600 bg-brown-500/5 dark:bg-brown-500/10'
                    : 'border-white/20 dark:border-white/10 bg-white/40 dark:bg-white/5 hover:bg-white/60 dark:hover:bg-white/10'
                    }`}
                >
                  <div className={`p-4 rounded-2xl flex-shrink-0 transition-transform group-hover:scale-110 ${selectedSession === session.id ? 'bg-brown-600 text-white' : 'bg-brown-100 dark:bg-brown-800 text-brown-600 dark:text-brown-400'}`}>
                    <Icon name="book-open" className="h-6 w-6" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-black text-brown-900 dark:text-white mb-1 truncate">
                      {session.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="px-2 py-0.5 rounded-full bg-brown-500/10 text-brown-600 dark:text-brown-400 text-[10px] font-bold uppercase tracking-widest">
                        {session.subject}
                      </span>
                      <span className="text-[10px] font-bold text-brown-400 dark:text-brown-500 uppercase tracking-widest flex items-center gap-1">
                        <Icon name="calendar" className="h-3 w-3" />
                        {new Date(session.scheduledFor || 0).toLocaleDateString()}
                      </span>
                      <span className="text-[10px] font-bold text-brown-400 dark:text-brown-500 uppercase tracking-widest flex items-center gap-1">
                        <Icon name="clock" className="h-3 w-3" />
                        {new Date(session.scheduledFor || 0).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })}
                      </span>
                    </div>
                  </div>
                  <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center transition-all ${selectedSession === session.id ? 'bg-brown-600 border-brown-600' : 'border-brown-200 dark:border-brown-700'}`}>
                    {selectedSession === session.id && <Icon name="check" className="h-5 w-5 text-white" />}
                  </div>
                </button>
              ))}
            </div>

            <div className="flex gap-3 pt-4">
              <button
                onClick={onClose}
                className="flex-1 py-4 px-4 rounded-2xl border-2 border-brown-100 dark:border-brown-800 text-brown-700 dark:text-brown-300 font-bold hover:bg-brown-50 dark:hover:bg-brown-800 transition-all active:scale-95"
              >
                {t('common.cancel')}
              </button>
              <button
                onClick={handleInvite}
                disabled={!selectedSession || sending}
                className="flex-[1.5] py-4 px-4 rounded-2xl bg-gradient-to-r from-brown-600 to-brown-700 disabled:opacity-50 disabled:translate-y-0 text-white font-black text-lg transition-all shadow-xl shadow-brown-600/25 hover:shadow-brown-600/40 active:scale-95 flex items-center justify-center gap-3"
              >
                {sending ? (
                  <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : (
                  <>
                    <Icon name="paper-plane" className="h-6 w-6" />
                    {t('sessions.sendInvite') || 'Send Invitation'}
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
};

export default InviteToSessionModal;
