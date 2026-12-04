import { Clock, Presentation, Sparkles } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { QuickStartSection } from '../components/dashboard/QuickStartSection';
import { WelcomeSection } from '../components/dashboard/WelcomeSection';
import { Sidebar } from '../components/layout/Sidebar';
import { TopNav } from '../components/layout/TopNav';
import { CreateProjectModal } from '../components/modals/CreateProjectModal';
import { DeleteConfirmModal } from '../components/modals/DeleteConfirmModal';
import { JoinProjectModal } from '../components/modals/JoinProjectModal';
import { RenameProjectModal } from '../components/modals/RenameProjectModal';
import { HelpModal, SettingsModal } from '../components/modals/SettingsModal';
import { ProjectsSection } from '../components/projects/ProjectsSection';
import { Badge } from '../components/ui/Badge';
import { ToastContainer, type ToastMessage } from '../components/ui/Toast';
import { useAuth } from '../context/AuthContext';
import { useProjects } from '../hooks/useProjects';
import { MOCK_NOTIFICATIONS, TEMPLATE_DEFINITIONS } from '../mocks/dashboardData';
import type {
  CreateProjectInput,
  NavSection,
  NotificationItem,
  Project,
  ProjectFilterTab,
  ProjectSortBy,
  ProjectTemplate,
  ProjectViewMode,
} from '../types';

const SECTION_TITLES: Record<NavSection, string> = {
  home: 'Dashboard',
  'my-projects': 'My Projects',
  shared: 'Shared with Me',
  recent: 'Recent Projects',
  templates: 'Templates',
  starred: 'Starred Projects',
  brainstorming: 'Brainstorming',
  architecture: 'System Architecture',
  'ui-design': 'UI Design',
  presentations: 'Presentations',
};

const SECTION_SUBTITLES: Record<NavSection, string> = {
  home: 'Jump back into recent boards or start a new visual workspace.',
  'my-projects': 'Projects owned and maintained within your personal scope.',
  shared: 'Collaborative projects shared across your engineering team.',
  recent: 'All workspace projects ordered by recent activity.',
  templates: 'Pre-configured starting structures for engineering workflows.',
  starred: 'Projects pinned for quick access.',
  brainstorming: 'Boards focused on sticky notes, workflows, and mind maps.',
  architecture: 'Backend service topologies and technical system diagrams.',
  'ui-design': 'Desktop and mobile interface wireframes.',
  presentations: 'Turn project ideas and diagrams into structured slide decks.',
};

