import type { Config } from './config/config.types';
import { createSecureServer as createHttp2SecureServer, createServer as createHttp2Server } from 'node:http2';
import { createServer as createHttpsServer } from 'node:https';

export { getNodeServerOptions };

function getNodeServerOptions({ config }: { config: Config }) {
  const { useHttps, useHttp2, https } = config.server;

  if (useHttps && useHttp2) {
    // Clients that do not negotiate HTTP/2 fall back to HTTP/1.1
    return { createServer: createHttp2SecureServer, serverOptions: { ...https, allowHTTP1: true } };
  }

  if (useHttps) {
    return { createServer: createHttpsServer, serverOptions: https };
  }

  if (useHttp2) {
    return { createServer: createHttp2Server };
  }

  return {};
}
