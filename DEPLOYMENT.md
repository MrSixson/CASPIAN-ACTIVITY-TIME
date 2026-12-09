# Production Deployment Guide — CASPIAN ACTIVITY TIME

## 1. Prerequisites
- Node.js 20+
- Firebase CLI (`npm install -g firebase-tools`)
- A Firebase project on Blaze plan (required only for deploying scheduled Cloud Functions v2; client app + Firestore + Auth work on Starter/Spark as well).

## 2. Firebase Console Configuration Checklist
1. **Authentication → Sign-in method**:
   - Enable **Google**.
   - Enable **Email/Password** (required for standard registration, email verification, and password reset).
   - Add your production domain to **Authorized domains**.
2. **Firestore Database**:
   - Rules are defined in `firestore.rules` and audited against `@firebase/eslint-plugin-security-rules`.
   - Composite indexes are defined in `firestore.indexes.json`.
3. **Firebase Storage**:
   - Enable Firebase Storage if uploading PDFs larger than 620 KB (`caspian_documents/*`).

## 3. Build & Deploy Steps
```bash
# 1. Build frontend production bundle
npm run build

# 2. Build scheduled Cloud Functions (Asia/Tehran daily monitor & meeting reminders)
cd functions && npm install && npm run build && cd ..

# 3. Deploy Firestore rules, indexes, functions, and hosting
firebase deploy
```

## 4. Bootstrapping the Founder Account
In `firestore.rules` and `src/types/caspian.ts`, the initial Founder email (`FOUNDER_EMAIL`) is recognized automatically on first verified login, seeding:
- 10 default staff ranks
- 12 permission categories
- 5 organizational departments
- 4 default internal chat channels
- `system_settings/config` (default 3h/day, 21h/week, `Asia/Tehran` timezone)
