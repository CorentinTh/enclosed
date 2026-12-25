import { decode, sign } from 'hono/jwt';
import { describe, expect, test } from 'vitest';
import { createJwtToken, isJwtValid } from './auth.services';

const jwtSecret = 'test-jwt-secret';
const user = { email: 'foo@example.com', passwordHash: 'test-password-hash' };

describe('user-bound JWT sessions', () => {
  test('independent instances use their own current configuration', async () => {
    const { token } = await createJwtToken({ jwtSecret, durationSec: 60, user });
    const updated = { ...user, passwordHash: 'replacement' };
    const results = await Promise.all([[{ ...user }], [updated], [], [user]].map(authUsers =>
      isJwtValid({ token, jwtSecret, authUsers })));

    expect(results).toEqual([true, false, false, true]);
  });

  test('restoring the exact credentials restores an unexpired session', async () => {
    const { token } = await createJwtToken({ jwtSecret, durationSec: 60, user });
    const authUsers = [{ ...user }];
    expect(await isJwtValid({ token, jwtSecret, authUsers })).toBe(true);
    authUsers[0]!.passwordHash = 'replacement';
    expect(await isJwtValid({ token, jwtSecret, authUsers })).toBe(false);
    authUsers[0]!.passwordHash = user.passwordHash;
    expect(await isJwtValid({ token, jwtSecret, authUsers })).toBe(true);
  });

  test('a token identifies its user without exposing the password hash', async () => {
    const { token } = await createJwtToken({ jwtSecret, durationSec: 60, user });
    const { payload } = decode(token);

    expect(payload).toEqual({ sub: user.email, exp: expect.any(Number) });
    expect(await isJwtValid({ token, jwtSecret, authUsers: [user] })).toBe(true);
  });

  test.each([
    { name: 'removed user', authUsers: [] },
    { name: 'changed password hash', authUsers: [{ ...user, passwordHash: 'new-password-hash' }] },
    { name: 'different user with the same password hash', authUsers: [{ ...user, email: 'other@example.com' }] },
  ])('a session is rejected for a $name', async ({ authUsers }) => {
    const { token } = await createJwtToken({ jwtSecret, durationSec: 60, user });

    expect(await isJwtValid({ token, jwtSecret, authUsers })).toBe(false);
  });

  test('changing another user preserves the current session', async () => {
    const { token } = await createJwtToken({ jwtSecret, durationSec: 60, user });

    expect(await isJwtValid({ token, jwtSecret, authUsers: [
      { email: 'other@example.com', passwordHash: 'new-password-hash' },
      user,
    ] })).toBe(true);
  });

  test('changing the JWT secret invalidates the session', async () => {
    const { token } = await createJwtToken({ jwtSecret, durationSec: 60, user });

    expect(await isJwtValid({ token, jwtSecret: 'new-secret', authUsers: [user] })).toBe(false);
  });

  test('expired sessions are rejected', async () => {
    const { token } = await createJwtToken({ jwtSecret, durationSec: -60, user });

    expect(await isJwtValid({ token, jwtSecret, authUsers: [user] })).toBe(false);
  });

  test('legacy tokens without a user are rejected', async () => {
    const token = await sign({}, jwtSecret, 'HS256');

    expect(await isJwtValid({ token, jwtSecret, authUsers: [user] })).toBe(false);
  });

  test('an unverified subject alone does not authenticate a user', async () => {
    const token = await sign({ sub: user.email }, jwtSecret, 'HS256');

    expect(await isJwtValid({ token, jwtSecret, authUsers: [user] })).toBe(false);
  });

  test('malformed tokens are rejected without throwing', async () => {
    expect(await isJwtValid({ token: 'invalid-token', jwtSecret, authUsers: [user] })).toBe(false);
  });
});
