import type { Server as HttpServer, IncomingMessage } from 'node:http';
import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as syncProtocol from 'y-protocols/sync';
import { WebSocketServer, type WebSocket } from 'ws';
import * as Y from 'yjs';
import { prisma } from './prisma';

const MSG_YJS_SYNC = 0;
const MSG_YJS_AWARENESS = 1;

interface RoomClient {
  socket: WebSocket;
  userId: string;
  userName: string;
  role: 'Owner' | 'Editor' | 'Viewer';
  channelKey: string;
  boardId?: string;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = decodeURIComponent(part.slice(0, idx).trim());
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

export function attachCollaborationWebSocket(server: HttpServer): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws/collab', maxPayload: 4 * 1024 * 1024 });
  const channels = new Map<string, Set<RoomClient>>();
  const boardDocs = new Map<string, Y.Doc>();
  const boardAwareness = new Map<string, awarenessProtocol.Awareness>();

  async function getOrLoadBoardDoc(boardId: string): Promise<Y.Doc | null> {
    const existing = boardDocs.get(boardId);
    if (existing) return existing;

    const board = await prisma.boardDocument.findUnique({
      where: { id: boardId },
      include: { updates: { orderBy: { createdAt: 'asc' } } },
    });
    if (!board) return null;

    const doc = new Y.Doc();
    if (board.yjsState && board.yjsState.length > 0) {
      Y.applyUpdate(doc, new Uint8Array(board.yjsState), 'db-load');
    }
    for (const upd of board.updates) {
      if (upd.updateData.length > 0) {
        Y.applyUpdate(doc, new Uint8Array(upd.updateData), 'db-replay');
      }
    }
    boardDocs.set(boardId, doc);
    return doc;
  }

  wss.on('connection', async (socket: WebSocket, req: IncomingMessage) => {
    try {
      const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
      const boardId = url.searchParams.get('boardId')?.trim();
      const projectId = url.searchParams.get('projectId')?.trim();
      const workspaceId = url.searchParams.get('workspaceId')?.trim();

      // Resolve userId from express-session cookie stored in WebSession
      const cookies = parseCookies(req.headers.cookie);
      const rawSid = cookies['devstudio.sid'] ?? '';
      const sid = rawSid.startsWith('s:') ? rawSid.slice(2).split('.')[0] : rawSid;

      let userId = '';
      if (sid) {
        const sess = await prisma.webSession.findUnique({ where: { id: sid } });
        if (sess && sess.expiresAt > new Date()) {
          const parsed = JSON.parse(sess.data) as { userId?: string };
          userId = parsed.userId ?? '';
        }
      }

      if (!userId) {
        socket.close(1008, 'Authentication required');
        return;
      }

      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) {
        socket.close(1008, 'Unknown user');
        return;
      }

      let channelKey = '';
      let role: 'Owner' | 'Editor' | 'Viewer' = 'Editor';

      if (boardId) {
        const board = await prisma.boardDocument.findUnique({
          where: { id: boardId },
          include: {
            project: {
              include: {
                members: { where: { userId } },
                workspace: { include: { members: { where: { userId } } } },
              },
            },
          },
        });
        const direct = board?.project.members[0];
        const wsMem = board?.project.workspace.members[0];
        if (!board || (!direct && !wsMem)) {
          socket.close(1008, 'Unauthorized');
          return;
        }
        role = direct
          ? (direct.role as 'Owner' | 'Editor' | 'Viewer')
          : wsMem?.role === 'Owner'
            ? 'Owner'
            : 'Editor';
        channelKey = `board:${board.id}`;
      } else if (projectId) {
        channelKey = `project:${projectId}`;
      } else if (workspaceId) {
        channelKey = `workspace:${workspaceId}`;
      } else {
        socket.close(1008, 'Missing channel');
        return;
      }

      const client: RoomClient = {
        socket,
        userId: user.id,
        userName: user.name,
        role,
        channelKey,
        boardId,
      };

      const peers = channels.get(channelKey) ?? new Set<RoomClient>();
      peers.add(client);
      channels.set(channelKey, peers);

      if (boardId) {
        const doc = await getOrLoadBoardDoc(boardId);
        if (doc) {
          const syncEncoder = encoding.createEncoder();
          encoding.writeVarUint(syncEncoder, MSG_YJS_SYNC);
          syncProtocol.writeSyncStep1(syncEncoder, doc);
          socket.send(encoding.toUint8Array(syncEncoder));
        }
      }

      socket.send(
        JSON.stringify({
          type: 'room-ready',
          boardId,
          projectId,
          workspaceId,
          onlineUserIds: Array.from(peers).map((p) => p.userId),
        }),
      );

      socket.on('message', async (data, isBinary) => {
        if (isBinary && boardId) {
          const doc = await getOrLoadBoardDoc(boardId);
          if (!doc) return;
          const bytes =
            data instanceof Buffer
              ? new Uint8Array(data)
              : new Uint8Array(data as ArrayBuffer);
          const decoder = decoding.createDecoder(bytes);
          const msgType = decoding.readVarUint(decoder);

          if (msgType === MSG_YJS_SYNC) {
            const syncMsgType = decoding.readVarUint(decoder);
            if (syncMsgType === syncProtocol.messageYjsSyncStep1) {
              const replyDecoder = decoding.createDecoder(bytes);
              decoding.readVarUint(replyDecoder);
              const enc = encoding.createEncoder();
              encoding.writeVarUint(enc, MSG_YJS_SYNC);
              syncProtocol.readSyncMessage(replyDecoder, enc, doc, client);
              if (encoding.length(enc) > 1) socket.send(encoding.toUint8Array(enc));
            } else if (
              syncMsgType === syncProtocol.messageYjsSyncStep2 ||
              syncMsgType === syncProtocol.messageYjsUpdate
            ) {
              if (client.role === 'Viewer') {
                socket.send(JSON.stringify({ type: 'error', message: 'Viewers are read-only.' }));
                return;
              }
              const updateBytes = decoding.readVarUint8Array(decoder);
              Y.applyUpdate(doc, updateBytes, 'ws-client');
              await prisma.documentUpdate.create({
                data: {
                  documentId: boardId,
                  userId: client.userId,
                  updateData: Buffer.from(updateBytes),
                },
              });

              const bEnc = encoding.createEncoder();
              encoding.writeVarUint(bEnc, MSG_YJS_SYNC);
              syncProtocol.writeUpdate(bEnc, updateBytes);
              const out = encoding.toUint8Array(bEnc);
              for (const peer of peers) {
                if (peer !== client && peer.socket.readyState === peer.socket.OPEN) {
                  peer.socket.send(out, { binary: true });
                }
              }
            }
          } else if (msgType === MSG_YJS_AWARENESS) {
            let awareness = boardAwareness.get(boardId);
            if (!awareness) {
              awareness = new awarenessProtocol.Awareness(doc);
              boardAwareness.set(boardId, awareness);
            }
            awarenessProtocol.applyAwarenessUpdate(
              awareness,
              decoding.readVarUint8Array(decoder),
              client,
            );
            for (const peer of peers) {
              if (peer !== client && peer.socket.readyState === peer.socket.OPEN) {
                peer.socket.send(bytes, { binary: true });
              }
            }
          }
          return;
        }

        for (const peer of peers) {
          if (peer !== client && peer.socket.readyState === peer.socket.OPEN) {
            peer.socket.send(data, { binary: isBinary });
          }
        }
      });

      socket.on('close', () => {
        peers.delete(client);
        if (peers.size === 0) channels.delete(channelKey);
      });
    } catch {
      socket.close(1011, 'Collaboration error');
    }
  });

  return wss;
}
