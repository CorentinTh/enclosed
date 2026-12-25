import type { Config } from '../config/config.types';
import bcrypt from 'bcryptjs';
import { decode, sign, verify } from 'hono/jwt';
import { getUserByEmail } from '../users/users.repository';

export { arePasswordsMatching, createJwtToken, isJwtValid };

async function arePasswordsMatching({ password, passwordHash }: { password: string; passwordHash: string }) {
  return await bcrypt.compare(password, passwordHash);
}

type AuthUser = Config['authentication']['authUsers'][number];

const encoder = new TextEncoder();
const sessionSalt = encoder.encode('enclosed/session/v1').slice().buffer;

async function deriveSessionKey(jwtSecret: string, user: AuthUser) {
  const secret = await crypto.subtle.importKey('raw', encoder.encode(jwtSecret), 'HKDF', false, ['deriveKey']);
  const info = encoder.encode(JSON.stringify([user.email, user.passwordHash])).slice().buffer;

  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: sessionSalt, info },
    secret,
    { name: 'HMAC', hash: 'SHA-256', length: 256 },
    false,
    ['sign', 'verify'],
  );
}

async function createJwtToken({ jwtSecret, durationSec, user }: { jwtSecret: string; durationSec: number; user: AuthUser }) {
  const key = await deriveSessionKey(jwtSecret, user);
  const exp = Math.floor(Date.now() / 1000) + durationSec;
  const token = await sign({ sub: user.email, exp }, key, 'HS256');

  return { token };
}

async function isJwtValid({ token, jwtSecret, authUsers }: { token: string; jwtSecret: string; authUsers: AuthUser[] }) {
  try {
    // The subject only selects a candidate key. Trust claims after verification.
    const { payload: { sub } } = decode(token);
    if (typeof sub !== 'string') {
      return false;
    }

    const { user } = getUserByEmail({ email: sub, authUsers });
    if (!user) {
      return false;
    }

    const key = await deriveSessionKey(jwtSecret, user);
    const claims = await verify(token, key, 'HS256');
    return claims.sub === user.email && Number.isSafeInteger(claims.exp);
  } catch (_error) {
    return false;
  }
}
