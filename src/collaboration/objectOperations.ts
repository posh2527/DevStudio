import * as Y from 'yjs';
import { getSharedCollections } from './document';
import { LOCAL_USER_ORIGIN } from './transactions';
import type {
  CanvasObject,
  CanvasObjectType,
  CreateCanvasObjectInput,
  UpdateCanvasObjectProperties,
} from './types';

function resolvePosition(objMap: Y.Map<unknown>): {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
} {
  const baseX = Number(objMap.get('baseX') ?? objMap.get('x') ?? 0);
  const baseY = Number(objMap.get('baseY') ?? objMap.get('y') ?? 0);
  const moves = objMap.get('moves');

  let dxTotal = 0;
  let dyTotal = 0;
  if (moves instanceof Y.Map) {
    moves.forEach((entry) => {
      if (entry && typeof entry === 'object') {
        const record = entry as { dx?: number; dy?: number };
        dxTotal += Number(record.dx ?? 0);
        dyTotal += Number(record.dy ?? 0);
      }
    });
  }

  return {
    x: baseX + dxTotal,
    y: baseY + dyTotal,
    baseX,
    baseY,
  };
}

export function serializeCanvasObject(
  id: string,
  objMap: Y.Map<unknown>,
): CanvasObject {
  const { x, y, baseX, baseY } = resolvePosition(objMap);
  const textVal = objMap.get('text');
  const text = textVal instanceof Y.Text ? textVal.toString() : String(textVal ?? '');

  return {
    id,
    boardId: String(objMap.get('boardId') ?? 'default-board'),
    type: (objMap.get('type') as CanvasObjectType) ?? 'rectangle',
    x,
    y,
    baseX,
    baseY,
    width: Number(objMap.get('width') ?? 120),
    height: Number(objMap.get('height') ?? 80),
    fill: String(objMap.get('fill') ?? '#6366F1'),
    stroke: String(objMap.get('stroke') ?? '#818CF8'),
    rotation: Number(objMap.get('rotation') ?? 0),
    text,
    createdBy: String(objMap.get('createdBy') ?? 'unknown'),
  };
}

export function addObject(
  doc: Y.Doc,
  input: CreateCanvasObjectInput,
  origin: unknown = LOCAL_USER_ORIGIN,
): CanvasObject {
  const { objects } = getSharedCollections(doc);
  const id = input.id ?? crypto.randomUUID();

  doc.transact(() => {
    const objMap = new Y.Map<unknown>();
    const baseX = input.baseX ?? input.x;
    const baseY = input.baseY ?? input.y;

    objMap.set('id', id);
    objMap.set('boardId', input.boardId);
    objMap.set('type', input.type);
    objMap.set('baseX', baseX);
    objMap.set('baseY', baseY);
    objMap.set('x', input.x);
    objMap.set('y', input.y);
    objMap.set('moves', new Y.Map());
    objMap.set('width', input.width);
    objMap.set('height', input.height);
    objMap.set('fill', input.fill);
    objMap.set('stroke', input.stroke);
    objMap.set('rotation', input.rotation);
    objMap.set('createdBy', input.createdBy);

    const yText = new Y.Text();
    if (input.text) {
      yText.insert(0, input.text);
    }
    objMap.set('text', yText);

    objects.set(id, objMap);
  }, origin);

  return getObject(doc, id)!;
}

export function getObject(doc: Y.Doc, objectId: string): CanvasObject | null {
  const { objects } = getSharedCollections(doc);
  const objMap = objects.get(objectId);
  if (!objMap) return null;
  return serializeCanvasObject(objectId, objMap);
}

export function getObjects(doc: Y.Doc, boardId?: string): CanvasObject[] {
  const { objects } = getSharedCollections(doc);
  const result: CanvasObject[] = [];

  objects.forEach((objMap, id) => {
    const serialized = serializeCanvasObject(id, objMap);
    if (!boardId || serialized.boardId === boardId) {
      result.push(serialized);
    }
  });

  return result;
}

