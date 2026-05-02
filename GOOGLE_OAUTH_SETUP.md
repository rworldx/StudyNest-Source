# Google OAuth Setup Guide

To enable Google Sign-In for StudyNest, you need OAuth 2.0 credentials from Google Cloud Console.

## Step 1: Create a Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Click **Select a project** → **New Project**
3. Name it `StudyNest` → **Create**

## Step 2: Enable the Google Identity API

1. Go to **APIs & Services** → **Library**
2. Search for **Google Identity** (or **Google+ API**)
3. Click **Enable**

## Step 3: Configure OAuth Consent Screen

1. Go to **APIs & Services** → **OAuth consent screen**
2. Select **External** → **Create**
3. Fill in:
   - **App name**: `StudyNest`
   - **User support email**: your email
   - **Application home page**: `https://studynest.dev`
   - **Application privacy policy link**: `https://studynest.dev/privacy`
   - **Application terms of service link**: `https://studynest.dev/terms`
   - **Authorized domains**: `studynest.dev`
   - **Developer contact information**: your email
4. **Scopes**: add `email`, `profile`, `openid`
5. Save and continue through remaining steps

## Step 4: Create OAuth 2.0 Client ID

1. Go to **APIs & Services** → **Credentials**
2. **Create Credentials** → **OAuth client ID**
3. Application type: **Web application**
4. Name: `StudyNest Web Client`
5. **Authorized JavaScript origins**:
   - `http://localhost:5175`
   - `https://studynest.dev`
6. **Authorized redirect URIs**:
   - `http://localhost:5175`
   - `https://studynest.dev`
7. Click **Create** — copy the Client ID

## Step 5: Add to Environment Variables

### Local development (`.env` in project root)
```env
VITE_GOOGLE_CLIENT_ID=YOUR_CLIENT_ID.apps.googleusercontent.com
```

Restart the dev server after adding:
```bash
npm run dev
```

### Production (Vercel dashboard)
Set `VITE_GOOGLE_CLIENT_ID` under **Settings → Environment Variables** for the Production environment. Redeploy after saving.

## Step 6: Test

1. Open `http://localhost:5175/login`
2. Click **Continue with Google**
3. Select your account and grant permissions
4. You should land on the dashboard (new users go through the onboarding wizard first)

---

## How Google Auth Works in StudyNest

The frontend renders a Google Identity Services button. On success, Google returns an ID token which the frontend sends to:

```
POST /api/auth/google
Body: { credential: "<google-id-token>" }
```

The backend (`google-auth-library`) verifies the token, then:
- **Existing user** → returns JWT + refreshToken (normal login)
- **New user** → returns an `onboardingToken` (scoped JWT) — the user completes the multi-step onboarding wizard before getting a full JWT

### Password login for Google accounts

Users who registered via Google are stored with `authProvider: 'google'` and no password. If such a user tries to log in with email/password, the backend returns a `GOOGLE_ACCOUNT` error code with a clear message. The frontend (`Login.tsx`) displays an amber warning banner with a "Forgot Password?" link so the user can either sign in with Google or set a password to enable password login. Users who have both Google and a password (via Forgot Password flow) can log in either way.

---

## Troubleshooting

### "Access blocked: This app's request is invalid"
The origin or redirect URI you're testing from isn't in the authorized list. Add it in Google Cloud Console → Credentials → edit your OAuth client.

### "redirect_uri_mismatch"
The exact URL (scheme + domain + port) must match an authorized redirect URI. Vercel preview deploy URLs won't work — use the stable production URL or localhost.

### "OAuth client was not found" (401 invalid_client)
1. Go to [Google Cloud Console Credentials](https://console.cloud.google.com/apis/credentials)
2. Edit your OAuth 2.0 Client ID
3. Confirm `https://studynest.dev` is in both **Authorized JavaScript origins** and **Authorized redirect URIs**
4. Save, redeploy, wait 1–2 minutes

### Google button not appearing
- Verify `VITE_GOOGLE_CLIENT_ID` is set and the dev server was restarted after adding it
- Check browser console for errors loading `https://accounts.google.com/gsi/client`

### "idpiframe_initialization_failed"
Allow third-party cookies in browser settings, or test in incognito.

---

## Security Notes

- The **Client ID** is safe to include in frontend code — it is not a secret
- The **Client Secret** is backend-only and not needed for the Identity Services flow
- Never commit `.env` files to git
