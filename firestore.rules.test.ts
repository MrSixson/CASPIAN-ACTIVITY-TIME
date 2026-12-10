import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Security Rule Structural & Dirty-Dozen Invariant Verification
 * Verifies that every Dirty Dozen attack vector in security_spec.md has an explicit server-side guard in firestore.rules.
 */
describe('Dirty Dozen Firestore Rules Invariant Audit', () => {
  const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

  it('1. Prevents self-approval on registration (forces PENDING + member + 0 mins)', () => {
    expect(rules).toContain("incoming().status == 'PENDING'");
    expect(rules).toContain("incoming().rankId == 'member'");
    expect(rules).toContain('incoming().totalApprovedMinutes == 0');
  });

  it('1b. Creates non-Founder profiles as pending while preserving Founder bootstrap', () => {
    const authService = fs.readFileSync(path.resolve(process.cwd(), 'src/services/authService.ts'), 'utf8');
    expect(authService).toContain("const initialStatus = isFounderEmail ? 'APPROVED' : 'PENDING';");
  });

  it('2. Blocks staff from tampering with their own rankId or totalApprovedMinutes', () => {
    expect(rules).toContain('incoming().rankId == existing().rankId');
    expect(rules).toContain('incoming().totalApprovedMinutes == existing().totalApprovedMinutes');
  });

  it('3. Isolates PII in private subcollection restricted to owner or account_management', () => {
    expect(rules).toContain('match /private/{docId}');
    expect(rules).toContain("hasPerm('account_management')");
    expect(rules).toContain('notifyDesktop');
    expect(rules).toContain('notifyEmail');
  });

  it('4. Blocks shadow/ghost fields via strict hasOnly blueprints', () => {
    expect(rules).toContain('data.keys().hasOnly(');
    expect(rules).toContain('affectedKeys().hasOnly(');
  });

  it('5. Blocks self-approval of activity reports', () => {
    expect(rules).toContain('existing().userId != request.auth.uid');
  });

  it('6. Requires Caspian Founder + founder_verification for activity approval/rejection', () => {
    expect(rules).toContain("hasPerm('founder_verification')");
    expect(rules).toContain('isFounder()');
    expect(rules).toContain("incoming().status == 'VERIFIED_BY_FOUNDER'");
  });

  it('7 & 8. Enforces senderId == auth.uid and parent channel Master Gate on chat_messages', () => {
    expect(rules).toContain('incoming().senderId == request.auth.uid');
    expect(rules).toContain('canAccessChannel(incoming().channelId)');
  });

  it('9. Locks audit_logs, activity_verifications, and ticket messages against update/delete', () => {
    const immutableMatches = rules.match(/allow update, delete: if false;/g);
    expect((immutableMatches || []).length).toBeGreaterThanOrEqual(3);
  });

  it('10. Blocks unranked member and non-approved users from submitting activity reports & enforces TeamSpeak proof', () => {
    expect(rules).toContain('isStaffRanked()');
    expect(rules).toContain("userDoc().rankId != 'member'");
    expect(rules).toContain('incoming().hasTeamSpeakProof == true');
    expect(rules).toContain('match /activity_proofs/{reportId}');
    expect(rules).toContain('match /tickets/{ticketId}');
  });

  it('11. Restricts Member ticket creation to their own RANK_REQUEST ticket only', () => {
    expect(rules).toContain('function canCreateTicket(data)');
    expect(rules).toContain("userDoc().rankId != 'member' || data.type == 'RANK_REQUEST'");
    expect(rules).toContain('incoming().userId == request.auth.uid');
    expect(rules).toContain('data.userRankId == userDoc().rankId');
  });

  it('12. Restricts Member rank-request notifications to approved management recipients', () => {
    expect(rules).toContain("incoming().type == 'NEW_RANK_REQUEST_TICKET'");
    expect(rules).toContain("get(/databases/$(database)/documents/users/$(incoming().userId)).data.rankId in ['founder', 'owner', 'manager', 'supervisor']");
    expect(rules).not.toContain("(incoming().type == 'NEW_ACCOUNT_REGISTRATION')");
  });

  it('13. Enforces isValidId() path hardening against ID poisoning', () => {
    expect(rules).toContain("id.matches('^[a-zA-Z0-9_\\\\-]+$')");
  });

  it('14. Keeps private system configuration unavailable to unapproved accounts', () => {
    expect(rules).toContain('allow get: if isValidId(settingId) && (isFounder() || isApprovedStaff());');
    expect(rules).not.toContain("settingId == 'config'");
  });

  it('15. Restricts invitation secrets to the Founder and denies collection listing', () => {
    expect(rules).toContain('match /system_secrets/{secretId}');
    expect(rules).toContain("allow get: if isValidId(secretId) && secretId == 'invitation' && isFounder();");
    expect(rules).toContain('allow list: if false;');
    expect(rules).not.toContain('defaultInvitationCode');
  });

  it('16. Prevents non-Founder accounts from changing the invitation-code enforcement flag', () => {
    expect(rules).toContain('incoming().requireInvitationCode == existing().requireInvitationCode');
  });

  it('19. Rejects unsafe URL schemes in meeting, announcement and document links', () => {
    expect(rules).toContain("function isSafeHttpUrl(value)");
    expect(rules).toContain("data.meetingLink.matches('^https?://.+$')");
    expect(rules).toContain("isSafeHttpUrl(data.attachmentUrl)");
    expect(rules).toContain("isSafeHttpUrl(data.storageUrl)");
  });

  it('18. Hides departments and permission catalog from unapproved accounts', () => {
    expect(rules).toContain("match /departments/{departmentId}");
    expect(rules).toContain("match /permissions/{permissionId}");
    expect(rules).not.toContain("existing().id != ''");
  });

  it('17. Enforces strict server timestamp request.time on create/update', () => {
    expect(rules).toContain('incoming().createdAt == request.time');
    expect(rules).toContain('incoming().updatedAt == request.time');
  });
});
