import { afterEach, describe, expect, test, vi } from 'vitest';
import { apiClient } from './api.client';
import { isApiClientErrorWithCode, isApiClientErrorWithStatusCode } from './api.models';

function stubFetchResponse({ body, status, contentType }: { body: string; status: number; contentType: string }) {
  vi.stubGlobal('fetch', async () => new Response(body, { status, headers: { 'content-type': contentType } }));
}

async function getApiClientError(): Promise<unknown> {
  return apiClient({ path: 'api/notes/foo', method: 'GET', baseUrl: 'http://localhost' }).catch(error => error);
}

describe('api client', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('apiClient', () => {
    test('when the api responds with a json error, the parsed body is exposed on the thrown error', async () => {
      stubFetchResponse({
        body: JSON.stringify({ error: { code: 'note.not_found', message: 'Note not found' } }),
        status: 404,
        contentType: 'application/json',
      });

      const error = await getApiClientError();

      expect(error).to.be.instanceOf(Error);
      expect((error as { response: unknown }).response).to.eql({
        status: 404,
        body: { error: { code: 'note.not_found', message: 'Note not found' } },
      });
    });

    test('errors thrown by the api client can be identified by their status code and error code', async () => {
      stubFetchResponse({
        body: JSON.stringify({ error: { code: 'note.not_found', message: 'Note not found' } }),
        status: 404,
        contentType: 'application/json',
      });

      const error = await getApiClientError();

      expect(isApiClientErrorWithStatusCode({ error, statusCode: 404 })).to.eql(true);
      expect(isApiClientErrorWithCode({ error, code: 'note.not_found' })).to.eql(true);
      expect(isApiClientErrorWithCode({ error, code: 'note.payload_too_large' })).to.eql(false);
    });

    test('when the api responds with a non-json error, the raw text body is exposed on the thrown error', async () => {
      stubFetchResponse({
        body: 'Too many requests',
        status: 429,
        contentType: 'text/plain',
      });

      const error = await getApiClientError();

      expect((error as { response: unknown }).response).to.eql({
        status: 429,
        body: 'Too many requests',
      });
    });

    test('when the api responds with an empty error body, the status code is still exposed on the thrown error', async () => {
      stubFetchResponse({
        body: '',
        status: 500,
        contentType: 'application/json',
      });

      const error = await getApiClientError();

      expect((error as { response: unknown }).response).to.eql({
        status: 500,
        body: '',
      });
      expect(isApiClientErrorWithStatusCode({ error, statusCode: 500 })).to.eql(true);
      expect(isApiClientErrorWithCode({ error, code: 'note.not_found' })).to.eql(false);
    });

    test('when the api responds successfully, the parsed json body is returned', async () => {
      stubFetchResponse({
        body: JSON.stringify({ note: { payload: 'foo' } }),
        status: 200,
        contentType: 'application/json',
      });

      const data = await apiClient({ path: 'api/notes/foo', method: 'GET', baseUrl: 'http://localhost' });

      expect(data).to.eql({ note: { payload: 'foo' } });
    });
  });
});
