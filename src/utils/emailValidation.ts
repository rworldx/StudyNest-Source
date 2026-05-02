/**
 * Email Validation Utility with Precise Gmail Rules
 * Implements exact Gmail validation rules as specified in the requirements
 */

export interface EmailValidationResult {
  isValid: boolean;
  errors: string[];
  warnings?: string[];
  emailType?: 'gmail' | 'other';
}

export interface EmailValidationOptions {
  allowNonGmail?: boolean;
  strict?: boolean;
  checkCommonDomains?: boolean;
}

/**
 * Gmail-specific validation rules
 */
export class GmailValidator {
  // Allowed characters before @ symbol
  private static readonly ALLOWED_CHARS = /^[a-zA-Z0-9._+-]+$/;
  
  // Rule patterns
  private static readonly START_END_PERIOD = /^[.]|[.]$/;
  private static readonly CONSECUTIVE_PERIODS = /\.{2,}/;
  private static readonly SYMBOLS_START_END = /^[_+-]|[_+-]$/;
  private static readonly MAX_LENGTH = 64;

  /**
   * Validates Gmail address according to exact Gmail rules
   */
  static validateGmail(email: string): EmailValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Basic format check
    const emailParts = email.split('@');
    if (emailParts.length !== 2) {
      errors.push('Invalid email format - must contain exactly one @ symbol');
      return { isValid: false, errors, emailType: 'gmail' };
    }

    const [localPart, domain] = emailParts;

    // Check if it's actually a Gmail address
    if (!domain.toLowerCase().match(/^gmail\.com$/i)) {
      errors.push('Not a Gmail address - domain must be gmail.com');
      return { isValid: false, errors, emailType: 'other' };
    }

    // Rule 1: Check length (maximum 64 characters before @)
    if (localPart.length > this.MAX_LENGTH) {
      errors.push(`Email address too long (max ${this.MAX_LENGTH} characters before @, got ${localPart.length})`);
    }

    // Rule 2: Check allowed characters
    if (!this.ALLOWED_CHARS.test(localPart)) {
      const invalidChars = localPart.split('').filter(char => 
        !/[a-zA-Z0-9._+-]/.test(char)
      ).join('');
      errors.push(`Contains invalid characters: ${invalidChars}. Only letters, numbers, periods, underscores, hyphens, and plus signs are allowed.`);
    }

    // Rule 3: Cannot start or end with period
    if (this.START_END_PERIOD.test(localPart)) {
      if (localPart.startsWith('.')) {
        errors.push('Cannot start with a period (.)');
      }
      if (localPart.endsWith('.')) {
        errors.push('Cannot end with a period (.)');
      }
    }

    // Rule 4: No consecutive periods
    if (this.CONSECUTIVE_PERIODS.test(localPart)) {
      errors.push('Cannot have consecutive periods (..)');
    }

    // Rule 5: Cannot start or end with _, -, or + symbols
    if (this.SYMBOLS_START_END.test(localPart)) {
      if (/^[_+-]/.test(localPart)) {
        const firstChar = localPart[0];
        errors.push(`Cannot start with "${firstChar}" symbol`);
      }
      if (/[_+-]$/.test(localPart)) {
        const lastChar = localPart[localPart.length - 1];
        errors.push(`Cannot end with "${lastChar}" symbol`);
      }
    }

    // Gmail-specific behavior warnings (these are valid but inform user)
    if (localPart.includes('.')) {
      warnings.push('Gmail ignores periods in delivery (ra.shid@gmail.com delivers to rashid@gmail.com)');
    }
    
    if (localPart.includes('+')) {
      warnings.push('Gmail ignores everything after + in delivery (rashid+work@gmail.com delivers to rashid@gmail.com)');
    }

    const normalizedEmail = this.normalizeGmailAddress(email);
    if (normalizedEmail !== email.toLowerCase()) {
      warnings.push(`Gmail normalizes this to: ${normalizedEmail}`);
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings: warnings.length > 0 ? warnings : undefined,
      emailType: 'gmail'
    };
  }

  /**
   * Normalizes Gmail address according to Gmail's internal rules
   */
  static normalizeGmailAddress(email: string): string {
    const [localPart, domain] = email.toLowerCase().split('@');
    
    if (domain !== 'gmail.com') {
      return email.toLowerCase();
    }

    // Remove periods
    let normalized = localPart.replace(/\./g, '');
    
    // Remove everything after +
    const plusIndex = normalized.indexOf('+');
    if (plusIndex !== -1) {
      normalized = normalized.substring(0, plusIndex);
    }

    return `${normalized}@gmail.com`;
  }

  /**
   * Checks if two Gmail addresses are the same according to Gmail's rules
   */
  static areGmailAddressesEquivalent(email1: string, email2: string): boolean {
    return this.normalizeGmailAddress(email1) === this.normalizeGmailAddress(email2);
  }
}

