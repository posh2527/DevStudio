import {
  ArrowLeft,
  Calendar,
  Layers,
  LayoutGrid,
  Loader2,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { WorkspacePreviewGraphic } from '../components/dashboard/WorkspaceIllustrations';
import { AvatarStack } from '../components/ui/AvatarStack';
import { Badge } from '../components/ui/Badge';
import { DevStudioLogo } from '../components/ui/Logo';
import { TEMPLATE_DEFINITIONS } from '../mocks/dashboardData';
import { projectService } from '../services/projectService';
import type { Project } from '../types';
import { formatShortDate } from '../utils/format';

export function WorkspacePlaceholder() {
  const { projectId } = useParams<{ projectId: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadProject() {
      if (!projectId) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        const fetched = await projectService.getProjectById(projectId);
        if (active) {
          setProject(fetched);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to open project.',
          );
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }
    void loadProject();
    return () => {
      active = false;
    };
  }, [projectId]);

  const templateLabel =
    TEMPLATE_DEFINITIONS.find((t) => t.id === project?.template)?.label ??
    'Canvas';

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0C10] text-[#F1F3F9]">
      {/* Top placeholder header */}
      <header className="flex h-14 items-center justify-between border-b border-[#212430] bg-[#0F1117] px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#262A38] bg-[#151822] px-2.5 text-xs font-medium text-[#CBD2E1] transition-colors hover:border-[#343A4E] hover:bg-[#1B1F2C] hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Dashboard</span>
          </Link>

          <div className="hidden h-4 w-px bg-[#242836] sm:block" />

          <div className="flex min-w-0 items-center gap-2">
            <DevStudioLogo className="hidden h-6 w-6 shrink-0 sm:block" />
            <h1 className="truncate text-sm font-semibold text-[#F1F3F9]">
              {isLoading
                ? 'Loading workspace...'
                : project?.name ?? 'Project not found'}
            </h1>
            {project && (
              <Badge variant="subtle" className="hidden sm:inline-flex">
                {templateLabel}
              </Badge>
            )}
          </div>
        </div>

        {project && (
          <div className="flex items-center gap-3">
            <Badge variant="accent">Canvas Route Placeholder</Badge>
            <AvatarStack collaborators={project.collaborators} maxVisible={4} />
          </div>
        )}
      </header>

      {/* Main reserved area */}
      <main className="flex flex-1 items-center justify-center p-6">
        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-[#9CA3B8]">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
            <span>Loading project metadata...</span>
          </div>
        )}

        {!isLoading && error && (
          <div className="max-w-md rounded-xl border border-rose-500/30 bg-rose-500/[0.05] p-6 text-center">
            <p className="text-sm font-semibold text-[#F1F3F9]">
              Failed to load project
            </p>
            <p className="mt-1 text-xs text-[#9CA3B8]">{error}</p>
            <Link
              to="/"
              className="mt-4 inline-flex h-8 items-center rounded-lg bg-indigo-600 px-3.5 text-xs font-medium text-white hover:bg-indigo-500"
            >
              Return to Dashboard
            </Link>
          </div>
        )}

        {!isLoading && !error && !project && (
          <div className="max-w-md rounded-xl border border-[#242836] bg-[#12141B] p-6 text-center">
            <p className="text-sm font-semibold text-[#F1F3F9]">
              Project not found
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#9CA3B8]">
              No local project matches ID{' '}
              <code className="rounded bg-[#1A1D28] px-1.5 py-0.5 text-[#CBD2E1]">
                {projectId}
              </code>
              .
            </p>
            <Link
              to="/"
              className="mt-4 inline-flex h-8 items-center rounded-lg bg-indigo-600 px-3.5 text-xs font-medium text-white hover:bg-indigo-500"
            >
              Return to Dashboard
            </Link>
          </div>
        )}

        {!isLoading && !error && project && (
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#242836] bg-[#11131A] shadow-2xl shadow-black/50">
            <div className="h-44 w-full border-b border-[#1E222E] bg-[#0D0F15]">
              <WorkspacePreviewGraphic variant={project.template} />
            </div>

            <div className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="accent">Reserved Workspace Route</Badge>
                  {project.isMock && (
                    <Badge variant="subtle">Mock Project</Badge>
                  )}
                </div>
                <span className="font-mono text-[11px] text-[#7D859A]">
                  ID: {project.id}
                </span>
              </div>

              <h2 className="mt-3 text-lg font-semibold tracking-tight text-[#F1F3F9]">
                {project.name}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#9CA3B8]">
                {project.description}
              </p>

              <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-[#202431] bg-[#0E1017] p-4 sm:grid-cols-3">
                <div>
                  <span className="flex items-center gap-1.5 text-[11px] text-[#7D859A]">
                    <Layers className="h-3.5 w-3.5" />
                    Boards
                  </span>
                  <p className="mt-1 text-xs font-medium text-[#E5E8F0]">
                    {project.boardCount}{' '}
                    {project.boardCount === 1 ? 'board' : 'boards'}
                  </p>
                </div>
                <div>
                  <span className="flex items-center gap-1.5 text-[11px] text-[#7D859A]">
                    <LayoutGrid className="h-3.5 w-3.5" />
                    Template
                  </span>
                  <p className="mt-1 text-xs font-medium text-[#E5E8F0]">
                    {templateLabel}
                  </p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="flex items-center gap-1.5 text-[11px] text-[#7D859A]">
                    <Calendar className="h-3.5 w-3.5" />
                    Last Modified
                  </span>
                  <p className="mt-1 text-xs font-medium text-[#E5E8F0]">
                    {formatShortDate(project.updatedAt)}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-dashed border-[#2B3042] bg-[#131620] p-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-2.5">
                  <Users className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
                  <p className="text-xs leading-relaxed text-[#9CA3B8]">
                    This route is reserved for the future DevStudio canvas
                    editor and real-time collaboration engine.
                  </p>
                </div>
                <Link
                  to="/"
                  className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-[#2D3244] bg-[#191D2A] px-3 text-xs font-medium text-[#E5E8F0] hover:bg-[#222738]"
                >
                  Back to Dashboard
                </Link>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
