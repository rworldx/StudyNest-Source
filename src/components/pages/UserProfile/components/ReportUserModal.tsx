import React from 'react';
import Icon from '../../../ui/Icon';

interface ReportUserModalProps {
  reportReason: string;
  setReportReason: (v: string) => void;
  reportDetails: string;
  setReportDetails: (v: string) => void;
  setShowReportModal: (v: boolean) => void;
  t: (key: string) => string;
}

const ReportUserModal: React.FC<ReportUserModalProps> = ({
  reportReason,
  setReportReason,
  reportDetails,
  setReportDetails,
  setShowReportModal,
  t,
}) => (
  <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
    <div className="bg-white dark:bg-brown-900 rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
      <div className="flex items-center justify-between p-4 border-b border-brown-100 dark:border-brown-800">
        <h3 className="text-lg font-bold text-brown-900 dark:text-white flex items-center gap-2">
          <Icon name="flag" className="h-5 w-5 text-red-500" />
          {t('profile.reportUser') || 'Report User'}
        </h3>
        <button
          onClick={() => setShowReportModal(false)}
          className="text-brown-500 hover:text-brown-700 dark:text-brown-400 dark:hover:text-brown-200"
        >
          <Icon name="x" className="h-5 w-5" />
        </button>
      </div>
      <div className="p-4">
        <p className="text-sm text-brown-600 dark:text-brown-400 mb-4">
          {t('profile.reportInfo') || 'Please let us know why you are reporting this user. Your report will be kept confidential.'}
        </p>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-1">
              {t('profile.reportReason') || 'Reason'}
            </label>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full rounded-lg border-brown-300 dark:border-brown-600 bg-white dark:bg-brown-800 text-brown-900 dark:text-white shadow-sm focus:border-brown-500 focus:ring-brown-500 p-2 border"
            >
              <option value="">{t('profile.reportReasonSelect') || 'Select a reason'}</option>
              <option value="spam">{t('profile.reportReasonSpam') || 'Spam or excessive messaging'}</option>
              <option value="harassment">{t('profile.reportReasonHarassment') || 'Harassment or bullying'}</option>
              <option value="inappropriate">{t('profile.reportReasonInappropriate') || 'Inappropriate profile content'}</option>
              <option value="fake_account">{t('profile.reportReasonFake') || 'Fake account or impersonation'}</option>
              <option value="other">{t('profile.reportReasonOther') || 'Other'}</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-1">
              {t('profile.reportDetails') || 'Details (Optional)'}
            </label>
            <textarea
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              rows={4}
              className="w-full rounded-lg border-brown-300 dark:border-brown-600 bg-white dark:bg-brown-800 text-brown-900 dark:text-white shadow-sm focus:border-brown-500 focus:ring-brown-500 p-2 border resize-none"
              placeholder={t('profile.reportContext') || 'Provide any additional context...'}
            />
          </div>
        </div>
      </div>
      <div className="p-4 border-t border-brown-100 dark:border-brown-800 flex justify-end gap-3 bg-brown-50 dark:bg-brown-800/50">
        <button
          onClick={() => setShowReportModal(false)}
          className="px-4 py-2 text-sm font-medium text-brown-700 dark:text-brown-300 hover:bg-brown-200 dark:hover:bg-brown-700 rounded-lg transition-colors"
        >
          {t('common.cancel') || 'Cancel'}
        </button>
        <button
          onClick={() => {
            setTimeout(() => {
              setShowReportModal(false);
              setReportReason('');
              setReportDetails('');
            }, 500);
          }}
          disabled={!reportReason}
          className="px-4 py-2 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {t('common.submit') || 'Submit'}
        </button>
      </div>
    </div>
  </div>
);

export default ReportUserModal;
