import { describe, expect, it } from 'vitest';
import { CaspianAppError, createAppError, getAppError, toUserMessage } from '../appErrors';

describe('Caspian branded error handling', () => {
  it('maps offline and network failures to the public internet message', () => {
    const error = Object.assign(new Error('request failed'), { code: 'auth/network-request-failed' });
    const result = getAppError(error);
    expect(result.code).toBe('NET-001');
    expect(result.title).toBe('اتصال اینترنت برقرار نیست');
    expect(result.message).not.toContain('Firebase');
  });

  it('maps Firestore permission errors without exposing document paths', () => {
    const error = Object.assign(new Error('Missing or insufficient permissions at users/private'), { code: 'permission-denied' });
    const result = getAppError(error);
    expect(result.code).toBe('ACCESS-001');
    expect(result.message).not.toContain('users/private');
    expect(result.message).not.toContain('Firestore');
  });

  it('does not expose raw backend messages, URLs, or stack details', () => {
    const error = new Error('FirebaseError: failed at https://private-host.example/db/users/123');
    expect(toUserMessage(error)).toBe('در حال حاضر انجام این عملیات ممکن نیست. چند لحظه دیگر دوباره تلاش کنید.');
  });

  it('preserves an explicitly created Caspian application error', () => {
    const error = createAppError('RATE-001');
    expect(error).toBeInstanceOf(CaspianAppError);
    expect(getAppError(error).code).toBe('RATE-001');
  });

  it('keeps safe Persian validation messages readable', () => {
    expect(toUserMessage(new Error('لطفاً رمز عبور معتبر وارد کنید.'), 'INPUT-001')).toBe('لطفاً رمز عبور معتبر وارد کنید.');
  });
});
