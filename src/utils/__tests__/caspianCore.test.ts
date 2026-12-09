import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  calculateWeeklyProgress,
  formatMinutesToHoursText,
  intervalsOverlap,
  timeStringToMinutes,
  toJalaliDate,
} from '../tehranDate';
import {
  activitySubmissionSchema,
  isSafeHttpUrl,
  registerSchema,
  ticketSchema,
} from '../validation';
import { getDesktopNotificationPermission } from '../desktopNotifications';
import { DEFAULT_RANKS_SEED } from '../../types/caspian';

describe('Caspian Tehran Date & Activity Math', () => {
  it('converts Gregorian date to Jalali correctly', () => {
    const jalali = toJalaliDate('2026-03-21');
    expect(jalali).toBe('1405/01/01');
  });

  it('parses HH:mm into minutes and detects overlapping intervals', () => {
    const s1 = timeStringToMinutes('14:00');
    const e1 = timeStringToMinutes('17:00');
    const s2 = timeStringToMinutes('16:30');
    const e2 = timeStringToMinutes('18:00');
    const s3 = timeStringToMinutes('17:00');
    const e3 = timeStringToMinutes('19:00');

    expect(intervalsOverlap(s1, e1, s2, e2)).toBe(true);
    expect(intervalsOverlap(s1, e1, s3, e3)).toBe(false);
  });

  it('computes weekly progress accurately (21h target vs 15h approved)', () => {
    const progress = calculateWeeklyProgress(15 * 60, 21 * 60);
    expect(progress.requiredHours).toBe(21);
    expect(progress.approvedHours).toBe(15);
    expect(progress.missingHours).toBe(6);
    expect(progress.percentage).toBe(71);
    expect(progress.isSufficient).toBe(false);
  });

  it('formats minutes to Persian hours text', () => {
    expect(formatMinutesToHoursText(180)).toBe('3 ساعت');
    expect(formatMinutesToHoursText(95)).toBe('1 ساعت و 35 دقیقه');
  });
});

describe('Caspian Validation & Security Hygiene', () => {
  it('blocks XSS javascript: URLs and allows valid https URLs', () => {
    expect(isSafeHttpUrl('https://caspianrp.ir/evidence.png')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
  });

  it('validates registration payload and rejects mismatched passwords', () => {
    const bad = registerSchema.safeParse({
      firstName: 'Ali',
      lastName: 'Rezaei',
      username: 'ali_r',
      email: 'ali@caspianrp.ir',
      password: 'Password123!',
      confirmPassword: 'Mismatch123!',
    });
    expect(bad.success).toBe(false);

    const good = registerSchema.safeParse({
      firstName: 'Ali',
      lastName: 'Rezaei',
      username: 'ali_r',
      email: 'ali@caspianrp.ir',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });
    expect(good.success).toBe(true);
  });

  it('requires TeamSpeak image proof on activity submission and accepts valid proof payload', () => {
    const missingProof = activitySubmissionSchema.safeParse({
      dateGregorian: '2026-12-09',
      startTime: '14:00',
      endTime: '17:00',
      category: 'نظارت درون‌بازی',
      description: 'پایش کامل سرور و رسیدگی به ۱۲ تیکت',
    });
    expect(missingProof.success).toBe(false);

    const badProofFormat = activitySubmissionSchema.safeParse({
      dateGregorian: '2026-12-09',
      startTime: '14:00',
      endTime: '17:00',
      category: 'نظارت درون‌بازی',
      description: 'پایش کامل سرور و رسیدگی به ۱۲ تیکت',
      proofFileName: 'ts.png',
      imageDataUrl: 'https://example.com/not-a-data-url',
    });
    expect(badProofFormat.success).toBe(false);

    const valid = activitySubmissionSchema.safeParse({
      dateGregorian: '2026-12-09',
      startTime: '14:00',
      endTime: '17:00',
      category: 'نظارت درون‌بازی',
      description: 'پایش کامل سرور و رسیدگی به ۱۲ تیکت',
      proofFileName: 'teamspeak_proof.jpg',
      imageDataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/',
    });
    expect(valid.success).toBe(true);
  });

  it('validates rank request ticket payloads', () => {
    const validTicket = ticketSchema.safeParse({
      type: 'RANK_REQUEST',
      title: 'درخواست ثبت رنک Helper',
      requestedRankId: 'helper',
      teamspeakUsername: 'Ali_TS',
      discordUsername: 'ali#1234',
      inGameName: 'Ali_Rezaei',
      description: 'لطفا رنک هلپر را روی حساب بنده تنظیم بفرمایید.',
    });
    expect(validTicket.success).toBe(true);
  });
});

describe('Caspian 17-Rank Hierarchy & Permissions', () => {
  it('defines all 17 system ranks with proper 3-tier permission separation', () => {
    expect(DEFAULT_RANKS_SEED.length).toBe(17);

    const founder = DEFAULT_RANKS_SEED.find((r) => r.id === 'founder');
    expect(founder?.name).toBe('Caspian Founder');
    expect(founder?.permissions).toContain('founder_verification');
    expect(founder?.permissions).toContain('system_configuration');

    for (const highId of ['owner', 'manager', 'supervisor']) {
      const role = DEFAULT_RANKS_SEED.find((r) => r.id === highId);
      expect(role).toBeDefined();
      expect(role?.permissions).toContain('ticket_management');
      expect(role?.permissions).not.toContain('founder_verification');
      expect(role?.permissions).not.toContain('activity_verification');
    }

    const staffRankIds = [
      'moderator',
      'administrator',
      'advanced_developer',
      'junior_developer',
      'faction_manager',
      'faction_advisor',
      'head_admin',
      'senior_admin',
      'admin',
      'trial_admin',
      'helper_manager',
      'helper',
    ];
    for (const id of staffRankIds) {
      const role = DEFAULT_RANKS_SEED.find((r) => r.id === id);
      expect(role).toBeDefined();
      expect(role?.permissions).not.toContain('ticket_management');
      expect(role?.permissions).not.toContain('founder_verification');
    }

    const member = DEFAULT_RANKS_SEED.find((r) => r.id === 'member');
    expect(member).toBeDefined();
    expect(member?.permissions).toEqual([]);
  });
});

describe('Windows Desktop Notification Helper', () => {
  it('returns unsupported safely when window.Notification is unavailable', () => {
    expect(getDesktopNotificationPermission()).toBe('unsupported');
  });
});

describe('Firestore Security Rules Hardening Checks', () => {
  it('enforces default-deny, PII isolation, self-approval block, and immutable audit logs', () => {
    const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
    const rules = fs.readFileSync(rulesPath, 'utf8');

    expect(rules).toContain("rules_version = '2';");
    expect(rules).toContain('match /{document=**} {\n      allow read, write: if false;');
    expect(rules).toContain('match /private/{docId}');
    expect(rules).toContain('existing().userId != request.auth.uid');
    expect(rules).toContain('match /audit_logs/{logId}');
    expect(rules).toContain('allow update, delete: if false;');
  });
});
