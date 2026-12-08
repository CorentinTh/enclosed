import { afterEach, describe, expect, test, vi } from 'vitest';
import { buildViewNotePagePath, createRandomPassword } from './notes.models';

describe('notes models', () => {
  describe('createRandomPassword', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    test('the generated password has the requested length, 16 characters by default', () => {
      expect(createRandomPassword().length).toBe(16);
      expect(createRandomPassword({ length: 32 }).length).toBe(32);
      expect(createRandomPassword({ length: 1 }).length).toBe(1);
    });

    test('the generated password only contains letters, digits and the supported special characters', () => {
      expect(createRandomPassword({ length: 256 })).toMatch(/^[\w!@#$%^&*()+]{256}$/);
    });

    test('the password characters are drawn from the cryptographically secure random generator, not Math.random', () => {
      const getRandomValuesSpy = vi.spyOn(globalThis.crypto, 'getRandomValues');
      const mathRandomSpy = vi.spyOn(Math, 'random');

      createRandomPassword({ length: 16 });

      expect(getRandomValuesSpy).toHaveBeenCalled();
      expect(mathRandomSpy).not.toHaveBeenCalled();
    });

    test('random bytes that would bias the character distribution are discarded', () => {
      // The 74 characters corpus fits 3 times in a byte (0-221), bytes 222-255 would over-represent the first characters
      const bytes = [0, 73, 74, 221, 222, 255, 1];
      const getRandomValues = <T extends Uint8Array>(array: T): T => {
        array.set(bytes.splice(0, array.length));
        return array;
      };

      expect(createRandomPassword({ length: 5, getRandomValues })).toBe('a+a+b');
    });
  });

  describe('buildViewNotePagePath', () => {
    describe('when self-hosting, user can configure a prefix for the view note page', () => {
      test('for nullish or empty prefix, the path is /:noteId', () => {
        expect(buildViewNotePagePath({ prefix: null })).toBe('/:noteId');
        expect(buildViewNotePagePath({ prefix: '' })).toBe('/:noteId');
        expect(buildViewNotePagePath({ prefix: '/' })).toBe('/:noteId');
        expect(buildViewNotePagePath({ prefix: undefined })).toBe('/:noteId');
        expect(buildViewNotePagePath({ })).toBe('/:noteId');
      });

      test('for a non-empty prefix, the prefix is prepended to the noteId param', () => {
        expect(buildViewNotePagePath({ prefix: 'test' })).toBe('/test/:noteId');
        expect(buildViewNotePagePath({ prefix: '/test' })).toBe('/test/:noteId');
        expect(buildViewNotePagePath({ prefix: 'test/' })).toBe('/test/:noteId');
        expect(buildViewNotePagePath({ prefix: '/test/' })).toBe('/test/:noteId');
        expect(buildViewNotePagePath({ prefix: 'test/prefix' })).toBe('/test/prefix/:noteId');
        expect(buildViewNotePagePath({ prefix: 'test/prefix/' })).toBe('/test/prefix/:noteId');
        expect(buildViewNotePagePath({ prefix: '/test/prefix' })).toBe('/test/prefix/:noteId');
        expect(buildViewNotePagePath({ prefix: '/test/prefix/' })).toBe('/test/prefix/:noteId');
      });
    });
  });
});
