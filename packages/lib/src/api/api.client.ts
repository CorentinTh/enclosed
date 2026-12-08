import { ofetch } from 'ofetch';
import { DEFAULT_API_BASE_URL } from './api.constants';

export { apiClient };

async function apiClient<T>({
  path,
  method,
  body,
  baseUrl = DEFAULT_API_BASE_URL,
}: {
  path: string;
  method: string;
  body?: Record<string, unknown>;
  baseUrl?: string;
}): Promise<T> {
  const data = await ofetch<T>(
    path,
    {
      method,
      body,
      baseURL: baseUrl,
      onResponseError: async ({ response }) => {
        // ofetch has already read and parsed the response body (json or text) by the time
        // this hook runs, so it is taken from `response._data` instead of re-reading the stream
        throw Object.assign(
          new Error('Failed to make API request'),
          {
            response: {
              status: response.status,
              body: response._data,
            },
          },
        );
      },
    },
  );

  return data;
}
