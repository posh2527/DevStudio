import {
  AlertTriangle,
  ArrowUpDown,
  FolderOpen,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import type {
  Project,
  ProjectFilterTab,
  ProjectSortBy,
  ProjectViewMode,
} from '../../types';
import { cn } from '../../utils/format';
import { ProjectCard } from './ProjectCard';

interface ProjectsSectionProps {
  title: string;
  subtitle?: string;
  projects: Project[];
  isLoading: boolean;
  error: string | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  filterTab: ProjectFilterTab;
  onFilterTabChange: (tab: ProjectFilterTab) => void;
  sortBy: ProjectSortBy;
  onSortByChange: (sort: ProjectSortBy) => void;
  viewMode: ProjectViewMode;
  onViewModeChange: (mode: ProjectViewMode) => void;
  showOwnershipTabs?: boolean;
  onRetry: () => void;
  onCreateProject: () => void;
  onOpenProject: (project: Project) => void;
  onToggleStar: (projectId: string) => void;
  onRequestRename: (project: Project) => void;
  onRequestDelete: (project: Project) => void;
  onCopyInviteLink: (project: Project) => void;
  onClearFilters: () => void;
}

export function ProjectsSection({
  title,
  subtitle,
  projects,
  isLoading,
  error,
  searchQuery,
  onSearchChange,
  filterTab,
  onFilterTabChange,
  sortBy,
  onSortByChange,
  viewMode,
  onViewModeChange,
  showOwnershipTabs = true,
  onRetry,
  onCreateProject,
  onOpenProject,
  onToggleStar,
  onRequestRename,
  onRequestDelete,
  onCopyInviteLink,
  onClearFilters,
}: ProjectsSectionProps) {
  return (
    <section aria-labelledby="projects-section-heading" className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2">
            <h2
              id="projects-section-heading"
              className="text-sm font-semibold tracking-tight text-[#F1F3F9]"
            >
              {title}
            </h2>
            {!isLoading && (
              <span className="rounded-md border border-[#242836] bg-[#131620] px-1.5 py-0.5 font-mono text-[11px] text-[#9CA3B8]">
                {projects.length}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[#8A91A6]">{subtitle}</p>
          )}
        </div>

        {/* Filter / Sort / View toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Mobile search input */}
          <div className="relative flex-1 sm:hidden">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[#737B90]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Filter projects..."
              aria-label="Filter projects"
              className="h-8 w-full rounded-lg border border-[#242836] bg-[#12141C] pr-3 pl-8 text-xs text-[#F1F3F9] placeholder-[#6B7387] focus:border-indigo-500/70 focus:outline-none"
            />
          </div>

          {showOwnershipTabs && (
            <div
              role="tablist"
              aria-label="Filter projects by ownership"
              className="inline-flex rounded-lg border border-[#232735] bg-[#11131A] p-0.5"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'personal', label: 'Personal' },
                  { id: 'shared', label: 'Shared' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={filterTab === tab.id}
                  onClick={() => onFilterTabChange(tab.id)}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                    filterTab === tab.id
                      ? 'bg-[#1D2130] text-[#F1F3F9]'
                      : 'text-[#848C9F] hover:text-[#CBD2E1]',
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {/* Sort dropdown */}
          <div className="relative inline-flex items-center">
            <ArrowUpDown className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#7D859A]" />
            <select
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value as ProjectSortBy)}
              aria-label="Sort projects"
              className="h-8 cursor-pointer appearance-none rounded-lg border border-[#242836] bg-[#12141C] pr-7 pl-8 text-xs font-medium text-[#CBD2E1] transition-colors hover:border-[#32384A] focus:border-indigo-500/70 focus:outline-none"
            >
              <option value="updatedAt">Recently modified</option>
              <option value="name">Name (A–Z)</option>
            </select>
          </div>

          {/* Grid / List toggle */}
          <div
            role="group"
            aria-label="View mode"
            className="inline-flex rounded-lg border border-[#232735] bg-[#11131A] p-0.5"
          >
            <button
              type="button"
              onClick={() => onViewModeChange('grid')}
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              className={cn(
                'rounded-md p-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                viewMode === 'grid'
                  ? 'bg-[#1D2130] text-indigo-300'
                  : 'text-[#848C9F] hover:text-[#CBD2E1]',
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('list')}
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              className={cn(
                'rounded-md p-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                viewMode === 'list'
                  ? 'bg-[#1D2130] text-indigo-300'
                  : 'text-[#848C9F] hover:text-[#CBD2E1]',
              )}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Loading state */}
      {isLoading && (
        <div
          className={cn(
            viewMode === 'grid'
              ? 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3'
              : 'space-y-2.5',
          )}
          aria-busy="true"
          aria-label="Loading projects"
        >
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className={cn(
                'animate-pulse rounded-xl border border-[#20232F] bg-[#12141B]',
                viewMode === 'grid' ? 'h-60' : 'h-20',
              )}
            />
          ))}
        </div>
      )}

      {/* Error state */}
      {!isLoading && error && (
        <div
          role="alert"
          className="flex flex-col items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/[0.04] px-6 py-10 text-center"
        >
          <AlertTriangle className="h-7 w-7 text-rose-400" />
          <h3 className="mt-3 text-sm font-semibold text-[#F1F3F9]">
            Unable to load projects
          </h3>
          <p className="mt-1 max-w-md text-xs text-[#9CA3B8]">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#2E3344] bg-[#171A24] px-3 py-1.5 text-xs font-medium text-[#E2E6F0] hover:bg-[#1E222E]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !error && projects.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#272B3A] bg-[#101219] px-6 py-12 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#252938] bg-[#161923]">
            <FolderOpen className="h-5 w-5 text-[#8A91A6]" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-[#F1F3F9]">
            No matching projects
          </h3>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#8A91A6]">
            {searchQuery
              ? `No projects match "${searchQuery}" under the current filters.`
              : 'There are no projects in this view yet. Create a new project or adjust your workspace filter.'}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {(searchQuery || filterTab !== 'all') && (
              <button
                type="button"
                onClick={onClearFilters}
                className="inline-flex h-8 items-center rounded-lg border border-[#2B3040] bg-[#161923] px-3 text-xs font-medium text-[#D5DAE6] hover:bg-[#1C202D]"
              >
                Clear filters
              </button>
            )}
            <button
              type="button"
              onClick={onCreateProject}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-medium text-white hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Project</span>
            </button>
          </div>
        </div>
      )}

      {/* Project Grid / List */}
      {!isLoading && !error && projects.length > 0 && (
        <div
          className={cn(
            viewMode === 'grid'
              ? 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3'
              : 'space-y-2.5',
          )}
        >
          {projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              viewMode={viewMode}
              onOpen={onOpenProject}
              onToggleStar={onToggleStar}
              onRequestRename={onRequestRename}
              onRequestDelete={onRequestDelete}
              onCopyInviteLink={onCopyInviteLink}
            />
          ))}
        </div>
      )}
    </section>
  );
}
