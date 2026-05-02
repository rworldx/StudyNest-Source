// Country phone validation rules
const countries = {
  // Middle East & GCC Countries
  'OM': { dialCode: '+968', length: 8, pattern: /^[79]\d{7}$/, name: 'Oman' },
  'AE': { dialCode: '+971', length: 9, pattern: /^[2456789]\d{8}$/, name: 'United Arab Emirates' },
  'SA': { dialCode: '+966', length: 9, pattern: /^[5]\d{8}$/, name: 'Saudi Arabia' },
  'QA': { dialCode: '+974', length: 8, pattern: /^[356789]\d{7}$/, name: 'Qatar' },
  'KW': { dialCode: '+965', length: 8, pattern: /^[569]\d{7}$/, name: 'Kuwait' },
  'BH': { dialCode: '+973', length: 8, pattern: /^[36789]\d{7}$/, name: 'Bahrain' },
  
  // Popular International Countries
  'US': { dialCode: '+1', length: 10, pattern: /^[2-9]\d{2}[2-9]\d{2}\d{4}$/, name: 'United States' },
  'GB': { dialCode: '+44', length: 10, pattern: /^[1-9]\d{8,9}$/, name: 'United Kingdom' },
  'IN': { dialCode: '+91', length: 10, pattern: /^[6-9]\d{9}$/, name: 'India' },
  'PK': { dialCode: '+92', length: 10, pattern: /^3\d{9}$/, name: 'Pakistan' },
  'BD': { dialCode: '+880', length: 10, pattern: /^1[3-9]\d{8}$/, name: 'Bangladesh' },
  'EG': { dialCode: '+20', length: 10, pattern: /^1[0125]\d{8}$/, name: 'Egypt' },
  'JO': { dialCode: '+962', length: 9, pattern: /^7[789]\d{7}$/, name: 'Jordan' },
  'LB': { dialCode: '+961', length: 8, pattern: /^[3-9]\d{7}$/, name: 'Lebanon' },
  'CA': { dialCode: '+1', length: 10, pattern: /^[2-9]\d{2}[2-9]\d{2}\d{4}$/, name: 'Canada' },
  'AU': { dialCode: '+61', length: 9, pattern: /^[2-57-9]\d{8}$/, name: 'Australia' },
  'FR': { dialCode: '+33', length: 9, pattern: /^[1-9]\d{8}$/, name: 'France' },
  'DE': { dialCode: '+49', length: [10, 11, 12], pattern: /^[1-9]\d{9,11}$/, name: 'Germany' },
  'IT': { dialCode: '+39', length: 10, pattern: /^3\d{9}$/, name: 'Italy' },
  'ES': { dialCode: '+34', length: 9, pattern: /^[6-9]\d{8}$/, name: 'Spain' },
  'NL': { dialCode: '+31', length: 9, pattern: /^[6]\d{8}$/, name: 'Netherlands' },
  'TR': { dialCode: '+90', length: 10, pattern: /^5\d{9}$/, name: 'Turkey' },
  'JP': { dialCode: '+81', length: 10, pattern: /^[789]0\d{8}$/, name: 'Japan' },
  'KR': { dialCode: '+82', length: 10, pattern: /^1[0-9]\d{8}$/, name: 'South Korea' },
  'CN': { dialCode: '+86', length: 11, pattern: /^1[3-9]\d{9}$/, name: 'China' },
  'MY': { dialCode: '+60', length: [9, 10], pattern: /^1[0-9]\d{7,8}$/, name: 'Malaysia' },
  'SG': { dialCode: '+65', length: 8, pattern: /^[89]\d{7}$/, name: 'Singapore' },
  'TH': { dialCode: '+66', length: 9, pattern: /^[689]\d{8}$/, name: 'Thailand' }
};

/**
 * Validate phone number for a specific country
 * @param {string} countryCode - Two-letter country code (e.g., 'OM')
 * @param {string} phoneNumber - Phone number without country code
 * @returns {Object} - { isValid: boolean, message: string }
 */
function validatePhoneNumber(countryCode, phoneNumber) {
  if (!countryCode || !phoneNumber) {
    return { isValid: true, message: '' }; // Optional field
  }

  const country = countries[countryCode.toUpperCase()];
  if (!country) {
    return { 
      isValid: false, 
      message: `Country code ${countryCode} is not supported` 
    };
  }

  // Remove any spaces, dashes, or parentheses
  const cleanPhone = phoneNumber.replace(/[\s\-()]/g, '');

  // Check length
  const expectedLengths = Array.isArray(country.length) ? country.length : [country.length];
  if (!expectedLengths.includes(cleanPhone.length)) {
    const lengthStr = expectedLengths.length === 1 ? 
      `${expectedLengths[0]} digits` : 
      `${expectedLengths.join(' or ')} digits`;
    return { 
      isValid: false, 
      message: `Phone number must be ${lengthStr} for ${country.name}` 
    };
  }

  // Check pattern
  if (!country.pattern.test(cleanPhone)) {
    return { 
      isValid: false, 
      message: `Invalid phone number format for ${country.name}` 
    };
  }

  return { isValid: true, message: '' };
}

/**
 * Validate full international phone number
 * @param {string} fullPhoneNumber - Full phone number with country code (e.g., '+96891234567')
 * @param {string} expectedCountryCode - Expected country code (e.g., 'OM')
 * @returns {Object} - { isValid: boolean, message: string }
 */
function validateInternationalPhoneNumber(fullPhoneNumber, expectedCountryCode) {
  if (!fullPhoneNumber || !expectedCountryCode) {
    return { isValid: true, message: '' }; // Optional field
  }

  const country = countries[expectedCountryCode.toUpperCase()];
  if (!country) {
    return { 
      isValid: false, 
      message: `Country code ${expectedCountryCode} is not supported` 
    };
  }

  // Check if phone starts with expected country dial code
  if (!fullPhoneNumber.startsWith(country.dialCode)) {
    return { 
      isValid: false, 
      message: `Phone number must start with ${country.dialCode} for ${country.name}` 
    };
  }

  // Extract local number (remove country code)
  const localNumber = fullPhoneNumber.substring(country.dialCode.length);
  
  // Validate local number
  return validatePhoneNumber(expectedCountryCode, localNumber);
}

module.exports = {
  validatePhoneNumber,
  validateInternationalPhoneNumber,
  countries
};
