import http from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  docs,
  setPersistence,
  setupWSConnection,
} from '@y/websocket-server/utils';
import { createAuthorizer, extractAuthParams } from './authorization.js';
import { loadSyncServerConfig } from './config.js';
import { createBinaryFilePersistence } from './persistence.js';

const config = loadSyncServerConfig();
const authorize = createAuthorizer(config);
const persistence = createBinaryFilePersistence(config.storagePath);

setPersistence({
  provider: persistence,
  bindState: persistence.bindState,
  writeState: persistence.writeState,
});

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        status: 'ok',
        activeRooms: docs.size,
        devAuthMode: config.devAuthMode,
      }),
    );
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('DevStudio Yjs WebSocket Sync Server\n');
});

const wss = new WebSocketServer({
  noServer: true,
  maxPayload: config.maxMessageBytes,
});

wss.on('connection', (ws: WebSocket, req: http.IncomingMessage, docName: string) => {
  setupWSConnection(ws, req, { docName });
});

server.on('upgrade', async (req, socket, head) => {
  const origin = req.headers.origin;
  if (
    origin &&
    config.allowedOrigins.length > 0 &&
    !config.allowedOrigins.includes(origin)
  ) {
    socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
    socket.destroy();
    return;
  }

  const { projectId, token } = extractAuthParams(req);
  const authResult = await authorize({
    projectId,
    token,
    origin,
    remoteAddress: req.socket.remoteAddress,
  });

  if (!authResult.authorized) {
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
    socket.destroy();
    return;
  }

  const existingDoc = docs.get(projectId);
  if (existingDoc && existingDoc.conns.size >= config.maxConnectionsPerRoom) {
    socket.write('HTTP/1.1 429 Too Many Requests\r\n\r\n');
    socket.destroy();
    return;
  }

  wss.handleUpgrade(req, socket, head, (ws) => {
    wss.emit('connection', ws, req, projectId);
  });
});

server.listen(config.port, config.host, () => {
  console.log(
    `[sync-server] Listening on ws://${config.host}:${config.port} (devAuthMode=${config.devAuthMode}, storage=${config.storagePath})`,
  );
});
