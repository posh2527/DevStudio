import * as Y from 'yjs';
import { getSharedCollections } from './document';
import { LOCAL_USER_ORIGIN } from './transactions';
import type {
  CanvasConnector,
  CreateConnectorInput,
  UpdateConnectorProperties,
} from './types';

export function serializeConnector(
  id: string,
  connMap: Y.Map<unknown>,
): CanvasConnector {
  return {
    id,
    boardId: String(connMap.get('boardId') ?? 'default-board'),
    sourceId: String(connMap.get('sourceId') ?? ''),
    targetId: String(connMap.get('targetId') ?? ''),
    stroke: String(connMap.get('stroke') ?? '#818CF8'),
  };
}

export function addConnector(
  doc: Y.Doc,
  input: CreateConnectorInput,
  origin: unknown = LOCAL_USER_ORIGIN,
): CanvasConnector {
  const { connectors } = getSharedCollections(doc);
  const id = input.id ?? crypto.randomUUID();

  doc.transact(() => {
    const connMap = new Y.Map<unknown>();
    connMap.set('id', id);
    connMap.set('boardId', input.boardId);
    connMap.set('sourceId', input.sourceId);
    connMap.set('targetId', input.targetId);
    connMap.set('stroke', input.stroke);
    connectors.set(id, connMap);
  }, origin);

  return serializeConnector(id, connectors.get(id)!);
}

export function updateConnector(
  doc: Y.Doc,
  connectorId: string,
  properties: UpdateConnectorProperties,
  origin: unknown = LOCAL_USER_ORIGIN,
): CanvasConnector | null {
  const { connectors } = getSharedCollections(doc);
  const connMap = connectors.get(connectorId);
  if (!connMap) return null;

  doc.transact(() => {
    if (properties.boardId !== undefined) {
      connMap.set('boardId', properties.boardId);
    }
    if (properties.sourceId !== undefined) {
      connMap.set('sourceId', properties.sourceId);
    }
    if (properties.targetId !== undefined) {
      connMap.set('targetId', properties.targetId);
    }
    if (properties.stroke !== undefined) {
      connMap.set('stroke', properties.stroke);
    }
  }, origin);

  return serializeConnector(connectorId, connMap);
}

export function deleteConnector(
  doc: Y.Doc,
  connectorId: string,
  origin: unknown = LOCAL_USER_ORIGIN,
): void {
  const { connectors } = getSharedCollections(doc);
  if (!connectors.has(connectorId)) return;
  doc.transact(() => {
    connectors.delete(connectorId);
  }, origin);
}

export function getConnectors(doc: Y.Doc, boardId?: string): CanvasConnector[] {
  const { connectors } = getSharedCollections(doc);
  const result: CanvasConnector[] = [];

  connectors.forEach((connMap, id) => {
    const serialized = serializeConnector(id, connMap);
    if (!boardId || serialized.boardId === boardId) {
      result.push(serialized);
    }
  });

  return result;
}