export function Dashboard() {
  const navigate = useNavigate();
  const { user: authUser, logout } = useAuth();
  const {
    projects,
    workspaces,
    currentUser: serviceUser,
    isLoading,
    error,
    refresh,
    createProject,
    renameProject,
    deleteProject,
    toggleStar,
    resetMockProjects,
  } = useProjects();
  const activeUser = authUser ?? serviceUser;

  // Navigation & layout state
  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | 'all'>(
    'all',
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Filter, sort, view controls
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<ProjectFilterTab>('all');
  const [sortBy, setSortBy] = useState<ProjectSortBy>('updatedAt');
  const [viewMode, setViewMode] = useState<ProjectViewMode>('grid');

  // Notifications
  const [notifications, setNotifications] =
    useState<NotificationItem[]>(MOCK_NOTIFICATIONS);

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createDefaultTemplate, setCreateDefaultTemplate] =
    useState<ProjectTemplate>('blank');
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4200);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleOpenCreateWithTemplate = useCallback(
    (template: ProjectTemplate = 'blank') => {
      setCreateDefaultTemplate(template);
      setCreateModalOpen(true);
    },
    [],
  );

  const handleUpcomingPresentation = useCallback(() => {
    pushToast({
      title: 'Presentations is an upcoming feature',
      description:
        'Slide frame exports and presentation decks are planned for an upcoming DevStudio release.',
      variant: 'info',
    });
  }, [pushToast]);

  const handleCreateProject = useCallback(
    async (input: CreateProjectInput) => {
      const created = await createProject(input);
      pushToast({
        title: `Created "${created.name}"`,
        description: 'Opening studio workspace...',
        variant: 'success',
      });
      if (
        created.template === 'brainstorming' ||
        created.template === 'architecture' ||
        created.template === 'blank'
      ) {
        const studioQuery =
          created.template === 'architecture' ? '?studio=architecture' : '';
        navigate(`/workspace/${created.id}${studioQuery}`);
      }
    },
    [createProject, navigate, pushToast],
  );

  const handleRenameProject = useCallback(
    async (projectId: string, newName: string) => {
      const updated = await renameProject(projectId, newName);
      pushToast({
        title: `Renamed project to "${updated.name}"`,
        variant: 'success',
      });
    },
    [renameProject, pushToast],
  );

  const handleDeleteProject = useCallback(
    async (projectId: string) => {
      const targetName =
        projects.find((p) => p.id === projectId)?.name ?? 'Project';
      await deleteProject(projectId);
      pushToast({
        title: `Deleted "${targetName}"`,
        variant: 'info',
      });
    },
    [deleteProject, projects, pushToast],
  );

  const handleToggleStar = useCallback(
    async (projectId: string) => {
      try {
        const updated = await toggleStar(projectId);
        pushToast({
          title: updated.isStarred
            ? `Starred "${updated.name}"`
            : `Removed "${updated.name}" from Starred`,
          variant: 'info',
        });
      } catch (err) {
        pushToast({
          title: 'Could not update favourite status',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        });
      }
    },
    [toggleStar, pushToast],
  );

  const handleOpenProject = useCallback(
    (project: Project) => {
      const studioSuffix =
        activeSection === 'architecture'
          ? '?studio=architecture'
          : activeSection === 'brainstorming'
            ? '?studio=brainstorming'
            : '';
      navigate(`/workspace/${project.id}${studioSuffix}`);
    },
    [activeSection, navigate],
  );

  const handleCopyInviteLink = useCallback(
    async (project: Project) => {
      if (!project.inviteLink) {
        pushToast({
          title: 'Invitation link unavailable',
          description:
            'Real shareable invite links require backend workspace synchronization.',
          variant: 'info',
        });
        return;
      }

      try {
        await navigator.clipboard.writeText(project.inviteLink);
        pushToast({
          title: 'Invitation link copied',
          description: project.inviteLink,
          variant: 'success',
        });
      } catch {
        pushToast({
          title: 'Clipboard access blocked',
          description: `Link: ${project.inviteLink}`,
          variant: 'error',
        });
      }
    },
    [pushToast],
  );

  const handleResetMockData = useCallback(async () => {
    await resetMockProjects();
    pushToast({
      title: 'Sample projects restored',
      description: 'Local workspace has been reset to initial mock data.',
      variant: 'success',
    });
  }, [resetMockProjects, pushToast]);

  const handleSelectSection = useCallback((section: NavSection) => {
    setActiveSection(section);
    if (section === 'my-projects') {
      setFilterTab('personal');
    } else if (section === 'shared') {
      setFilterTab('shared');
    } else {
      setFilterTab('all');
    }
  }, []);

  const filteredProjects = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const list = projects.filter((project) => {
      if (
        activeWorkspaceId !== 'all' &&
        project.workspaceId !== activeWorkspaceId
      ) {
        return false;
      }

      // Section constraints
      switch (activeSection) {
        case 'my-projects':
          if (project.ownership !== 'personal') return false;
          break;
        case 'shared':
          if (project.ownership !== 'shared') return false;
          break;
        case 'starred':
          if (!project.isStarred) return false;
          break;
        case 'brainstorming':
          if (project.template !== 'brainstorming') return false;
          break;
        case 'architecture':
          if (project.template !== 'architecture') return false;
          break;
        case 'ui-design':
          if (project.template !== 'ui-wireframe') return false;
          break;
        case 'presentations':
          if (project.template !== 'presentation') return false;
          break;
        default:
          break;
      }

      // Toolbar ownership filter (when applicable)
      if (
        activeSection !== 'my-projects' &&
        activeSection !== 'shared' &&
        filterTab !== 'all'
      ) {
        if (project.ownership !== filterTab) return false;
      }

      // Search filter
      if (query) {
        const matchesName = project.name.toLowerCase().includes(query);
        const matchesDesc = project.description.toLowerCase().includes(query);
        const matchesCollab = project.collaborators.some((c) =>
          c.name.toLowerCase().includes(query),
        );
        if (!matchesName && !matchesDesc && !matchesCollab) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      return (
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
    });
  }, [
    projects,
    activeWorkspaceId,
    activeSection,
    filterTab,
    searchQuery,
    sortBy,
  ]);

  const showOwnershipTabs =
    activeSection !== 'my-projects' && activeSection !== 'shared';

  return (
    <div className="flex min-h-screen bg-[#0B0C10] text-[#F1F3F9]">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        onSelectWorkspace={setActiveWorkspaceId}
        currentUser={activeUser}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        isMobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav
          pageTitle={SECTION_TITLES[activeSection]}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          currentUser={activeUser}
          notifications={notifications}
          onMarkAllNotificationsRead={() =>
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
          }
          onOpenNewProject={() => handleOpenCreateWithTemplate('blank')}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onLogout={() => {
            void logout().then(() => navigate('/login'));
          }}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-7 px-4 py-6 sm:px-6">
          {activeSection === 'home' && (
            <>
              <WelcomeSection
                onCreateProject={() => handleOpenCreateWithTemplate('blank')}
                onJoinProject={() => setJoinModalOpen(true)}
              />

              <QuickStartSection
                onSelectTemplate={(tpl) => handleOpenCreateWithTemplate(tpl)}
                onSelectUpcomingPresentation={handleUpcomingPresentation}
              />
            </>
          )}

          {activeSection === 'templates' && (
            <>
              <QuickStartSection
                onSelectTemplate={(tpl) => handleOpenCreateWithTemplate(tpl)}
                onSelectUpcomingPresentation={handleUpcomingPresentation}
              />
              <section className="rounded-xl border border-[#222532] bg-[#111319] p-5">
                <h2 className="text-sm font-semibold text-[#F1F3F9]">
                  All Workspace Templates
                </h2>
                <p className="mt-0.5 text-xs text-[#8A91A6]">
                  Choose a starter structure to create a new local project.
                </p>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {TEMPLATE_DEFINITIONS.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="flex flex-col justify-between rounded-lg border border-[#242836] bg-[#141720] p-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#F1F3F9]">
                            {tpl.label}
                          </span>
                          {tpl.isUpcoming && (
                            <Badge variant="upcoming">
                              <Clock className="h-2.5 w-2.5" />
                              Upcoming
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#8E96AB]">
                          {tpl.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          tpl.isUpcoming
                            ? handleUpcomingPresentation()
                            : handleOpenCreateWithTemplate(tpl.id)
                        }
                        className="mt-4 inline-flex h-8 items-center justify-center rounded-lg border border-[#2B3040] bg-[#181C27] px-3 text-xs font-medium text-[#E2E6F0] hover:border-indigo-500/40 hover:bg-indigo-500/10"
                      >
                        {tpl.isUpcoming ? 'Upcoming Feature' : 'Use Template'}
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {activeSection === 'presentations' && (
            <section className="rounded-xl border border-dashed border-[#2C3142] bg-[#11131A] p-6">
              <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-violet-500/30 bg-violet-500/10 text-violet-300">
                    <Presentation className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-semibold text-[#F1F3F9]">
                        Presentations Workspace
                      </h2>
                      <Badge variant="upcoming">
                        <Sparkles className="h-2.5 w-2.5" />
                        Upcoming Feature
                      </Badge>
                    </div>
                    <p className="mt-1 max-w-xl text-xs leading-relaxed text-[#9CA3B8]">
                      Turn architecture diagrams, brainstorming boards, and UI
                      wireframes into structured presentation slides. This
                      capability is scheduled for an upcoming milestone and is
                      not yet active in this dashboard preview.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleSelectSection('home')}
                  className="h-8 shrink-0 rounded-lg border border-[#2B3040] bg-[#171A24] px-3 text-xs font-medium text-[#E2E6F0] hover:bg-[#1E2230]"
                >
                  Back to Home
                </button>
              </div>
            </section>
          )}

          {activeSection !== 'templates' &&
            activeSection !== 'presentations' && (
              <ProjectsSection
                title={
                  activeSection === 'home'
                    ? 'Recent Projects'
                    : SECTION_TITLES[activeSection]
                }
                subtitle={SECTION_SUBTITLES[activeSection]}
                projects={filteredProjects}
                isLoading={isLoading}
                error={error}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                filterTab={filterTab}
                onFilterTabChange={setFilterTab}
                sortBy={sortBy}
                onSortByChange={setSortBy}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                showOwnershipTabs={showOwnershipTabs}
                onRetry={refresh}
                onCreateProject={() =>
                  handleOpenCreateWithTemplate(
                    activeSection === 'architecture'
                      ? 'architecture'
                      : activeSection === 'brainstorming'
                        ? 'brainstorming'
                        : 'blank',
                  )
                }
                onOpenProject={handleOpenProject}
                onToggleStar={handleToggleStar}
                onRequestRename={(project) => setRenameTarget(project)}
                onRequestDelete={(project) => setDeleteTarget(project)}
                onCopyInviteLink={handleCopyInviteLink}
                onClearFilters={() => {
                  setSearchQuery('');
                  setFilterTab('all');
                  setActiveWorkspaceId('all');
                }}
              />
            )}
        </main>
      </div>

      {/* Modals */}
      <CreateProjectModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        defaultTemplate={createDefaultTemplate}
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        onSubmit={handleCreateProject}
      />

      <JoinProjectModal
        isOpen={joinModalOpen}
        onClose={() => setJoinModalOpen(false)}
      />

      <RenameProjectModal
        project={renameTarget}
        onClose={() => setRenameTarget(null)}
        onConfirmRename={handleRenameProject}
      />

      <DeleteConfirmModal
        project={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirmDelete={handleDeleteProject}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onResetMockData={handleResetMockData}
      />

      <HelpModal isOpen={helpOpen} onClose={() => setHelpOpen(false)} />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
