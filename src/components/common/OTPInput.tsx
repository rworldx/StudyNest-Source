import React, { useState, useRef, useEffect } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';


interface OTPInputProps {
  length?: number;
  value?: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  placeholder?: string;
  className?: string;
  error?: boolean;
  loading?: boolean;
}

/**
 * 🔐 Professional OTP Input Component
 * 
 * Features:
 * - Auto-focus and navigation
 * - Paste support
 * - Backspace handling
 * - Mobile optimization
 * - Error states
 * - Loading states
 * - Accessibility support
 */
const OTPInput: React.FC<OTPInputProps> = ({
  length = 6,
  value = '',
  onChange,
  onComplete,
  disabled = false,
  autoFocus = true,
  placeholder = '○',
  className = '',
  error = false,
  loading = false
}) => {
  const { t } = useLanguage();

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [values, setValues] = useState<string[]>(
    Array(length).fill('').map((_, i) => value[i] || '')
  );

  // Update internal values when external value changes
  useEffect(() => {
    const newValues = Array(length).fill('').map((_, i) => value[i] || '');
    setValues(newValues);
  }, [value, length]);

  // Auto-focus first input
  useEffect(() => {
    if (autoFocus && inputRefs.current[0] && !disabled) {
      inputRefs.current[0].focus();
    }
  }, [autoFocus, disabled]);

  const handleChange = (index: number, inputValue: string) => {
    // Only allow digits
    const sanitizedValue = inputValue.replace(/[^0-9]/g, '');
    
    if (sanitizedValue.length <= 1) {
      const newValues = [...values];
      newValues[index] = sanitizedValue;
      setValues(newValues);
      
      const fullValue = newValues.join('');
      onChange(fullValue);
      
      // Auto-advance to next input
      if (sanitizedValue && index < length - 1) {
        inputRefs.current[index + 1]?.focus();
      }
      
      // Call onComplete when all fields are filled
      if (fullValue.length === length && onComplete) {
        onComplete(fullValue);
      }
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    // Handle backspace
    if (e.key === 'Backspace') {
      if (!values[index] && index > 0) {
        // Move to previous input if current is empty
        inputRefs.current[index - 1]?.focus();
      } else {
        // Clear current input
        const newValues = [...values];
        newValues[index] = '';
        setValues(newValues);
        onChange(newValues.join(''));
      }
    }
    
    // Handle arrow keys
    if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === 'ArrowRight' && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
    
    // Handle Enter key
    if (e.key === 'Enter') {
      const fullValue = values.join('');
      if (fullValue.length === length && onComplete) {
        onComplete(fullValue);
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').replace(/[^0-9]/g, '');
    
    if (pastedData.length > 0) {
      const newValues = Array(length).fill('');
      for (let i = 0; i < Math.min(pastedData.length, length); i++) {
        newValues[i] = pastedData[i];
      }
      
      setValues(newValues);
      onChange(newValues.join(''));
      
      // Focus the next empty input or the last input
      const nextEmptyIndex = newValues.findIndex(val => !val);
      const focusIndex = nextEmptyIndex !== -1 ? nextEmptyIndex : length - 1;
      inputRefs.current[focusIndex]?.focus();
      
      // Call onComplete if all fields are filled
      const fullValue = newValues.join('');
      if (fullValue.length === length && onComplete) {
        onComplete(fullValue);
      }
    }
  };

  const handleFocus = (index: number) => {
    // Select all text when focused for easier editing
    inputRefs.current[index]?.select();
  };

  const getInputClassName = () => {
    const baseClasses = [
      'w-12 h-12 text-center text-xl font-semibold',
      'glass-input rounded-lg',
      'transition-all duration-200',
      'focus:ring-2 focus:ring-brown-500 focus:border-transparent',
      'outline-none'
    ];
    
    if (error) {
      baseClasses.push('border-red-500 focus:ring-red-500');
    }
    
    if (disabled || loading) {
      baseClasses.push('opacity-50 cursor-not-allowed');
    } else {
      baseClasses.push('hover:border-brown-400 dark:hover:border-brown-500');
    }
    
    return baseClasses.join(' ');
  };

  return (
    <div className={`flex flex-col items-center ${className}`}>
      {/* Input Fields */}
      <div className="flex gap-3 mb-4">
        {Array(length).fill(null).map((_, index) => (
          <input
            key={index}
            ref={el => inputRefs.current[index] = el}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={1}
            value={values[index]}
            onChange={e => handleChange(index, e.target.value)}
            onKeyDown={e => handleKeyDown(index, e)}
            onPaste={handlePaste}
            onFocus={() => handleFocus(index)}
            disabled={disabled || loading}
            placeholder={placeholder}
            className={getInputClassName()}
            aria-label={`${t('common.otpDigit')} ${index + 1}`}
            autoComplete="one-time-code"
          />
        ))}
      </div>
      
      {/* Loading Indicator */}
      {loading && (
        <div className="flex items-center gap-2 text-brown-600 dark:text-brown-400 text-sm">
          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-brown-600"></div>
          <span>{t('common.verifying')}</span>
        </div>
      )}
      
      {/* Instructions */}
      {!loading && (
        <p className="text-sm text-brown-600 dark:text-brown-400 text-center max-w-sm">
          {t('otp.enterCode') || 'Enter the 6-digit code sent to your device'}
        </p>
      )}
      
      {/* Accessibility */}
      <div className="sr-only" aria-live="polite">
        {values.join('').length > 0 && 
          `${t('otp.entered')} ${values.join('').length} ${t('otp.of')} ${length} ${t('otp.digits')}`
        }
      </div>
    </div>
  );
};

export default OTPInput;
