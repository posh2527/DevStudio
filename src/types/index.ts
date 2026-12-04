export type ProjectTemplate =
  | 'blank'
  | 'brainstorming'
  | 'architecture'
  | 'ui-wireframe'
  | 'presentation';

export type ProjectOwnership = 'personal' | 'shared';

export type ProjectSortBy = 'updatedAt' | 'name';

export type ProjectFilterTab = 'all' | 'personal' | 'shared';

export type ProjectViewMode = 'grid' | 'list';

export type NavSection =
  | 'home'
  | 'my-projects'
  | 'shared'
  | 'recent'
  | 'templates'
  | 'starred'
  | 'brainstorming'
  | 'architecture'
  | 'ui-design'
  | 'presentations';

export interface User {
  id: string;
  name: string;
  email: string;
  title: string;
  initials: string;
  avatarColor: string;
}

export interface Collaborator {
  id: string;
  name: string;
  email: string;
  role: 'Owner' | 'Editor' | 'Viewer';
  initials: string;
  avatarColor: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  tier: string;
  memberCount: number;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  template: ProjectTemplate;
  workspaceId: string;
  ownership: ProjectOwnership;
  boardCount: number;
  updatedAt: string;
  createdAt: string;
  isStarred: boolean;
  collaborators: Collaborator[];
  /**
   * Real remote invitation link when provisioned by the backend.
   * Null for local-only mock projects.
   */
  inviteLink: string | null;
  isMock: boolean;
}

export interface TemplateDefinition {
  id: ProjectTemplate;
  label: string;
  shortLabel: string;
  description: string;
  isUpcoming?: boolean;
}

export interface CreateProjectInput {
  name: string;
  description: string;
  template: ProjectTemplate;
  workspaceId: string;
}

export interface UpdateProjectInput {
  name?: string;
  description?: string;
  isStarred?: boolean;
}

export interface JoinProjectInput {
  inviteCodeOrUrl: string;
}

export interface JoinProjectResult {
  status: 'pending_backend';
  codeOrUrl: string;
  message: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  read: boolean;
  isMock: boolean;
}
