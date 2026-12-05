import path from 'node:path';

export interface SyncServerConfig {
  host: string;
  port: number;
  storagePath: string;
  devAuthMode: boolean;
  allowedOrigins: string[];
  maxMessageBytes: number;
  maxConnectionsPerRoom: number;
}

export function loadSyncServerConfig(): SyncServerConfig {
  const host = process.env.SYNC_SERVER_HOST || '0.0.0.0';
  const port = Number(process.env.PORT || process.env.SYNC_SERVER_PORT || 1234);
  const storagePath = path.resolve(
    process.cwd(),
    process.env.SYNC_STORAGE_PATH || './data/yjs-docs',
  );
  const devAuthMode = process.env.SYNC_DEV_AUTH_MODE !== 'false';
  const rawOrigins =
    process.env.SYNC_ALLOWED_ORIGINS ||
    'http://localhost:5173,http://127.0.0.1:5173';
  const allowedOrigins = rawOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    host,
    port,
    storagePath,
    devAuthMode,
    allowedOrigins,
    maxMessageBytes: Number(process.env.SYNC_MAX_MESSAGE_BYTES || 1024 * 1024),
    maxConnectionsPerRoom: Number(process.env.SYNC_MAX_CONN_PER_ROOM || 100),
  };
}
