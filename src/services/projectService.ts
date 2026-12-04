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
const PRESENTATION_SEED_FLAG = 'devstudio_seeded_presentation_v1';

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
      window.localStorage.setItem(PRESENTATION_SEED_FLAG, '1');
      return structuredClone(MOCK_PROJECTS);
    }
    const parsed = JSON.parse(raw) as Project[];
    if (!Array.isArray(parsed)) {
      return structuredClone(MOCK_PROJECTS);
    }
    if (!window.localStorage.getItem(PRESENTATION_SEED_FLAG)) {
      window.localStorage.setItem(PRESENTATION_SEED_FLAG, '1');
      const hasPresentation = parsed.some((p) => p.template === 'presentation');
      const seedPres = MOCK_PROJECTS.find((p) => p.template === 'presentation');
      if (!hasPresentation && seedPres) {
        const merged = [seedPres, ...parsed];
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        return merged;
      }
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

export const projectService: ProjectService = new MockProjectService();
