import React from 'react';
import { ModalShell } from '../common/ModalShell';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  description: string;
}

const HelpModal: React.FC<HelpModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  description
}) => {
  return (
    <ModalShell isOpen={isOpen} onClose={onClose} title={title}>
      <div className="space-y-4">
        {subtitle && (
          <p className="text-sm font-medium text-brown-500 dark:text-brown-400">
            {subtitle}
          </p>
        )}
        <p className="text-sm text-brown-600 dark:text-brown-400 whitespace-pre-line leading-relaxed">
          {description}
        </p>
        <div className="pt-4">
          <button 
            onClick={onClose} 
            className="w-full py-3 bg-brown-600 hover:bg-brown-700 text-white rounded-xl font-bold transition-colors shadow-lg shadow-brown-600/20"
          >
            Got it
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export default HelpModal;
