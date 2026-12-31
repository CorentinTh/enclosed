import type { ClientHttp2Session } from 'node:http2';
import type { AddressInfo } from 'node:net';
import { connect, constants, createSecureServer as createHttp2SecureServer } from 'node:http2';
import { createServer as createHttpsServer } from 'node:https';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { afterEach, describe, expect, test } from 'vitest';
import { overrideConfig } from './config/config.test-utils';
import { getNodeServerOptions, raiseHttp2ConnectionWindow } from './node-server.models';

const closeCallbacks: (() => void)[] = [];

afterEach(() => {
  closeCallbacks.splice(0).forEach(close => close());
});

async function startServer({ useHttp2 }: { useHttp2: boolean }) {
  const app = new Hono()
    .get('/', context => context.text('ok'))
    .get('/large', context => context.text('a'.repeat(20 * 1024 * 1024)));
  const config = overrideConfig({ server: { useHttp2 } });

  const { port } = await new Promise<AddressInfo>((resolve) => {
    const server = serve({ fetch: app.fetch, port: 0, hostname: '127.0.0.1', ...getNodeServerOptions({ config }) }, resolve);
    raiseHttp2ConnectionWindow({ server });
    closeCallbacks.push(() => server.close());
  });

  return { url: `http://127.0.0.1:${port}` };
}

function connectOverHttp2({ url }: { url: string }) {
  const client = connect(url);
  // The tests do not read the response bodies, close() would wait for them
  closeCallbacks.push(() => client.destroy());

  return client;
}

async function getStatus({ client, path = '/' }: { client: ClientHttp2Session; path?: string }) {
  return new Promise<number>((resolve, reject) => {
    client.on('error', reject);
    client.request({ [constants.HTTP2_HEADER_PATH]: path })
      .on('response', headers => resolve(Number(headers[constants.HTTP2_HEADER_STATUS])))
      .on('error', reject)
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

    expect(await getStatus({ client: connectOverHttp2({ url }) })).to.eql(200);
  });

  test('a large response that is still being sent does not block the other requests of the connection', async () => {
    const { url } = await startServer({ useHttp2: true });
    const client = connectOverHttp2({ url });

    expect(await getStatus({ client, path: '/large' })).to.eql(200);
    expect(await getStatus({ client })).to.eql(200);
  });

  test('clients can send large bodies without waiting for the server after every 64 KiB', async () => {
    const { url } = await startServer({ useHttp2: true });
    const client = connectOverHttp2({ url });
    await getStatus({ client });

    expect(client.remoteSettings.initialWindowSize).to.eql(16 * 1024 * 1024);
    expect(client.state.remoteWindowSize).to.eql(16 * 1024 * 1024);
  });

  test('the number of simultaneous requests of an HTTP/2 connection is limited', async () => {
    const { url } = await startServer({ useHttp2: true });
    const client = connectOverHttp2({ url });
    await getStatus({ client });

    expect(client.remoteSettings.maxConcurrentStreams).to.eql(100);
  });

  test('when HTTP/2 is enabled with HTTPS, clients without HTTP/2 can still connect', () => {
    const config = overrideConfig({ server: { useHttps: true, useHttp2: true, https: { key: 'key', cert: 'cert' } } });
    const { createServer, serverOptions } = getNodeServerOptions({ config });

    expect(createServer).to.eql(createHttp2SecureServer);
    expect(serverOptions).to.deep.include({ key: 'key', cert: 'cert', allowHTTP1: true });
  });

  test('when only HTTPS is enabled, the certificates are passed to the server', () => {
    const config = overrideConfig({ server: { useHttps: true, https: { key: 'key', cert: 'cert' } } });
    const { createServer, serverOptions } = getNodeServerOptions({ config });

    expect(createServer).to.eql(createHttpsServer);
    expect(serverOptions).to.deep.include({ key: 'key', cert: 'cert' });
    expect(serverOptions).not.to.have.property('allowHTTP1');
  });
});
