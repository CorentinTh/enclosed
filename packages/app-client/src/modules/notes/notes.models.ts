import { joinUrlPaths } from '@corentinth/chisels';

export { createRandomPassword };

function createRandomPassword({
  length = 16,
  getRandomValues = array => globalThis.crypto.getRandomValues(array),
}: {
  length?: number;
  getRandomValues?: (array: Uint8Array) => Uint8Array;
} = {}): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz';
  const numbers = '0123456789';
  const specialChars = '!@#$%^&*()_+';

  const corpus = alphabet + alphabet.toUpperCase() + numbers + specialChars;

  // Bytes above the largest multiple of the corpus length are discarded so that every character is equally likely (no modulo bias)
  const maxUnbiasedByte = 256 - (256 % corpus.length);

  let password = '';

  while (password.length < length) {
    const [randomByte] = getRandomValues(new Uint8Array(1));

    if (randomByte !== undefined && randomByte < maxUnbiasedByte) {
      password += corpus[randomByte % corpus.length];
    }
  }

  return password;
}

export function buildViewNotePagePath({ prefix }: { prefix?: string | null }): string {
  const noteIdParam = '/:noteId';

  if (!prefix || prefix === '' || prefix === '/') {
    return noteIdParam;
  }

  return `/${joinUrlPaths(prefix, noteIdParam)}`;
}
