import type { ServerType } from '@hono/node-server';
import type { ServerHttp2Session } from 'node:http2';
import type { Config } from './config/config.types';
import { createSecureServer as createHttp2SecureServer, createServer as createHttp2Server } from 'node:http2';
import { createServer as createHttpsServer } from 'node:https';

export { getNodeServerOptions, raiseHttp2ConnectionWindow };

// The default of 64 KiB makes large uploads slow, and so time out, on connections with latency
const http2WindowSizeInBytes = 16 * 1024 * 1024;

const http2ServerOptions = {
  // In MB. Pending response data counts, so with the default of 10 a large note being downloaded makes the server refuse
  // the other requests of the same connection
  maxSessionMemory: 1024,
  // The memory limit no longer stops a client from opening thousands of requests, so limit those
  settings: { initialWindowSize: http2WindowSizeInBytes, maxConcurrentStreams: 100 },
};

function getNodeServerOptions({ config }: { config: Config }) {
  const { useHttps, useHttp2, https } = config.server;

  if (useHttps && useHttp2) {
    // Clients that do not negotiate HTTP/2 fall back to HTTP/1.1
    return { createServer: createHttp2SecureServer, serverOptions: { ...https, ...http2ServerOptions, allowHTTP1: true } };
  }

  if (useHttps) {
    return { createServer: createHttpsServer, serverOptions: https };
  }

  if (useHttp2) {
    return { createServer: createHttp2Server, serverOptions: http2ServerOptions };
  }

  return {};
}

// The initialWindowSize setting only applies to single requests. The server option for the window of the connection,
// connectionWindowSize, needs Node.js 26.11. HTTP/1.1 servers never emit this event
function raiseHttp2ConnectionWindow({ server }: { server: ServerType }) {
  server.on('session', (session: ServerHttp2Session) => session.setLocalWindowSize(http2WindowSizeInBytes));
}
