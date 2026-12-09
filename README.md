# CASPIAN ACTIVITY TIME

**Official Staff Management & Activity Tracking Platform for Caspian RolePlay**

> **MANAGE YOUR TIME. PROVE YOUR ACTIVITY.**

## Overview
CASPIAN ACTIVITY TIME is a full-stack, Persian-first (RTL), futuristic organizational management system built with React, TypeScript, Tailwind CSS, Motion, Recharts, Firebase Authentication, Cloud Firestore, Firebase Storage, and Firebase Cloud Functions.

## Core Capabilities
- **3D Cinematic Authentication**: Depth-perspective 360° Y-rotation login, staggered 3D registration, password recovery, rate-limiting, Remember Me persistence, and Google OAuth.
- **Account Approval Workflow**: All newly registered accounts start with `PENDING` status and cannot access the staff workspace until approved by authorized management.
- **Independent Rank & RBAC System**: 10 default ranks (`Founder` through `Regular Staff`) plus custom rank creation, per-user permission overrides, and 12 permission categories enforced server-side in `firestore.rules`.
- **Activity Tracking & Multi-Tier Verification**: Daily/weekly/monthly tracking in `Asia/Tehran` timezone (Persian Jalali & Gregorian dates), overlap prevention, self-approval block, reviewer history, and the distinct `VERIFIED BY FOUNDER` badge.
- **Automated Monitoring**: Automatic daily 3-hour requirement alerts (deduplicated) and weekly shortage reporting (`Required` / `Approved` / `Missing` / `Completion %`), plus scheduled Cloud Functions in `/functions`.
- **Internal Chat, Meetings, PDFs, Announcements & Audit Logs**: Real-time rank-gated channels, official meeting scheduling with RSVP & reminders, PDF library with inline preview, priority announcements, and immutable audit logs.

## Local Development Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Ensure `firebase-applet-config.json` contains your Firebase Web App credentials and `firestoreDatabaseId`.
3. Enable Authentication providers in **Firebase Console → Authentication → Sign-in method**:
   - **Google** (enabled by default in AI Studio provisioning)
   - **Email/Password** (enable this in Firebase Console to allow standard email/password registration & login)
4. Deploy Firestore Security Rules and Indexes:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
5. Start the development server on port `3000`:
   ```bash
   npm run dev
   ```

## Automated Tests & Linting
- Run Vitest unit & security tests:
  ```bash
  npm test
  ```
- Lint TypeScript and Firestore Security Rules:
  ```bash
  npm run lint
  npx eslint firestore.rules
  ```

## Production Deployment
See [DEPLOYMENT.md](./DEPLOYMENT.md) for Cloud Functions deployment (`dailyActivityMonitor`, `meetingReminderJob`) and Firebase Hosting instructions.
