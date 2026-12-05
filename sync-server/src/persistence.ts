import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import * as Y from 'yjs';

export interface BinaryPersistenceAdapter {
  bindState: (docName: string, ydoc: Y.Doc) => Promise<void>;
  writeState: (docName: string, ydoc: Y.Doc) => Promise<void>;
}

function sanitizeRoomName(docName: string): string {
  return docName.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export function createBinaryFilePersistence(
  storagePath: string,
): BinaryPersistenceAdapter {
  const pendingWrites = new Map<string, ReturnType<typeof setTimeout>>();

  const getFilePath = (docName: string) =>
    path.join(storagePath, `${sanitizeRoomName(docName)}.bin`);

  const persistSnapshot = async (docName: string, ydoc: Y.Doc) => {
    await mkdir(storagePath, { recursive: true });
    const update = Y.encodeStateAsUpdate(ydoc);
    await writeFile(getFilePath(docName), Buffer.from(update));
  };

  return {
    bindState: async (docName: string, ydoc: Y.Doc) => {
      await mkdir(storagePath, { recursive: true });
      const filePath = getFilePath(docName);

      try {
        const raw = await readFile(filePath);
        if (raw.byteLength > 0) {
          Y.applyUpdate(ydoc, new Uint8Array(raw));
        }
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code;
        if (code !== 'ENOENT') {
          console.error(`[sync-server] Failed to load state for ${docName}:`, err);
        }
      }

      ydoc.on('update', () => {
        const existing = pendingWrites.get(docName);
        if (existing) clearTimeout(existing);

        const timer = setTimeout(() => {
          pendingWrites.delete(docName);
          void persistSnapshot(docName, ydoc).catch((err) => {
            console.error(
              `[sync-server] Failed to persist update for ${docName}:`,
              err,
            );
          });
        }, 250);

        pendingWrites.set(docName, timer);
      });
    },

    writeState: async (docName: string, ydoc: Y.Doc) => {
      const existing = pendingWrites.get(docName);
      if (existing) {
        clearTimeout(existing);
        pendingWrites.delete(docName);
      }
      await persistSnapshot(docName, ydoc);
    },
  };
}
