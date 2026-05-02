import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FaSpinner, FaExclamationTriangle } from 'react-icons/fa';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import MeetingRoom from './MeetingRoom';
import { dataService } from '../../services/dataService';

interface SessionData {
  _id: string;
  title: string;
  subject: string;
  description: string;
  startTime: string;
  duration: number;
  type: 'public' | 'partner' | 'private';
  creator: {
    _id: string;
    username: string;
    nickname: string;
    profileImage?: string;
  };
  participants: Array<{
    user: {
      _id: string;
      username: string;
      nickname: string;
      profileImage?: string;
    };
    joinedAt: string;
    leftAt?: string;
  }>;
  maxParticipants: number;
  isActive: boolean;
  roomId: string;
  status: 'scheduled' | 'active' | 'completed' | 'ended';
}

const SessionMeetingBridge: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useLanguage();
  
  const [sessionData, setSessionData] = useState<SessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    const loadSessionData = async () => {
      if (!sessionId) {
        setError('Invalid session ID');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null); // Clear any previous errors
        
        // Check if this is a demo session first
        if (sessionId.startsWith('demo-')) {
          const demoData = sessionStorage.getItem(`demo-session-${sessionId}`);
          if (demoData) {
            const session = JSON.parse(demoData);
            setSessionData(session);
            setLoading(false);
            return;
          } else {
            throw new Error('Demo session data not found. Please try creating a new test session.');
          }
        }
        
        const token = localStorage.getItem('token');
        if (!token) {
          throw new Error('Authentication required. Please log in again.');
        }

        const response = await fetch(`/api/sessions/${sessionId}`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });

        if (!response.ok) {
          if (response.status === 401) {
            // Clear invalid token and redirect to login
            localStorage.removeItem('token');
            throw new Error('Authentication required. Please log in again.');
          }
          if (response.status === 403) {
            throw new Error('You do not have permission to access this session.');
          }
          if (response.status === 404) {
            throw new Error('sessions.sessionNotFound');
          }
          
          const errorData = await response.json().catch(() => null);
          throw new Error(errorData?.error?.message || `Server error (${response.status}). Please try again.`);
        }

        const data = await response.json();
        if (!data.session && !data.title) {
          throw new Error('Invalid session data received from server.');
        }
        
        setSessionData(data.session || data);
      } catch (err) {
        console.error('Failed to load session:', err);
        const errorMessage = err instanceof Error ? err.message : 'Failed to load session. Please check your connection and try again.';
        setError(errorMessage);
      } finally {
        setLoading(false);
      }
    };

    loadSessionData();
  }, [sessionId]);

  const handleJoinSession = async () => {
    if (!sessionData || !user?.id) return;

    try {
      setJoining(true);
      setError(null); // Clear any previous errors
      
      // Handle demo sessions - skip API call
      if (sessionData._id.startsWith('demo-')) {
        // For demo sessions, just add user as participant and proceed
        setSessionData(prev => {
          if (!prev) return prev;
          const isAlreadyParticipant = prev.participants.some(
            p => p.user._id === user.id && !p.leftAt
          );
          
          if (!isAlreadyParticipant) {
            return {
              ...prev,
              participants: [
                ...prev.participants,
                {
                  user: {
                    _id: user.id,
                    username: user.username,
                    nickname: user.nickname,
                    profileImage: user.avatar
                  },
                  joinedAt: new Date().toISOString()
                }
              ]
            };
          }
          return prev;
        });
        setJoining(false);
        return;
      }
      
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('Authentication required. Please log in again.');
      }

      const success = await dataService.joinSession(sessionData._id);
      
      if (success) {
        // Update session data with current user as participant
        setSessionData(prev => {
          if (!prev) return prev;
          const isAlreadyParticipant = prev.participants.some(
            p => p.user._id === user.id && !p.leftAt
          );
          
          if (!isAlreadyParticipant) {
            return {
              ...prev,
              participants: [
                ...prev.participants,
                {
                  user: {
                    _id: user.id,
                    username: user.username,
                    nickname: user.nickname,
                    profileImage: user.avatar
                  },
                  joinedAt: new Date().toISOString()
                }
              ]
            };
          }
          return prev;
        });

        // Start session if not already active and user is host
        if (!sessionData.isActive && sessionData.creator._id === user.id) {
          try {
            const startResponse = await fetch(`/api/sessions/${sessionData._id}/start`, {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
              }
            });
            
            if (startResponse.ok) {
              // Update session to active
              setSessionData(prev => prev ? { ...prev, isActive: true } : prev);
              console.log('Session started successfully');
            } else {
              console.warn('Failed to start session, but continuing to join');
            }
          } catch (startError) {
            console.error('Failed to start session:', startError);
            // Don't fail the join operation if starting fails
          }
        }
      } else {
        throw new Error('Failed to join session. The session may be full or you may not have permission.');
      }
    } catch (err) {
      console.error('Failed to join session:', err);
      let errorMessage = 'Failed to join session. Please try again.';
      
      if (err instanceof Error) {
        if (err.message.includes('Authentication') || err.message.includes('Session expired')) {
          errorMessage = 'Session expired. Please log in again.';
        } else if (err.message.includes('full') || err.message.includes('permission')) {
          errorMessage = err.message;
        } else if (err.message.includes('not found')) {
          errorMessage = 'Session not found. It may have been cancelled or ended.';
        }
      }
      
      setError(errorMessage);
    } finally {
      setJoining(false);
    }
  };

  const handleLeave = () => {
    navigate('/sessions');
  };

  // Check if user is already a participant
  const isParticipant = sessionData?.participants.some(
    p => p.user._id === user?.id && !p.leftAt
  );

  const isHost = sessionData?.creator._id === user?.id;

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-900 via-purple-900 to-indigo-900 flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-black/20 backdrop-blur-xl border border-white/10 rounded-2xl p-8 text-center max-w-md w-full mx-4"
        >
          <div className="flex justify-center mb-4">
            <FaSpinner className="w-8 h-8 text-blue-400 animate-spin" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">
            {t('sessions.loadingSession') || 'Loading Session...'}
          </h2>
          <p className="text-gray-300">
            {t('sessions.preparingMeetingRoom') || 'Preparing your meeting room...'}
          </p>
        </motion.div>
      </div>
    );
  }

  // Error state
  if (error || !sessionData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-900 via-purple-900 to-indigo-900 flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-black/20 backdrop-blur-xl border border-red-500/20 rounded-2xl p-8 text-center max-w-md w-full mx-4"
        >
          <div className="flex justify-center mb-4">
            <FaExclamationTriangle className="w-8 h-8 text-red-400" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">
            {error === 'sessions.sessionNotFound' ? (t('sessions.sessionNotFound') || 'Session Not Found') : 'Error'}
          </h2>
          <p className="text-gray-300 mb-6">
            {error === 'sessions.sessionNotFound' ? 
              (t('sessions.sessionNotFoundDesc') || 'The session you\'re looking for could not be found.') :
              (error || 'An error occurred while loading the session.')}
          </p>
          <button
            onClick={() => navigate('/sessions')}
            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
          >
            {t('common.goBack') || 'Go Back'}
          </button>
        </motion.div>
      </div>
    );
  }

  // If user is not a participant, show join prompt
  if (!isParticipant && !isHost) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-900 via-purple-900 to-indigo-900 flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-black/20 backdrop-blur-xl border border-white/10 rounded-2xl p-8 text-center max-w-lg w-full mx-4"
        >
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-white mb-2">
              {sessionData.title}
            </h1>
            <div className="text-blue-400 font-medium mb-1">
              {sessionData.subject}
            </div>
            <div className="text-gray-300 text-sm">
              {t('sessions.hostedBy') || 'Hosted by'} {sessionData.creator.nickname}
            </div>
          </div>

          {sessionData.description && (
            <p className="text-gray-300 mb-6">
              {sessionData.description}
            </p>
          )}

          <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
            <div className="bg-white/5 rounded-lg p-3">
              <div className="text-gray-400">{t('sessions.duration') || 'Duration'}</div>
              <div className="text-white font-medium">
                {Math.floor(sessionData.duration / 60)}h {sessionData.duration % 60}m
              </div>
            </div>
            <div className="bg-white/5 rounded-lg p-3">
              <div className="text-gray-400">{t('sessions.participants') || 'Participants'}</div>
              <div className="text-white font-medium">
                {sessionData.participants.filter(p => !p.leftAt).length}/{sessionData.maxParticipants}
              </div>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => navigate('/sessions')}
              className="flex-1 px-6 py-3 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors"
            >
              {t('common.cancel') || 'Cancel'}
            </button>
            <button
              onClick={handleJoinSession}
              disabled={joining}
              className="flex-1 px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              {joining && <FaSpinner className="w-4 h-4 animate-spin" />}
              {joining ? (t('sessions.joining') || 'Joining...') : (t('sessions.joinSession') || 'Join Session')}
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  // If user is a participant or host, show the meeting room
  return (
    <MeetingRoom
      meetingId={sessionData.roomId || sessionData._id}
      sessionId={sessionData._id}
      sessionData={{
        title: sessionData.title,
        subject: sessionData.subject,
        description: sessionData.description,
        date: new Date(sessionData.startTime).toLocaleDateString(),
        time: new Date(sessionData.startTime).toLocaleTimeString(),
        duration: `${Math.floor(sessionData.duration / 60)}h ${sessionData.duration % 60}m`,
        type: sessionData.type,
        hostId: sessionData.creator._id,
        host: sessionData.creator,
        maxParticipants: sessionData.maxParticipants,
        participants: sessionData.participants,
        isActive: sessionData.isActive
      }}
      roomTitle={`${sessionData.title} - ${sessionData.subject}`}
      isHost={isHost}
      onLeave={handleLeave}
    />
  );
};

export default SessionMeetingBridge;
