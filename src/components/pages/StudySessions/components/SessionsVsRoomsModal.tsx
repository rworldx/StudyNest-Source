import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../../../ui/Icon';

interface SessionsVsRoomsModalProps {
  onClose: () => void;
  t: (key: string) => string;
}

export const SessionsVsRoomsModal: React.FC<SessionsVsRoomsModalProps> = ({ onClose, t }) => {
  // Block scrolling on body when modal is open
  useEffect(() => {
    const originalStyle = window.getComputedStyle(document.body).overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalStyle;
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-[9999] p-4 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div className="relative max-w-3xl w-full max-h-[85dvh] overflow-y-auto rounded-3xl border border-white/20 dark:border-white/10 bg-white dark:bg-brown-900/90 backdrop-blur-xl shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="svr_title" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="px-6 py-5 flex items-center justify-between border-b border-white/20 dark:border-white/10">
          <h2 id="svr_title" className="text-xl font-bold text-brown-900 dark:text-white">
            {t('sessions.sessionsVsRooms')}
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-brown-700 dark:text-brown-300 hover:bg-white/50 dark:hover:bg-white/10 transition-colors"
            aria-label="Close"
          >
            <Icon name="x" className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Sessions Card */}
            <div className="rounded-2xl p-5 bg-white/40 dark:bg-white/5 border border-white/30 dark:border-white/10">
              <div className="flex items-center mb-3">
                <Icon name="calendar" className="h-6 w-6 text-blue-600 mr-2" />
                <h3 className="font-semibold text-brown-900 dark:text-white text-lg">📚 {t('sessions.sessionsScheduled')}</h3>
              </div>
              <ul className="text-sm text-brown-700 dark:text-brown-300 space-y-2">
                <li>• {t('sessions.sessionsDesc1')}</li>
                <li>• {t('sessions.sessionsDesc2')}</li>
                <li>• {t('sessions.sessionsDesc3')}</li>
                <li>• {t('sessions.sessionsDesc4')}</li>
                <li>• {t('sessions.sessionsDesc5')}</li>
              </ul>
            </div>

            {/* Rooms Card */}
            <div className="rounded-2xl p-5 bg-white/40 dark:bg-white/5 border border-white/30 dark:border-white/10">
              <div className="flex items-center mb-3">
                <Icon name="video" className="h-6 w-6 text-green-600 mr-2" />
                <h3 className="font-semibold text-brown-900 dark:text-white text-lg">🏠 {t('sessions.roomsInstant')}</h3>
              </div>
              <ul className="text-sm text-brown-700 dark:text-brown-300 space-y-2">
                <li>• {t('sessions.roomsDesc1')}</li>
                <li>• {t('sessions.roomsDesc2')}</li>
                <li>• {t('sessions.roomsDesc3')}</li>
                <li>• {t('sessions.roomsDesc4')}</li>
                <li>• {t('sessions.roomsDesc5')}</li>
              </ul>
            </div>
          </div>

          {/* Close Button */}
          <div className="mt-6 text-center">
            <button
              onClick={onClose}
              className="px-6 py-2.5 rounded-xl bg-brown-700 text-white hover:bg-brown-800 transition-colors shadow-md"
            >
              {t('common.gotIt')}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
