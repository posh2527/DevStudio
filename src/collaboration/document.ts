import * as Y from 'yjs';
import type { SharedCollections } from './types';

export const SHARED_COLLECTION_KEYS = {
  OBJECTS: 'objects',
  CONNECTORS: 'connectors',
  BOARDS: 'boards',
} as const;

export function getProjectRoomName(projectId: string): string {
  return projectId.trim();
}

export function createProjectDocument(): {
  doc: Y.Doc;
  collections: SharedCollections;
} {
  const doc = new Y.Doc();
  const collections = getSharedCollections(doc);
  return { doc, collections };
}

export function getSharedCollections(doc: Y.Doc): SharedCollections {
  return {
    objects: doc.getMap<Y.Map<unknown>>(SHARED_COLLECTION_KEYS.OBJECTS),
    connectors: doc.getMap<Y.Map<unknown>>(SHARED_COLLECTION_KEYS.CONNECTORS),
    boards: doc.getMap<Y.Map<unknown>>(SHARED_COLLECTION_KEYS.BOARDS),
  };
}
