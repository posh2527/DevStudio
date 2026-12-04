import { useCallback, useEffect, useState } from 'react';
import { projectService } from '../services/projectService';
import type {
  CreateProjectInput,
  Project,
  UpdateProjectInput,
  User,
  Workspace,
} from '../types';

export interface UseProjectsResult {
  projects: Project[];
  workspaces: Workspace[];
  currentUser: User | null;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  createProject: (input: CreateProjectInput) => Promise<Project>;
  renameProject: (projectId: string, name: string) => Promise<Project>;
  updateProject: (
    projectId: string,
    input: UpdateProjectInput,
  ) => Promise<Project>;
  deleteProject: (projectId: string) => Promise<void>;
  toggleStar: (projectId: string) => Promise<Project>;
  resetMockProjects: () => Promise<void>;
}

export function useProjects(): UseProjectsResult {
  const [projects, setProjects] = useState<Project[]>([]);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    const [fetchedProjects, fetchedWorkspaces, fetchedUser] =
      await Promise.all([
        projectService.getProjects(),
        projectService.getWorkspaces(),
        projectService.getCurrentUser(),
      ]);
    return { fetchedProjects, fetchedWorkspaces, fetchedUser };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchAll()
      .then(({ fetchedProjects, fetchedWorkspaces, fetchedUser }) => {
        if (cancelled) return;
        setProjects(fetchedProjects);
        setWorkspaces(fetchedWorkspaces);
        setCurrentUser(fetchedUser);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : 'Failed to load workspace data.',
        );
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [fetchAll]);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { fetchedProjects, fetchedWorkspaces, fetchedUser } =
        await fetchAll();
      setProjects(fetchedProjects);
      setWorkspaces(fetchedWorkspaces);
      setCurrentUser(fetchedUser);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load workspace data.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [fetchAll]);

  const createProject = useCallback(async (input: CreateProjectInput) => {
    const created = await projectService.createProject(input);
    setProjects((prev) => [created, ...prev]);
    return created;
  }, []);

  const updateProject = useCallback(
    async (projectId: string, input: UpdateProjectInput) => {
      const updated = await projectService.updateProject(projectId, input);
      setProjects((prev) =>
        prev.map((p) => (p.id === projectId ? updated : p)),
      );
      return updated;
    },
    [],
  );

  const renameProject = useCallback(
    async (projectId: string, name: string) => {
      return updateProject(projectId, { name });
    },
    [updateProject],
  );

  const deleteProject = useCallback(async (projectId: string) => {
    await projectService.deleteProject(projectId);
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
  }, []);

  const toggleStar = useCallback(async (projectId: string) => {
    const updated = await projectService.toggleFavourite(projectId);
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? updated : p)),
    );
    return updated;
  }, []);

  const resetMockProjects = useCallback(async () => {
    setIsLoading(true);
    try {
      const fresh = await projectService.resetMockData();
      setProjects(fresh);
      setError(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    projects,
    workspaces,
    currentUser,
    isLoading,
    error,
    refresh,
    createProject,
    renameProject,
    updateProject,
    deleteProject,
    toggleStar,
    resetMockProjects,
  };
}