/**
 * General email validator for non-Gmail addresses
 */
export class GeneralEmailValidator {
  private static readonly EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  private static readonly COMMON_DOMAINS = [
    'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com',
    'protonmail.com', 'aol.com', 'live.com', 'msn.com', 'yandex.com'
  ];

  static validate(email: string): EmailValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Basic format validation
    if (!this.EMAIL_REGEX.test(email)) {
      errors.push('Invalid email format');
      return { isValid: false, errors, emailType: 'other' };
    }

    const [localPart, domain] = email.split('@');

    // Check local part length
    if (localPart.length > 64) {
      errors.push('Local part too long (max 64 characters)');
    }

    // Check domain length
    if (domain.length > 255) {
      errors.push('Domain too long (max 255 characters)');
    }

    // Check for common domain typos
    const domainLower = domain.toLowerCase();
    const possibleTypos = this.findPossibleTypos(domainLower);
    if (possibleTypos.length > 0) {
      warnings.push(`Did you mean: ${possibleTypos.join(', ')}?`);
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings: warnings.length > 0 ? warnings : undefined,
      emailType: 'other'
    };
  }

  private static findPossibleTypos(domain: string): string[] {
    const suggestions: string[] = [];
    
    // Common typos
    const typoMap: { [key: string]: string[] } = {
      'gmai.com': ['gmail.com'],
      'gmial.com': ['gmail.com'],
      'gmail.co': ['gmail.com'],
      'yahooo.com': ['yahoo.com'],
      'hotmai.com': ['hotmail.com'],
      'outlok.com': ['outlook.com'],
    };

    if (typoMap[domain]) {
      suggestions.push(...typoMap[domain]);
    }

    return suggestions;
  }
}

/**
 * Main email validation function
 */
export function validateEmail(
  email: string, 
  options: EmailValidationOptions = {}
): EmailValidationResult {
  const {
    allowNonGmail = true,
    strict = false,
    checkCommonDomains = true
  } = options;

  // Trim and lowercase for initial checks
  const trimmedEmail = email.trim();
  
  if (!trimmedEmail) {
    return {
      isValid: false,
      errors: ['Email address is required'],
      emailType: 'other'
    };
  }

  // Check if it's a Gmail address
  const domain = trimmedEmail.split('@')[1]?.toLowerCase();
  const isGmail = domain === 'gmail.com';

  if (isGmail) {
    // Use Gmail-specific validation
    return GmailValidator.validateGmail(trimmedEmail);
  } else {
    // Handle non-Gmail addresses
    if (!allowNonGmail) {
      return {
        isValid: false,
        errors: ['Only Gmail addresses are allowed'],
        emailType: 'other'
      };
    }

    // Use general email validation
    const result = GeneralEmailValidator.validate(trimmedEmail);
    
    // Add strict mode checks
    if (strict && result.isValid) {
      if (!checkCommonDomains || !GeneralEmailValidator['COMMON_DOMAINS'].includes(domain)) {
        result.warnings = result.warnings || [];
        result.warnings.push('Using a less common email provider');
      }
    }

    return result;
  }
}

/**
 * Validation examples for testing
 */
export const VALIDATION_EXAMPLES = {
  valid: [
    'rashid@gmail.com',
    'ra.shid@gmail.com',
    'rashid_ali@gmail.com',
    'rashid-work@gmail.com',
    'rashid+personal@gmail.com',
    'r123@gmail.com',
    'user123@yahoo.com',
    'test.email@hotmail.com'
  ],
  invalid: [
    '.rashid@gmail.com', // starts with period
    'rashid.@gmail.com', // ends with period
    'ra..shid@gmail.com', // consecutive periods
    '_rashid@gmail.com', // starts with underscore
    'rashid_@gmail.com', // ends with underscore
    'verylongusernamethatexceeds64charactersmaximumlengthwhichisnotallowed@gmail.com', // too long
    'rashid@gmai.com', // typo in domain
    'invalid-email', // no @ symbol
    '@gmail.com', // missing local part
    'rashid@', // missing domain
  ]
};

/**
 * Helper function to get user-friendly validation message
 */
export function getValidationMessage(result: EmailValidationResult): string {
  if (result.isValid) {
    // Just return "Valid email" without showing warnings
    return 'Valid email';
  } else {
    // Return only the first error to avoid duplication
    return result.errors[0] || 'Invalid email format';
  }
}

/**
 * React hook for email validation
 */
export function useEmailValidation(options?: EmailValidationOptions) {
  return {
    validateEmail: (email: string) => validateEmail(email, options),
    getValidationMessage,
    GmailValidator,
    GeneralEmailValidator
  };
}
