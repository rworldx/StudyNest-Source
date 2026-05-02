import { useEffect, useState, useImperativeHandle, forwardRef } from 'react';
import Icon from './Icon';
import { useSpeechToText } from '../../hooks/useSpeechToText';
import { useLanguage } from '../../contexts/LanguageContext';

interface VoiceToTextButtonProps {
  onTranscriptChange: (transcript: string) => void;
  onTranscriptComplete?: (transcript: string) => void;
  className?: string;
  disabled?: boolean;
}

export interface VoiceToTextButtonHandle {
  stopListening: () => void;
}

const VoiceToTextButton = forwardRef<VoiceToTextButtonHandle, VoiceToTextButtonProps>(({
  onTranscriptChange,
  onTranscriptComplete,
  className = '',
  disabled = false
}, ref) => {
  const { language: contextLanguage, t } = useLanguage();
  const [showLanguageMenu, setShowLanguageMenu] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState<'en-US' | 'ar-SA'>(
    contextLanguage === 'ar' ? 'ar-SA' : 'en-US'
  );

  const {
    transcript,
    isListening,
    hasSupport,
    error,
    toggleListening,
    resetTranscript
  } = useSpeechToText({
    continuous: true,
    interimResults: true,
    language: selectedLanguage
  });

  // Expose stopListening to parent via ref
  useImperativeHandle(ref, () => ({
    stopListening: () => {
      if (isListening) {
        toggleListening();
      }
    }
  }), [isListening, toggleListening]);

  // Update transcript in parent component only for interim results
  useEffect(() => {
    if (transcript && isListening) {
      onTranscriptChange(transcript);
    }
  }, [transcript, isListening, onTranscriptChange]);

  // Handle when listening stops and we have a final transcript
  useEffect(() => {
    if (!isListening && transcript) {
      onTranscriptComplete?.(transcript);
      resetTranscript();
    }
  }, [isListening, transcript, onTranscriptComplete, resetTranscript]);

  const handleLanguageChange = (lang: 'en-US' | 'ar-SA') => {
    setSelectedLanguage(lang);
    setShowLanguageMenu(false);
    if (isListening) {
      toggleListening(); // Stop current recording
    }
    resetTranscript();
  };

  const handleVoiceToggle = () => {
    if (!hasSupport) return;
    if (error) {
      resetTranscript();
    }
    toggleListening();
  };

  if (!hasSupport) {
    return (
      <div className="relative group">
        <button
          disabled
          className={`p-2 text-gray-400 cursor-not-allowed ${className}`}
          title={t('voice.speechNotSupported')}
        >
          <Icon name="no-symbol" className="h-5 w-5" />
        </button>
        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-black text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
          {t('voice.speechNotSupportedTooltip')}
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Language Selection Menu */}
      {showLanguageMenu && (
        <div className="absolute bottom-full left-0 mb-2 bg-white dark:bg-brown-700 rounded-lg shadow-lg border border-brown-200 dark:border-brown-600 z-10">
          <div className="p-2">
            <div className="text-xs font-medium text-brown-600 dark:text-brown-400 mb-2">
              {t('voice.voiceLanguage')}
            </div>
            <button
              onClick={() => handleLanguageChange('en-US')}
              className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors ${
                selectedLanguage === 'en-US'
                  ? 'bg-brown-100 dark:bg-brown-600 text-brown-900 dark:text-brown-100'
                  : 'text-brown-700 dark:text-brown-300 hover:bg-brown-50 dark:hover:bg-brown-600'
              }`}
            >
              🇺🇸 {t('voice.english')}
            </button>
            <button
              onClick={() => handleLanguageChange('ar-SA')}
              className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors ${
                selectedLanguage === 'ar-SA'
                  ? 'bg-brown-100 dark:bg-brown-600 text-brown-900 dark:text-brown-100'
                  : 'text-brown-700 dark:text-brown-300 hover:bg-brown-50 dark:hover:bg-brown-600'
              }`}
            >
              🇸🇦 {t('voice.arabic')}
            </button>
          </div>
        </div>
      )}

      {/* Voice Button */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => setShowLanguageMenu(!showLanguageMenu)}
          className="p-1 text-brown-500 dark:text-brown-400 hover:text-brown-700 dark:hover:text-brown-200 transition-colors text-xs"
          title={t('voice.changeVoiceLanguage')}
        >
          {selectedLanguage === 'ar-SA' ? '🇸🇦' : '🇺🇸'}
        </button>
        
        <button
          onClick={handleVoiceToggle}
          disabled={disabled}
          className={`relative p-2 transition-all duration-200 ${className} ${
            isListening
              ? 'text-red-600 dark:text-red-400 voice-recording'
              : error
              ? 'text-orange-600 dark:text-orange-400 voice-pulse'
              : 'text-brown-600 dark:text-brown-400 hover:text-brown-900 dark:hover:text-brown-200'
          } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
          title={
            error
              ? error
              : isListening
              ? t('voice.stopRecording')
              : t('voice.startVoiceRecording')
          }
        >
          {/* Microphone Icon */}
          <Icon 
            name={isListening ? 'mic' : error ? 'no-symbol' : 'mic'} 
            className="h-5 w-5" 
          />
          
          {/* Recording indicator */}
          {isListening && (
            <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-pulse">
              <div className="absolute inset-0 w-3 h-3 bg-red-500 rounded-full animate-ping opacity-75"></div>
            </div>
          )}
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <div className="absolute top-full left-0 mt-1 px-2 py-1 bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300 text-xs rounded shadow-md z-10 whitespace-nowrap max-w-xs">
          {error}
        </div>
      )}

      {/* Listening Indicator */}
      {isListening && (
        <div className="absolute top-full left-0 mt-1 px-2 py-1 bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 text-xs rounded shadow-md z-10 whitespace-nowrap">
          🎤 Listening...
        </div>
      )}

      {/* Transcript Preview */}
      {transcript && isListening && (
        <div className="absolute top-full left-0 mt-8 p-3 bg-white dark:bg-brown-700 border border-brown-200 dark:border-brown-600 rounded-lg shadow-lg z-10 max-w-sm">
          <div className="text-xs font-medium text-brown-600 dark:text-brown-400 mb-1">
            Live transcript:
          </div>
          <div className="text-sm text-brown-900 dark:text-brown-100 max-h-20 overflow-y-auto">
            {transcript}
          </div>
        </div>
      )}
    </div>
  );
});

VoiceToTextButton.displayName = 'VoiceToTextButton';

export default VoiceToTextButton;
