import { ENV_CONFIG } from '../config/env';
import {
  MOCK_COLLABORATORS,
  MOCK_CURRENT_USER,
  MOCK_PROJECTS,
  MOCK_WORKSPACES,
} from '../mocks/dashboardData';
import type {
  Collaborator,
  CreateProjectInput,
  JoinProjectInput,
  JoinProjectResult,
  Project,
  UpdateProjectInput,
  User,
  Workspace,
} from '../types';

const STORAGE_KEY = 'devstudio_mock_projects_v1';

/**
 * Simulates lightweight async latency so UI loading states can be exercised.
 */
function delay(ms = 120): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function loadStoredProjects(): Project[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(MOCK_PROJECTS));
      return structuredClone(MOCK_PROJECTS);
    }
    const parsed = JSON.parse(raw) as Project[];
    if (!Array.isArray(parsed)) {
      return structuredClone(MOCK_PROJECTS);
    }
    return parsed;
  } catch {
    return structuredClone(MOCK_PROJECTS);
  }
}

function saveStoredProjects(projects: Project[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

/**
 * Future HTTP client helper placeholder for replacing mock implementations.
 * Example:
 *   const res = await fetch(`${ENV_CONFIG.API_BASE_URL}${path}`, init);
 */
export function getApiEndpoint(path: string): string {
  const base = ENV_CONFIG.API_BASE_URL.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

export interface ProjectService {
  getCurrentUser(): Promise<User>;
  getWorkspaces(): Promise<Workspace[]>;
  getProjects(): Promise<Project[]>;
  getProjectById(projectId: string): Promise<Project | null>;
  createProject(input: CreateProjectInput): Promise<Project>;
  updateProject(projectId: string, input: UpdateProjectInput): Promise<Project>;
  deleteProject(projectId: string): Promise<void>;
  joinProject(input: JoinProjectInput): Promise<JoinProjectResult>;
  toggleFavourite(projectId: string): Promise<Project>;
  getCollaborators(projectId?: string): Promise<Collaborator[]>;
  resetMockData(): Promise<Project[]>;
}

/**
 * Mock implementation of the DevStudio project API.
 * Replace individual methods with `fetch(getApiEndpoint(...))` calls when the
 * backend service is ready, keeping the exported interface intact.
 */
class MockProjectService implements ProjectService {
  async getCurrentUser(): Promise<User> {
    await delay(40);
    return structuredClone(MOCK_CURRENT_USER);
  }

  async getWorkspaces(): Promise<Workspace[]> {
    await delay(40);
    return structuredClone(MOCK_WORKSPACES);
  }

  async getProjects(): Promise<Project[]> {
    await delay(140);
    return loadStoredProjects();
  }

  async getProjectById(projectId: string): Promise<Project | null> {
    await delay(80);
    const projects = loadStoredProjects();
    return projects.find((project) => project.id === projectId) ?? null;
  }

  async createProject(input: CreateProjectInput): Promise<Project> {
    await delay(120);
    const trimmedName = input.name.trim();
    if (!trimmedName) {
      throw new Error('Project name is required.');
    }

    const nowIso = new Date().toISOString();
    const newProject: Project = {
      id: `proj-${crypto.randomUUID().slice(0, 8)}`,
      name: trimmedName,
      description:
        input.description.trim() ||
        'Local draft project created in DevStudio workspace.',
      template: input.template,
      workspaceId: input.workspaceId,
      ownership: 'personal',
      boardCount: 1,
      updatedAt: nowIso,
      createdAt: nowIso,
      isStarred: false,
      collaborators: [MOCK_COLLABORATORS[0]],
      inviteLink: null,
      isMock: true,
    };

    const projects = loadStoredProjects();
    const nextProjects = [newProject, ...projects];
    saveStoredProjects(nextProjects);
    return newProject;
  }

  async updateProject(
    projectId: string,
    input: UpdateProjectInput,
  ): Promise<Project> {
    await delay(80);
    const projects = loadStoredProjects();
    const index = projects.findIndex((p) => p.id === projectId);
    if (index === -1) {
      throw new Error(`Project "${projectId}" was not found.`);
    }

    const existing = projects[index];
    const nextName =
      input.name !== undefined ? input.name.trim() : existing.name;
    if (!nextName) {
      throw new Error('Project name cannot be empty.');
    }

    const updated: Project = {
      ...existing,
      name: nextName,
      description:
        input.description !== undefined
          ? input.description.trim()
          : existing.description,
      isStarred:
        input.isStarred !== undefined ? input.isStarred : existing.isStarred,
      updatedAt: new Date().toISOString(),
    };

    const nextProjects = [...projects];
    nextProjects[index] = updated;
    saveStoredProjects(nextProjects);
    return updated;
  }

  async deleteProject(projectId: string): Promise<void> {
    await delay(90);
    const projects = loadStoredProjects();
    const filtered = projects.filter((p) => p.id !== projectId);
    saveStoredProjects(filtered);
  }

  /**
   * Placeholder for future remote project invitation resolution.
   * Intentionally does NOT fabricate a joined remote project.
   */
  async joinProject(input: JoinProjectInput): Promise<JoinProjectResult> {
    await delay(140);
    const cleaned = input.inviteCodeOrUrl.trim();
    if (!cleaned) {
      throw new Error('Please enter an invitation link or project code.');
    }

    return {
      status: 'pending_backend',
      codeOrUrl: cleaned,
      message: `Remote join endpoint (${getApiEndpoint('/projects/join')}) is not connected yet. Joining shared remote workspaces will be enabled once backend synchronization is active.`,
    };
  }

  async toggleFavourite(projectId: string): Promise<Project> {
    const projects = loadStoredProjects();
    const target = projects.find((p) => p.id === projectId);
    if (!target) {
      throw new Error(`Project "${projectId}" was not found.`);
    }
    return this.updateProject(projectId, { isStarred: !target.isStarred });
  }

  async getCollaborators(projectId?: string): Promise<Collaborator[]> {
    await delay(60);
    if (projectId) {
      const project = await this.getProjectById(projectId);
      return project ? project.collaborators : [];
    }
    return structuredClone(MOCK_COLLABORATORS);
  }

  async resetMockData(): Promise<Project[]> {
    await delay(100);
    const fresh = structuredClone(MOCK_PROJECTS);
    saveStoredProjects(fresh);
    return fresh;
  }
}

function normalizeBackendProject(raw: Record<string, unknown>): Project {
  const rawMembers = Array.isArray(raw.members)
    ? (raw.members as Array<Record<string, unknown>>)
    : Array.isArray(raw.collaborators)
      ? (raw.collaborators as Array<Record<string, unknown>>)
      : [];

  const collaborators: Collaborator[] = rawMembers.map((m) => {
    const name = String(m.name || m.username || 'User');
    const parts = name.trim().split(/\s+/);
    const initials =
      typeof m.initials === 'string' && m.initials
        ? m.initials
        : parts.length >= 2
          ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
          : name.slice(0, 2).toUpperCase();
    return {
      id: String(m.userId || m.id || ''),
      name,
      email: String(m.email || ''),
      role: (m.role as Collaborator['role']) || 'Editor',
      initials,
      avatarColor: String(m.avatarColor || '#6366F1'),
    };
  });

  const tpl = String(raw.template || raw.templateType || 'blank');

  return {
    id: String(raw.id || ''),
    name: String(raw.name || 'Untitled Project'),
    description: String(raw.description || ''),
    template: tpl as Project['template'],
    workspaceId: String(raw.workspaceId || 'ws-core'),
    ownership: raw.ownership === 'shared' ? 'shared' : 'personal',
    boardCount: Number(raw.boardCount ?? 1),
    updatedAt: String(raw.updatedAt || new Date().toISOString()),
    createdAt: String(raw.createdAt || new Date().toISOString()),
    isStarred: Boolean(raw.isStarred ?? raw.isFavourite ?? false),
    collaborators,
    inviteLink:
      typeof raw.inviteLink === 'string'
        ? raw.inviteLink
        : typeof window !== 'undefined' && raw.id
          ? `${window.location.origin}/workspace/${String(raw.id)}`
          : null,
    isMock: false,
  };
}

const mockFallback = new MockProjectService();

function isLocalAuthMode(): boolean {
  try {
    return window.localStorage.getItem('devstudio_auth_mode_v1') === 'local';
  } catch {
    return false;
  }
}

class HttpProjectService implements ProjectService {
  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    if (isLocalAuthMode()) {
      throw new Error('LOCAL_AUTH_MODE');
    }
    const res = await fetch(getApiEndpoint(path), {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
      ...init,
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      throw new Error(`API request failed (${res.status})`);
    }
    const json = (await res.json()) as { data?: T } | T;
    if (json && typeof json === 'object' && 'data' in json && json.data !== undefined) {
      return json.data;
    }
    return json as T;
  }

  async getCurrentUser(): Promise<User> {
    try {
      const raw = await this.request<Record<string, unknown>>('/auth/me');
      const name = String(raw.fullName || raw.name || 'User');
      const parts = name.trim().split(/\s+/);
      const initials =
        parts.length >= 2
          ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
          : name.slice(0, 2).toUpperCase();
      return {
        id: String(raw.id || ''),
        name,
        email: String(raw.email || ''),
        title: String(raw.title || 'Software Engineer'),
        initials,
        avatarColor: String(raw.avatarColor || '#6366F1'),
      };
    } catch {
      return mockFallback.getCurrentUser();
    }
  }

  async getWorkspaces(): Promise<Workspace[]> {
    try {
      return await this.request<Workspace[]>('/workspaces');
    } catch {
      return mockFallback.getWorkspaces();
    }
  }

  async getProjects(): Promise<Project[]> {
    try {
      const list = await this.request<Array<Record<string, unknown>>>('/projects');
      return Array.isArray(list) ? list.map(normalizeBackendProject) : [];
    } catch {
      return mockFallback.getProjects();
    }
  }

  async getProjectById(projectId: string): Promise<Project | null> {
    try {
      const raw = await this.request<Record<string, unknown> | null>(
        `/projects/${encodeURIComponent(projectId)}`,
      );
      return raw ? normalizeBackendProject(raw) : null;
    } catch {
      return mockFallback.getProjectById(projectId);
    }
  }

  async createProject(input: CreateProjectInput): Promise<Project> {
    try {
      const raw = await this.request<Record<string, unknown>>('/projects', {
        method: 'POST',
        body: JSON.stringify({
          ...input,
          templateType: input.template,
        }),
      });
      return normalizeBackendProject(raw);
    } catch {
      return mockFallback.createProject(input);
    }
  }

  async updateProject(projectId: string, input: UpdateProjectInput): Promise<Project> {
    try {
      const raw = await this.request<Record<string, unknown>>(
        `/projects/${encodeURIComponent(projectId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            ...input,
            isFavourite: input.isStarred,
          }),
        },
      );
      return normalizeBackendProject(raw);
    } catch {
      return mockFallback.updateProject(projectId, input);
    }
  }

  async deleteProject(projectId: string): Promise<void> {
    try {
      await this.request<void>(`/projects/${encodeURIComponent(projectId)}`, {
        method: 'DELETE',
      });
    } catch {
      await mockFallback.deleteProject(projectId);
    }
  }

  async joinProject(input: JoinProjectInput): Promise<JoinProjectResult> {
    try {
      return await this.request<JoinProjectResult>('/projects/join', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    } catch {
      return mockFallback.joinProject(input);
    }
  }

  async toggleFavourite(projectId: string): Promise<Project> {
    try {
      const existing = await this.getProjectById(projectId);
      return await this.updateProject(projectId, {
        isStarred: existing ? !existing.isStarred : true,
      });
    } catch {
      return mockFallback.toggleFavourite(projectId);
    }
  }

  async getCollaborators(projectId?: string): Promise<Collaborator[]> {
    try {
      if (!projectId) return [];
      return await this.request<Collaborator[]>(
        `/projects/${encodeURIComponent(projectId)}/members`,
      );
    } catch {
      return mockFallback.getCollaborators(projectId);
    }
  }

  resetMockData(): Promise<Project[]> {
    return mockFallback.resetMockData();
  }
}

export const projectService: ProjectService = ENV_CONFIG.USE_MOCK_API
  ? new MockProjectService()
  : new HttpProjectService();
