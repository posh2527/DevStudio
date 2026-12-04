import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import * as Y from 'yjs';
import {
  addConnector,
  addObject,
  createProjectDocument,
  deleteText,
  getConnectors,
  getObject,
  insertText,
  LOCAL_USER_ORIGIN,
  moveObject,
  updateObject,
} from '../../src/collaboration';
import { createBinaryFilePersistence } from '../../sync-server/src/persistence';

function syncDocs(docA: Y.Doc, docB: Y.Doc): void {
  const updateA = Y.encodeStateAsUpdate(docA);
  const updateB = Y.encodeStateAsUpdate(docB);
  Y.applyUpdate(docB, updateA);
  Y.applyUpdate(docA, updateB);
}

test('syncs object creation, independent property updates, and additive movement', () => {
  const { doc: docA } = createProjectDocument();
  const { doc: docB } = createProjectDocument();

  const rect = addObject(docA, {
    boardId: 'board-1',
    type: 'rectangle',
    x: 100,
    y: 50,
    width: 120,
    height: 80,
    fill: '#6366F1',
    stroke: '#818CF8',
    rotation: 0,
    text: 'API Gateway',
    createdBy: 'user-a',
  });

  syncDocs(docA, docB);

  const syncedOnB = getObject(docB, rect.id);
  assert.ok(syncedOnB);
  assert.equal(syncedOnB.x, 100);
  assert.equal(syncedOnB.y, 50);
  assert.equal(syncedOnB.text, 'API Gateway');

  // User B moves object; User A updates fill independently
  moveObject(docB, rect.id, 30, -10);
  updateObject(docA, rect.id, { fill: '#10B981' });

  syncDocs(docA, docB);

  const finalA = getObject(docA, rect.id)!;
  const finalB = getObject(docB, rect.id)!;
  assert.equal(finalA.x, 130);
  assert.equal(finalA.y, 40);
  assert.equal(finalA.fill, '#10B981');
  assert.deepEqual(finalA, finalB);
});

test('merges concurrent Y.Text insertions and deletions', () => {
  const { doc: docA } = createProjectDocument();
  const { doc: docB } = createProjectDocument();

  const note = addObject(docA, {
    boardId: 'board-1',
    type: 'sticky-note',
    x: 10,
    y: 10,
    width: 150,
    height: 100,
    fill: '#F59E0B',
    stroke: '#FDE68A',
    rotation: 0,
    text: 'Hello',
    createdBy: 'user-a',
  });

  syncDocs(docA, docB);

  insertText(docA, note.id, 5, ' World');
  insertText(docB, note.id, 0, '[Note] ');
  syncDocs(docA, docB);

  const mergedA = getObject(docA, note.id)!;
  const mergedB = getObject(docB, note.id)!;
  assert.equal(mergedA.text, '[Note] Hello World');
  assert.equal(mergedB.text, mergedA.text);

  deleteText(docA, note.id, 0, 7);
  syncDocs(docA, docB);
  assert.equal(getObject(docB, note.id)!.text, 'Hello World');
});

test('supports connectors referencing object IDs and tags local transaction origins', () => {
  const { doc } = createProjectDocument();
  const origins: unknown[] = [];
  doc.on('afterTransaction', (tr) => {
    origins.push(tr.origin);
  });

  const a = addObject(doc, {
    boardId: 'board-1',
    type: 'architecture-block',
    x: 0,
    y: 0,
    width: 100,
    height: 60,
    fill: '#1E293B',
    stroke: '#6366F1',
    rotation: 0,
    text: 'Client',
    createdBy: 'user-a',
  });
  const b = addObject(doc, {
    boardId: 'board-1',
    type: 'architecture-block',
    x: 200,
    y: 0,
    width: 100,
    height: 60,
    fill: '#1E293B',
    stroke: '#6366F1',
    rotation: 0,
    text: 'Server',
    createdBy: 'user-a',
  });

  addConnector(doc, {
    boardId: 'board-1',
    sourceId: a.id,
    targetId: b.id,
    stroke: '#818CF8',
  });

  const connectors = getConnectors(doc, 'board-1');
  assert.equal(connectors.length, 1);
  assert.equal(connectors[0].sourceId, a.id);
  assert.equal(connectors[0].targetId, b.id);
  assert.ok(origins.every((o) => o === LOCAL_USER_ORIGIN));
});

test('persists and recovers binary Y.Doc state across server restarts', async () => {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'devstudio-yjs-'));
  try {
    const persistence = createBinaryFilePersistence(tmpDir);
    const { doc: initialDoc } = createProjectDocument();
    await persistence.bindState('room-persist-1', initialDoc);

    const obj = addObject(initialDoc, {
      boardId: 'board-1',
      type: 'rectangle',
      x: 42,
      y: 84,
      width: 100,
      height: 50,
      fill: '#6366F1',
      stroke: '#FFFFFF',
      rotation: 0,
      text: 'Persisted Block',
      createdBy: 'user-a',
    });

    await persistence.writeState('room-persist-1', initialDoc);

    // Simulate server restart with fresh Y.Doc
    const { doc: recoveredDoc } = createProjectDocument();
    await persistence.bindState('room-persist-1', recoveredDoc);

    const recoveredObj = getObject(recoveredDoc, obj.id);
    assert.ok(recoveredObj);
    assert.equal(recoveredObj.text, 'Persisted Block');
    assert.equal(recoveredObj.x, 42);
    assert.equal(recoveredObj.y, 84);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});
