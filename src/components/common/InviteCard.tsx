import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import { Book, Calendar, Home, ExternalLink } from 'lucide-react';

export interface InviteMeta {
  kind: 'note' | 'session' | 'room';
  entityId: string;
  title: string;
  previewSubject?: string;
  previewSnippet?: string;
  previewHost?: string;
}

interface InviteCardProps {
  meta: InviteMeta;
}

const InviteCard: React.FC<InviteCardProps> = ({ meta }) => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const isAr = language === 'ar';

  const handleOpen = () => {
    // Construct canonical path based on item kind
    const routes: Record<string, string> = {
      note: `/notes/${meta.entityId}`,
      session: `/sessions/${meta.entityId}`,
      room: `/meeting/${meta.entityId}`
    };
    
    const path = routes[meta.kind] || `/dashboard`;
    navigate(path);
  };

  const getIcon = () => {
    switch (meta.kind) {
      case 'note': return <Book className="w-5 h-5 text-indigo-500" />;
      case 'session': return <Calendar className="w-5 h-5 text-emerald-500" />;
      case 'room': return <Home className="w-5 h-5 text-amber-500" />;
      default: return null;
    }
  };

  const getBadgeText = () => {
    const key = `invite.${meta.kind}`;
    return t(key);
  };

  return (
    <div className={`
      flex flex-col gap-3 p-4 rounded-2xl bg-white/50 dark:bg-zinc-800/50 
      backdrop-blur-md border border-white/20 dark:border-zinc-700/30
      shadow-lg hover:shadow-xl transition-all duration-300 min-w-[240px] max-w-[280px]
      ${isAr ? 'text-right' : 'text-left'}
    `}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {getIcon()}
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {getBadgeText()}
          </span>
        </div>
        <div className="flex items-center gap-1 text-[10px] text-zinc-400">
          <ExternalLink className="w-3 h-3" />
          <span>studynest.dev</span>
        </div>
      </div>

      <div className="space-y-1">
        <h4 className="text-sm font-bold text-zinc-900 dark:text-white line-clamp-1">
          {meta.title}
        </h4>
        {meta.previewSubject && (
          <p className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium line-clamp-1">
            {meta.previewSubject}
          </p>
        )}
        {meta.previewSnippet && (
          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed italic border-s-2 border-indigo-200 dark:border-indigo-800/50 ps-2 ms-1">
            "{meta.previewSnippet}"
          </p>
        )}
      </div>

      <button
        onClick={handleOpen}
        className="
          w-full py-2 px-4 rounded-xl font-bold text-xs
          bg-indigo-600 hover:bg-indigo-500 text-white
          shadow-md shadow-indigo-500/20 active:scale-[0.98]
          transition-all flex items-center justify-center gap-2
        "
      >
        {t('invite.open')}
      </button>
    </div>
  );
};

export default InviteCard;