export function moveObject(
  doc: Y.Doc,
  objectId: string,
  deltaX: number,
  deltaY: number,
  origin: unknown = LOCAL_USER_ORIGIN,
): CanvasObject | null {
  const { objects } = getSharedCollections(doc);
  const objMap = objects.get(objectId);
  if (!objMap) return null;

  doc.transact(() => {
    let moves = objMap.get('moves');
    if (!(moves instanceof Y.Map)) {
      moves = new Y.Map();
      objMap.set('moves', moves);
    }
    const opId = crypto.randomUUID();
    (moves as Y.Map<unknown>).set(opId, { dx: deltaX, dy: deltaY });

    const resolved = resolvePosition(objMap);
    objMap.set('x', resolved.x);
    objMap.set('y', resolved.y);
  }, origin);

  return serializeCanvasObject(objectId, objMap);
}

export function updateObject(
  doc: Y.Doc,
  objectId: string,
  properties: UpdateCanvasObjectProperties,
  origin: unknown = LOCAL_USER_ORIGIN,
): CanvasObject | null {
  const { objects } = getSharedCollections(doc);
  const objMap = objects.get(objectId);
  if (!objMap) return null;

  doc.transact(() => {
    if (properties.boardId !== undefined) {
      objMap.set('boardId', properties.boardId);
    }
    if (properties.type !== undefined) {
      objMap.set('type', properties.type);
    }
    if (properties.x !== undefined) {
      const current = resolvePosition(objMap);
      const delta = properties.x - current.x;
      objMap.set('baseX', current.baseX + delta);
      objMap.set('x', properties.x);
    }
    if (properties.y !== undefined) {
      const current = resolvePosition(objMap);
      const delta = properties.y - current.y;
      objMap.set('baseY', current.baseY + delta);
      objMap.set('y', properties.y);
    }
    if (properties.width !== undefined) {
      objMap.set('width', properties.width);
    }
    if (properties.height !== undefined) {
      objMap.set('height', properties.height);
    }
    if (properties.fill !== undefined) {
      objMap.set('fill', properties.fill);
    }
    if (properties.stroke !== undefined) {
      objMap.set('stroke', properties.stroke);
    }
    if (properties.rotation !== undefined) {
      objMap.set('rotation', properties.rotation);
    }
  }, origin);

  return serializeCanvasObject(objectId, objMap);
}

export function deleteObject(
  doc: Y.Doc,
  objectId: string,
  origin: unknown = LOCAL_USER_ORIGIN,
): void {
  const { objects } = getSharedCollections(doc);
  if (!objects.has(objectId)) return;
  doc.transact(() => {
    objects.delete(objectId);
  }, origin);
}

export function insertText(
  doc: Y.Doc,
  objectId: string,
  index: number,
  text: string,
  origin: unknown = LOCAL_USER_ORIGIN,
): void {
  if (!text) return;
  const { objects } = getSharedCollections(doc);
  const objMap = objects.get(objectId);
  if (!objMap) return;

  doc.transact(() => {
    let yText = objMap.get('text');
    if (!(yText instanceof Y.Text)) {
      yText = new Y.Text();
      objMap.set('text', yText);
    }
    const safeIndex = Math.max(0, Math.min(index, (yText as Y.Text).length));
    (yText as Y.Text).insert(safeIndex, text);
  }, origin);
}

export function deleteText(
  doc: Y.Doc,
  objectId: string,
  index: number,
  length: number,
  origin: unknown = LOCAL_USER_ORIGIN,
): void {
  if (length <= 0) return;
  const { objects } = getSharedCollections(doc);
  const objMap = objects.get(objectId);
  if (!objMap) return;

  doc.transact(() => {
    const yText = objMap.get('text');
    if (!(yText instanceof Y.Text)) return;
    const safeIndex = Math.max(0, Math.min(index, yText.length));
    const safeLength = Math.min(length, yText.length - safeIndex);
    if (safeLength > 0) {
      yText.delete(safeIndex, safeLength);
    }
  }, origin);
}
