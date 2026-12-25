import bcrypt from 'bcryptjs';
import { describe, expect, test } from 'vitest';
import { createMemoryStorage } from '../../../storage/factories/memory.storage';
import { overrideConfig } from '../../config/config.test-utils';
import { createServer } from '../../server';

const user = {
  email: 'foo@example.com',
  passwordHash: '$2a$10$rdGlTDCu0pAFx43nOw3bterqyIMIjj3WHekKe6Uo6aBby8sDum7Q.', // 'super-secure-pwd'
};

describe('session lifecycle through login and protected note routes', () => {
  test('applying account changes revokes only affected sessions and permits a fresh login', async () => {
    const { storage } = createMemoryStorage();
    function createApp(authUsers: typeof user[]) {
      return createServer({
        storageFactory: () => ({ storage }),
        config: overrideConfig({
          public: { isAuthenticationRequired: true },
          authentication: { jwtSecret: 'test-session-secret', authUsers },
        }),
      }).app;
    }

    async function login(app: ReturnType<typeof createApp>, email = user.email) {
      const response = await app.request('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: 'super-secure-pwd' }),
      });
      expect(response.status).toBe(200);
      return response.json<{ accessToken: string }>();
    }

    function createNote(app: ReturnType<typeof createApp>, accessToken: string) {
      return app.request('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${accessToken}` },
        body: JSON.stringify({
          payload: '<encrypted-content>',
          deleteAfterReading: false,
          ttlInSeconds: 600,
          encryptionAlgorithm: 'aes-256-gcm',
          serializationFormat: 'cbor-array',
          isPublic: false,
        }),
      });
    }

    const otherUser = { ...user, email: 'other@example.com' };
    const originalApp = createApp([user, otherUser]);
    const { accessToken } = await login(originalApp);
    const { accessToken: otherAccessToken } = await login(originalApp, otherUser.email);
    const response = await createNote(originalApp, accessToken);
    expect(response.status).toBe(200);
    const { noteId } = await response.json<{ noteId: string }>();

    const removedApp = createApp([otherUser]);
    expect((await createNote(removedApp, accessToken)).status).toBe(401);
    expect((await removedApp.request(`/api/notes/${noteId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })).status).toBe(401);
    expect((await createNote(removedApp, otherAccessToken)).status).toBe(200);

    // A new bcrypt salt changes the account's session binding even for the same password.
    const updatedUser = {
      ...user,
      passwordHash: await bcrypt.hash('super-secure-pwd', 4),
    };
    const changedApp = createApp([updatedUser, otherUser]);
    expect((await createNote(changedApp, accessToken)).status).toBe(401);
    expect((await createNote(changedApp, otherAccessToken)).status).toBe(200);
    const { accessToken: freshAccessToken } = await login(changedApp);
    expect((await createNote(changedApp, freshAccessToken)).status).toBe(200);
    expect((await changedApp.request(`/api/notes/${noteId}`, {
      headers: { Authorization: `Bearer ${freshAccessToken}` },
    })).status).toBe(200);
  });
});
