import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Security Rule Structural & Dirty-Dozen Invariant Verification
 * Verifies that every Dirty Dozen attack vector in security_spec.md has an explicit server-side guard in firestore.rules.
 */
describe('Dirty Dozen Firestore Rules Invariant Audit', () => {
  const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  const authService = fs.readFileSync(path.resolve(process.cwd(), 'src/services/authService.ts'), 'utf8');

  it('keeps Site Founder identity separate and migrates only the legacy founder rank to Supervisor', () => {
    expect(authService).toContain("existingData.rankId === 'founder'");
    expect(authService).toContain("updates.rankId = 'supervisor'");
    expect(authService).toContain("const initialRank = isFounderEmail ? 'supervisor' : 'member'");
    expect(authService).not.toContain("updates.rankId = 'founder'");
    expect(rules).toContain("request.auth.token.email == 'aminjodaie314@gmail.com'");
    expect(rules).toContain("incoming().rankId == 'supervisor'");
  });

  it('allows the verified Site Founder to persist a staff-rank change on their own profile', () => {
    const userRules = rules.slice(
      rules.indexOf('match /users/{userId}'),
      rules.indexOf('match /roles/{roleId}'),
    );
    expect(userRules).toContain('isFounder() ||');
    expect(userRules).toContain("incoming().diff(existing()).affectedKeys().hasOnly(['firstName', 'lastName', 'photoURL', 'teamspeakUsername', 'discordUsername', 'rankId', 'departmentId', 'status', 'updatedAt'])");
  });

  it('1. Blocks self-escalation on registration (forces PENDING + member + 0 mins)', () => {
    expect(rules).toContain("incoming().status == 'PENDING'");
    expect(rules).toContain("incoming().rankId == 'member'");
    expect(rules).toContain('incoming().totalApprovedMinutes == 0');
    expect(authService).toContain("isFounderEmail ? 'APPROVED' : 'PENDING'");
  });

  it('2. Blocks staff from tampering with their own rankId or totalApprovedMinutes', () => {
    expect(rules).toContain('incoming().rankId == existing().rankId');
    expect(rules).toContain('incoming().totalApprovedMinutes == existing().totalApprovedMinutes');
  });

  it('3. Isolates PII and prevents users from rewriting their private email or invitation code', () => {
    expect(rules).toContain('match /private/{docId}');
    expect(rules).toContain("hasPerm('account_management')");
    expect(rules).toContain('notifyDesktop');
    expect(rules).toContain('notifyEmail');
    expect(rules).toContain("'notifyEmail', 'updatedAt'");
    expect(rules).toContain("incoming().diff(existing()).affectedKeys().hasOnly([");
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

  it('supports the online/offline activity session lifecycle with owner-only completion', () => {
    const sessionRules = rules.slice(
      rules.indexOf('match /activity_sessions/{sessionId}'),
      rules.indexOf('match /activity_reports/{reportId}'),
    );
    expect(sessionRules).toContain("incoming().status == 'OPEN'");
    expect(sessionRules).toContain("incoming().status == 'COMPLETED'");
    expect(sessionRules).toContain("incoming().durationMinutes == incoming().endMinutes - existing().startMinutes");
    expect(sessionRules).toContain("incoming().startProofDataUrl");
    expect(sessionRules).toContain("incoming().endProofFileName");
  });

  it('10. Blocks unranked member and non-approved users from submitting activity reports & enforces TeamSpeak proof', () => {
    expect(rules).toContain('isStaffRanked()');
    expect(rules).toContain("userDoc().rankId != 'member'");
    expect(rules).toContain('incoming().hasTeamSpeakProof == true');
    expect(rules).toContain('match /activity_proofs/{reportId}');
    expect(rules).toContain('match /tickets/{ticketId}');
  });

  it('11. Enforces isValidId() path hardening against ID poisoning', () => {
    expect(rules).toContain("id.matches('^[a-zA-Z0-9_\\\\-]+$')");
  });

  it('14. Restricts rank-request notifications to approved management recipients', () => {
    expect(rules).toContain('function isManagementUser(uid)');
    expect(rules).toContain("isManagementUser(incoming().userId)");
  });

  it('13. Prevents arbitrary signed-in users from creating registration notifications for other accounts', () => {
    const notificationRules = rules.slice(
      rules.indexOf('match /notifications/{notificationId}'),
      rules.indexOf('match /chat_channels/{channelId}'),
    );
    expect(notificationRules).not.toContain("incoming().type == 'NEW_ACCOUNT_REGISTRATION'");
    expect(notificationRules).toContain("isApprovedStaff() && incoming().userId == request.auth.uid");
  });

  it('12. Enforces strict server timestamp request.time on create/update', () => {
    expect(rules).toContain('incoming().createdAt == request.time');
    expect(rules).toContain('incoming().updatedAt == request.time');
  });
});
