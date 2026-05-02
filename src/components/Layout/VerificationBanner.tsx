import React from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import Icon from '../ui/Icon';
import { useNavigate, useLocation } from 'react-router-dom';
import { useRestrictedAction } from '@/hooks/useRestrictedAction';

interface VerificationBannerProps {
    className?: string;
}

const VerificationBanner: React.FC<VerificationBannerProps> = ({ className = '' }) => {
    const { t } = useLanguage();
    const navigate = useNavigate();
    const location = useLocation();

    const { isLimited } = useRestrictedAction();

    if (!isLimited) return null;

    return (
        <div className={`glass-element !rounded-none border-none backdrop-blur-2xl border-b border-white/10 dark:border-white/5 px-4 py-3 shadow-xl sticky top-0 z-[9999] bg-white/40 dark:bg-black/40 text-theme-primary ${className}`}>
            <div className="max-w-7xl mx-auto flex items-center justify-between">
                <div className="flex items-center space-x-3 rtl:space-x-reverse">
                    <div className="p-2 bg-orange-500/20 dark:bg-orange-500/30 rounded-full">
                        <Icon name="lock" className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                    </div>
                    <div>
                        <p className="font-bold text-sm md:text-base leading-tight">
                            {t('banner.verifyTitle')}
                        </p>
                        <p className="text-xs text-theme-secondary opacity-80 hidden md:block">
                            {t('banner.verifyRestricted')}
                        </p>
                    </div>
                </div>
                <button
                    onClick={() => {
                        if (location.pathname === '/dashboard') {
                            navigate('?tab=settings&verify=true');
                        } else {
                            navigate('/dashboard?tab=settings&verify=true');
                        }
                    }}
                    className="btn-solid px-5 py-2 !rounded-xl text-sm font-bold shadow-lg hover:saturate-150 transition-all active:scale-95"
                >
                    {t('banner.verifyNow')}
                </button>
            </div>
        </div>
    );
};

export default VerificationBanner;
