/**
 * Centralized verification utility
 * This is the 'Golden Source' for checking user verification status.
 */

export function isEmailVerified(user: import('../types').User | Record<string, unknown> | null | undefined): boolean {
  if (!user) return false;

  // Google provider = automatically verified
  const provider = user.authProvider || user.provider;
  if (provider === 'google') return true;

    const u = user as Record<string, unknown>;
    // Check all common truthy variations from the backend
    const flags = [
      u.isEmailVerified,
      u.emailVerified,
      u.verifiedEmail,
      u.email_verified,
      u.email_verified_at,   // can be a date string
      u.is_verified,
      u.verified
    ];

  return flags.some(v => 
    v === true || 
    v === 'true' || 
    v === 1 || 
    (typeof v === 'string' && v.length > 0)
  );
}

export function isLimitedUser(user: import('../types').User | Record<string, unknown> | null | undefined): boolean {
  // A user is limited if they exist but are not verified
  return !!user && !isEmailVerified(user);
}
