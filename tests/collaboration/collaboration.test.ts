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
  deleteObject,
  deleteText,
  getConnectors,
  getObject,
  getObjects,
  getSharedCollections,
  insertText,
  LOCAL_USER_ORIGIN,
  moveObject,
  PersonalUndoController,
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

test('personal undo removes only local user movement and preserves remote user movement', () => {
  const { doc: docA } = createProjectDocument();
  const { doc: docB } = createProjectDocument();

  const undoA = new PersonalUndoController(getSharedCollections(docA));

  const obj = addObject(
    docA,
    {
      boardId: 'board-1',
      type: 'architecture-block',
      x: 100,
      y: 100,
      width: 120,
      height: 80,
      fill: '#6366F1',
      stroke: '#FFFFFF',
      rotation: 0,
      text: 'Service',
      createdBy: 'user-a',
    },
    'system-seed',
  );
  syncDocs(docA, docB);
  undoA.stopCapturing();

  // User A moves horizontally by +50; User B moves vertically by +30
  moveObject(docA, obj.id, 50, 0, LOCAL_USER_ORIGIN);
  moveObject(docB, obj.id, 0, 30, LOCAL_USER_ORIGIN);
  syncDocs(docA, docB);

  assert.equal(getObject(docA, obj.id)!.x, 150);
  assert.equal(getObject(docA, obj.id)!.y, 130);

  // User A performs personal undo: only A's +50 X is reverted; B's +30 Y remains
  assert.equal(undoA.undo(), true);
  syncDocs(docA, docB);

  const afterUndoA = getObject(docA, obj.id)!;
  const afterUndoB = getObject(docB, obj.id)!;
  assert.equal(afterUndoA.x, 100);
  assert.equal(afterUndoA.y, 130);
  assert.deepEqual(afterUndoA, afterUndoB);

  undoA.destroy();
});

test('concurrent deletion stays deleted against unrelated property edits', () => {
  const { doc: docA } = createProjectDocument();
  const { doc: docB } = createProjectDocument();

  const obj = addObject(docA, {
    boardId: 'board-1',
    type: 'rectangle',
    x: 10,
    y: 10,
    width: 80,
    height: 60,
    fill: '#6366F1',
    stroke: '#FFFFFF',
    rotation: 0,
    text: 'Temp',
    createdBy: 'user-a',
  });
  syncDocs(docA, docB);

  deleteObject(docA, obj.id);
  updateObject(docB, obj.id, { fill: '#EC4899' });
  syncDocs(docA, docB);

  assert.equal(getObject(docA, obj.id), null);
  assert.equal(getObject(docB, obj.id), null);
});

test('stress benchmark: 1,000 canvas objects sync and encode cleanly', () => {
  const { doc: docA } = createProjectDocument();
  const { doc: docB } = createProjectDocument();

  const start = performance.now();
  for (let i = 0; i < 1000; i++) {
    addObject(docA, {
      boardId: 'stress-board',
      type: i % 2 === 0 ? 'rectangle' : 'architecture-block',
      x: (i % 40) * 180,
      y: Math.floor(i / 40) * 120,
      width: 140,
      height: 80,
      fill: '#1E293B',
      stroke: '#6366F1',
      rotation: 0,
      text: `Node ${i}`,
      createdBy: 'bench-user',
    });
  }
  const encoded = Y.encodeStateAsUpdate(docA);
  Y.applyUpdate(docB, encoded);
  const elapsedMs = performance.now() - start;

  assert.equal(getObjects(docB, 'stress-board').length, 1000);
  assert.ok(encoded.byteLength > 0);
  assert.ok(elapsedMs < 5000, `1000-object sync took ${elapsedMs.toFixed(1)}ms`);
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
