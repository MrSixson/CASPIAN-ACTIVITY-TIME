# Production Deployment Guide — CASPIAN ACTIVITY TIME

## 1. Prerequisites
- Node.js 20+
- Firebase CLI (`npm install -g firebase-tools`)
- A Firebase project on the Blaze plan (required for scheduled Cloud Functions v2 and the HTTP email function).
- The frontend Firebase configuration currently targets project `pragmatic-ratio-909p9`; confirm this is the intended production project before deployment.

## 2. Firebase Console Configuration Checklist
1. **Authentication → Sign-in method**:
   - Enable **Google**.
   - Enable **Email/Password** (required for standard registration, email verification, and password reset).
   - Add your production domain to **Authorized domains**.
2. **Firestore Database**:
   - Create/use the named database `ai-studio-c502fb56-d01e-4fff-a209-c5ce7e5cb130`.
   - Rules and indexes in `firebase.json` explicitly target that database.
   - New staff self-registration is `PENDING`; only an authorised manager can approve it.
3. **Cloud Functions secrets and parameters**:
   - Set the Resend API key with `firebase functions:secrets:set RESEND_API_KEY`.
   - Set `SMTP_FROM` during deployment if a verified sender domain is configured. The default Resend test sender is restricted to the verified account during testing.
   - The `emailApi` HTTP function serves `/api/notifications/email-status` and `/api/notifications/send-email` through Firebase Hosting rewrites.
4. **Firebase Storage**:
   - Enable Firebase Storage if uploading PDFs larger than 620 KB (`caspian_documents/*`).

## 3. Build & Deploy Steps
```bash
# 1. Build frontend production bundle
npm run build

# 2. Build scheduled Cloud Functions (Asia/Tehran daily monitor & meeting reminders)
cd functions && npm install && npm run build && cd ..

# 3. Deploy the named Firestore database rules/indexes, HTTP email API, scheduled functions, and hosting
firebase deploy --project pragmatic-ratio-909p9 --only firestore,functions,hosting
```

## 4. Bootstrapping the Founder Account
In `firestore.rules` and `src/types/caspian.ts`, the initial Founder email (`FOUNDER_EMAIL`) is recognized automatically on first verified login, seeding:
- 10 default staff ranks
- 12 permission categories
- 5 organizational departments
- 4 default internal chat channels
- `system_settings/config` (default 3h/day, 21h/week, `Asia/Tehran` timezone)
