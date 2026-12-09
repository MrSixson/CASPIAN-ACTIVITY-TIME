# Caspian Activity Time — Security Specification & Threat Model

## 1. Data Invariants
1. **Self-Registration Integrity**: A newly registered non-Founder user (`users/{uid}`) MUST start with `status == "PENDING"`, `rankId == "member"`, and `totalApprovedMinutes == 0` (unless the user is the verified Founder bootstrap email). Users can never self-assign elevated staff ranks.
2. **PII Isolation**: User email addresses and invitation codes live exclusively in `/users/{uid}/private/info` and are readable ONLY by the owner or users holding `account_management` / Founder status.
3. **Self-Approval Prevention**: No user (`request.auth.uid`) may review, approve, reject, or founder-verify an `activity_reports/{reportId}` document where `resource.data.userId == request.auth.uid`.
4. **Verification Hierarchy**: Only users with `founder_verification` and `rankId == "founder"` (`isFounder()`) can approve or reject activity reports (`VERIFIED_BY_FOUNDER`, `APPROVED`, `REJECTED`).
5. **Immutable Audit & Verification Trails**: `audit_logs`, `activity_verifications`, and `tickets/{ticketId}/messages` are strictly append-only (`update` and `delete` are permanently denied for all users).
6. **Channel Master Gate**: `chat_messages` writes and reads require verifying membership/rank access against the parent `chat_channels/{channelId}` document, and `senderId` must equal `request.auth.uid`.
7. **Staff-Ranked & Proof Gate**: Only `APPROVED` users with a staff rank (`rankId != "member"`, i.e. `isStaffRanked()`) may submit `activity_reports`, and every new report requires `hasTeamSpeakProof == true` with a paired `/activity_proofs/{reportId}` image.
8. **Temporal Integrity**: `createdAt`, `updatedAt`, and `timestamp` fields on all server-tracked documents must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Escalation on Registration**: User creates `/users/{uid}` with `rankId: "founder"` (non-founder email).
2. **Profile Rank Tampering**: Approved Staff or Member updates `/users/{uid}` changing `rankId` to `"administrator"` or `totalApprovedMinutes` to `99999`.
3. **PII Cross-Read**: Regular Staff attempts `get` on `/users/{otherUid}/private/info`.
4. **Shadow Field Injection**: User creates `/activity_reports/{id}` with an undeclared field `isVerified: true`.
5. **Self-Approval Attack**: Manager updates their own `/activity_reports/{id}` (`userId == auth.uid`) setting `status: "APPROVED"`.
6. **Privilege Shortcutting**: Non-founder user without `isFounder()` & `founder_verification` attempts to update a report to `status: "VERIFIED_BY_FOUNDER"` or `"REJECTED"`.
7. **Identity Spoofing in Chat**: Staff sends `/chat_messages/{id}` with `senderId: "other-user-uid"`.
8. **Restricted Channel Breach**: Helper sends a message to `management-only` channel where `allowedRankIds` excludes `"helper"`.
9. **Audit Log Tampering**: Administrator attempts to `update` or `delete` an entry in `/audit_logs/{id}`.
10. **Unranked Member Bypass**: User with `rankId == "member"` (or `status == "PENDING"`) attempts to create an `/activity_reports/{id}` or submit an activity report without TeamSpeak image proof.
11. **ID Poisoning**: User attempts to write `/activity_reports/../../etc/passwd` or a 300-character invalid document ID.
12. **Timestamp Forgery**: User creates `/activity_reports/{id}` with a backdated client timestamp instead of `request.time`.
13. **Notification Recipient Abuse**: A signed-in user attempts to create registration or rank-request notifications addressed to arbitrary users; only approved self-notifications or authorised management workflows with management recipients are allowed.
