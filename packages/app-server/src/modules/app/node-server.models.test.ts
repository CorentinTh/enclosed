import type { AddressInfo } from 'node:net';
import { connect, constants } from 'node:http2';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { afterEach, describe, expect, test } from 'vitest';
import { overrideConfig } from './config/config.test-utils';
import { getNodeServerOptions } from './node-server.models';

const closeCallbacks: (() => void)[] = [];

afterEach(() => {
  closeCallbacks.splice(0).forEach(close => close());
});

async function startServer({ useHttp2 }: { useHttp2: boolean }) {
  const app = new Hono().get('/', context => context.text('ok'));
  const config = overrideConfig({ server: { useHttp2 } });

  const { port } = await new Promise<AddressInfo>((resolve) => {
    const server = serve({ fetch: app.fetch, port: 0, hostname: '127.0.0.1', ...getNodeServerOptions({ config }) }, resolve);
    closeCallbacks.push(() => server.close());
  });

  return { url: `http://127.0.0.1:${port}` };
}

async function getStatusOverHttp2({ url }: { url: string }) {
  const client = connect(url);
  closeCallbacks.push(() => client.close());

  return new Promise<number>((resolve, reject) => {
    client.on('error', reject);
    client.request({ [constants.HTTP2_HEADER_PATH]: '/' })
      .on('response', headers => resolve(Number(headers[constants.HTTP2_HEADER_STATUS])))
      .on('error', reject)
      .resume()
      .end();
  });
}

describe('node server options', () => {
  test('by default the server answers HTTP/1.1 requests', async () => {
    const { url } = await startServer({ useHttp2: false });
    const response = await fetch(url);

    expect(response.status).to.eql(200);
  });

  test('when HTTP/2 is enabled without HTTPS, the server answers cleartext HTTP/2 requests', async () => {
    const { url } = await startServer({ useHttp2: true });

    expect(await getStatusOverHttp2({ url })).to.eql(200);
  });

  test('when HTTP/2 is enabled with HTTPS, clients without HTTP/2 can still connect', () => {
    const config = overrideConfig({ server: { useHttps: true, useHttp2: true, https: { key: 'key', cert: 'cert' } } });

    expect(getNodeServerOptions({ config }).serverOptions).to.deep.include({ key: 'key', cert: 'cert', allowHTTP1: true });
  });

  test('when only HTTPS is enabled, the certificates are passed to the server', () => {
    const config = overrideConfig({ server: { useHttps: true, https: { key: 'key', cert: 'cert' } } });
    const { serverOptions } = getNodeServerOptions({ config });

    expect(serverOptions).to.deep.include({ key: 'key', cert: 'cert' });
    expect(serverOptions).not.to.have.property('allowHTTP1');
  });
});
