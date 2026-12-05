import type { IncomingMessage } from 'node:http';
import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as syncProtocol from 'y-protocols/sync';
import { WebSocketServer, type WebSocket } from 'ws';
import * as Y from 'yjs';

const MSG_SYNC = 0;
const MSG_AWARENESS = 1;
const MSG_QUERY_AWARENESS = 3;
const ROOM_IDLE_TTL_MS = 15 * 60 * 1000;

interface YjsRoom {
  name: string;
  doc: Y.Doc;
  awareness: awarenessProtocol.Awareness;
  conns: Map<WebSocket, Set<number>>;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
}

function toUint8Array(data: unknown): Uint8Array {
  if (data instanceof Uint8Array) return data;
  if (Array.isArray(data)) return Buffer.concat(data);
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  return new Uint8Array(0);
}

function sendBinary(ws: WebSocket, payload: Uint8Array): void {
  if (ws.readyState === ws.OPEN) {
    ws.send(payload, { binary: true }, (err) => {
      if (err) {
        ws.close();
      }
    });
  }
}

function extractRoomName(reqUrl: string | undefined): string {
  const url = new URL(reqUrl ?? '/', 'http://localhost');
  const trimmed = url.pathname.replace(/^\/yjs\/?/, '').replace(/^\/+/, '');
  return decodeURIComponent(trimmed || 'default-room');
}

/**
 * Creates a standard y-websocket-compatible WebSocketServer (noServer mode)
 * that shares rooms and awareness across connected clients.
 */
export function createYjsSyncServer(): WebSocketServer {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 4 * 1024 * 1024,
  });
  const rooms = new Map<string, YjsRoom>();

  function getOrCreateRoom(name: string): YjsRoom {
    const existing = rooms.get(name);
    if (existing) {
      if (existing.cleanupTimer) {
        clearTimeout(existing.cleanupTimer);
        existing.cleanupTimer = null;
      }
      return existing;
    }

    const doc = new Y.Doc();
    const awareness = new awarenessProtocol.Awareness(doc);
    awareness.setLocalState(null);

    const room: YjsRoom = {
      name,
      doc,
      awareness,
      conns: new Map(),
      cleanupTimer: null,
    };

    doc.on('update', (update: Uint8Array, origin: unknown) => {
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MSG_SYNC);
      syncProtocol.writeUpdate(encoder, update);
      const payload = encoding.toUint8Array(encoder);
      for (const client of room.conns.keys()) {
        if (client !== origin) {
          sendBinary(client, payload);
        }
      }
    });

    awareness.on(
      'update',
      (
        {
          added,
          updated,
          removed,
        }: { added: number[]; updated: number[]; removed: number[] },
        origin: unknown,
      ) => {
        const changed = added.concat(updated, removed);
        if (origin && room.conns.has(origin as WebSocket)) {
          const controlled = room.conns.get(origin as WebSocket)!;
          for (const id of added) controlled.add(id);
          for (const id of removed) controlled.delete(id);
        }

        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, MSG_AWARENESS);
        encoding.writeVarUint8Array(
          encoder,
          awarenessProtocol.encodeAwarenessUpdate(awareness, changed),
        );
        const payload = encoding.toUint8Array(encoder);
        for (const client of room.conns.keys()) {
          if (client !== origin) {
            sendBinary(client, payload);
          }
        }
      },
    );

    rooms.set(name, room);
    return room;
  }

  wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    const roomName = extractRoomName(req.url);
    const room = getOrCreateRoom(roomName);
    room.conns.set(ws, new Set());

    const syncStep1Encoder = encoding.createEncoder();
    encoding.writeVarUint(syncStep1Encoder, MSG_SYNC);
    syncProtocol.writeSyncStep1(syncStep1Encoder, room.doc);
    sendBinary(ws, encoding.toUint8Array(syncStep1Encoder));

    const awarenessStates = room.awareness.getStates();
    if (awarenessStates.size > 0) {
      const awarenessEncoder = encoding.createEncoder();
      encoding.writeVarUint(awarenessEncoder, MSG_AWARENESS);
      encoding.writeVarUint8Array(
        awarenessEncoder,
        awarenessProtocol.encodeAwarenessUpdate(
          room.awareness,
          Array.from(awarenessStates.keys()),
        ),
      );
      sendBinary(ws, encoding.toUint8Array(awarenessEncoder));
    }

    ws.on('message', (data) => {
      try {
        const bytes = toUint8Array(data);
        if (bytes.byteLength === 0) return;
        const decoder = decoding.createDecoder(bytes);
        const msgType = decoding.readVarUint(decoder);

        if (msgType === MSG_SYNC) {
          const replyEncoder = encoding.createEncoder();
          encoding.writeVarUint(replyEncoder, MSG_SYNC);
          syncProtocol.readSyncMessage(decoder, replyEncoder, room.doc, ws);
          if (encoding.length(replyEncoder) > 1) {
            sendBinary(ws, encoding.toUint8Array(replyEncoder));
          }
        } else if (msgType === MSG_AWARENESS) {
          awarenessProtocol.applyAwarenessUpdate(
            room.awareness,
            decoding.readVarUint8Array(decoder),
            ws,
          );
        } else if (msgType === MSG_QUERY_AWARENESS) {
          const keys = Array.from(room.awareness.getStates().keys());
          if (keys.length > 0) {
            const awarenessEncoder = encoding.createEncoder();
            encoding.writeVarUint(awarenessEncoder, MSG_AWARENESS);
            encoding.writeVarUint8Array(
              awarenessEncoder,
              awarenessProtocol.encodeAwarenessUpdate(room.awareness, keys),
            );
            sendBinary(ws, encoding.toUint8Array(awarenessEncoder));
          }
        }
      } catch (err) {
        console.error('[yjsSync] Failed to process message:', err);
      }
    });

    ws.on('close', () => {
      const controlled = room.conns.get(ws);
      room.conns.delete(ws);
      if (controlled && controlled.size > 0) {
        awarenessProtocol.removeAwarenessStates(
          room.awareness,
          Array.from(controlled),
          null,
        );
      }
      if (room.conns.size === 0) {
        room.cleanupTimer = setTimeout(() => {
          if (room.conns.size === 0) {
            room.awareness.destroy();
            room.doc.destroy();
            rooms.delete(room.name);
          }
        }, ROOM_IDLE_TTL_MS);
      }
    });
  });

  return wss;
}
