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


## 5. Deploy from GitHub Actions (private repository)

The repository can remain private. The deployment workflow is intentionally manual and checks out only the `launch-preparation` branch. It builds and tests the frontend, builds Cloud Functions, then deploys Hosting and Functions to `pragmatic-ratio-909p9`. It does not merge the pull request or deploy Firestore rules.

### One-time GitHub setup
1. In Google Cloud / Firebase, create or select a service account for project `pragmatic-ratio-909p9` and grant only the permissions needed to deploy Firebase Hosting and Cloud Functions (including the relevant Cloud Build, Artifact Registry, and Service Usage permissions required by your project).
2. Create a JSON key for that service account. Do not commit it or paste it into chat.
3. In the GitHub repository, open **Settings → Secrets and variables → Actions → New repository secret**.
4. Set the secret name to `FIREBASE_SERVICE_ACCOUNT_PRAGMATIC_RATIO_909P9` and paste the complete service-account JSON as its value.
5. In Firebase Functions Secret Manager, configure `RESEND_API_KEY` before expecting email delivery. Configure `SMTP_FROM` only if you have a verified sender address/domain. These are separate from the GitHub service-account secret.
6. Confirm the Firebase project is on the Blaze plan and that the named Firestore database and required Google sign-in providers/domains are configured as described above.

### Run deployment
Open **Actions → Deploy CASPIAN ACTIVITY TIME → Run workflow**, select the `launch-preparation` branch, and start the workflow. The site is not considered live until the workflow completes successfully and Firebase Hosting reports the deployed site URL.

The workflow deploys Firestore rules, Hosting, and Cloud Functions from `launch-preparation`. Review Firestore rule changes in that branch before starting production deployment. The service account must have permission to deploy Firestore rules as well as Hosting and Functions.
