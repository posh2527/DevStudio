import {
  Clock,
  ExternalLink,
  Layers,
  Link2,
  MoreHorizontal,
  Pencil,
  Star,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { TEMPLATE_DEFINITIONS } from '../../mocks/dashboardData';
import type { Project, ProjectViewMode } from '../../types';
import { cn, formatRelativeDate } from '../../utils/format';
import { WorkspacePreviewGraphic } from '../dashboard/WorkspaceIllustrations';
import { AvatarStack } from '../ui/AvatarStack';
import { Badge } from '../ui/Badge';

interface ProjectCardProps {
  project: Project;
  viewMode: ProjectViewMode;
  onOpen: (project: Project) => void;
  onToggleStar: (projectId: string) => void;
  onRequestRename: (project: Project) => void;
  onRequestDelete: (project: Project) => void;
  onCopyInviteLink: (project: Project) => void;
}

export function ProjectCard({
  project,
  viewMode,
  onOpen,
  onToggleStar,
  onRequestRename,
  onRequestDelete,
  onCopyInviteLink,
}: ProjectCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const templateLabel =
    TEMPLATE_DEFINITIONS.find((t) => t.id === project.template)?.shortLabel ??
    'Canvas';

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const contextMenu = (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setMenuOpen((prev) => !prev);
        }}
        aria-label={`More actions for ${project.name}`}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        className="flex h-7 w-7 items-center justify-center rounded-md text-[#858CA2] transition-colors hover:bg-[#1E2230] hover:text-[#F1F3F9] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-1 w-52 rounded-lg border border-[#2B2F3E] bg-[#161923] p-1 shadow-2xl shadow-black/70"
        >
          <button
            type="button"
            role="menuitem"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(false);
              onOpen(project);
            }}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-[#E5E8F0] hover:bg-[#202433]"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[#8A91A6]" />
            <span>Open project</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(false);
              onRequestRename(project);
            }}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-[#E5E8F0] hover:bg-[#202433]"
          >
            <Pencil className="h-3.5 w-3.5 text-[#8A91A6]" />
            <span>Rename</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(false);
              onToggleStar(project.id);
            }}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-[#E5E8F0] hover:bg-[#202433]"
          >
            <Star
              className={cn(
                'h-3.5 w-3.5',
                project.isStarred
                  ? 'fill-amber-400 text-amber-400'
                  : 'text-[#8A91A6]',
              )}
            />
            <span>
              {project.isStarred ? 'Remove from Starred' : 'Add to Starred'}
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(false);
              onCopyInviteLink(project);
            }}
            className={cn(
              'flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-[#202433]',
              project.inviteLink ? 'text-[#E5E8F0]' : 'text-[#7F879C]',
            )}
          >
            <span className="flex items-center gap-2">
              <Link2 className="h-3.5 w-3.5" />
              <span>Copy invite link</span>
            </span>
            {!project.inviteLink && (
              <span className="text-[10px] text-[#6B7285]">Local</span>
            )}
          </button>

          <div className="my-1 border-t border-[#232735]" />

          <button
            type="button"
            role="menuitem"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(false);
              onRequestDelete(project);
            }}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-rose-400 hover:bg-rose-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete project</span>
          </button>
        </div>
      )}
    </div>
  );

  if (viewMode === 'list') {
    return (
      <article
        className="group flex flex-col justify-between gap-3 rounded-xl border border-[#222532] bg-[#12141B] p-3.5 transition-colors hover:border-[#32384B] hover:bg-[#151822] sm:flex-row sm:items-center"
      >
        <div
          onClick={() => onOpen(project)}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3.5"
        >
          <div className="hidden h-12 w-20 shrink-0 overflow-hidden rounded-lg border border-[#242836] bg-[#0E1016] sm:block">
            <WorkspacePreviewGraphic variant={project.template} />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpen(project);
                }}
                className="truncate text-left text-sm font-semibold text-[#F1F3F9] transition-colors group-hover:text-indigo-300 focus:outline-none focus-visible:underline"
              >
                {project.name}
              </button>
              <Badge variant="subtle">{templateLabel}</Badge>
              <Badge
                variant={project.ownership === 'shared' ? 'accent' : 'neutral'}
              >
                {project.ownership === 'shared' ? 'Shared' : 'Personal'}
              </Badge>
            </div>
            <p className="mt-0.5 truncate text-xs text-[#9097AC]">
              {project.description}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 sm:justify-end">
          <div className="flex items-center gap-4 text-[11px] text-[#848C9F]">
            <span className="inline-flex items-center gap-1">
              <Layers className="h-3.5 w-3.5" />
              {project.boardCount}{' '}
              {project.boardCount === 1 ? 'board' : 'boards'}
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Clock className="h-3.5 w-3.5" />
              {formatRelativeDate(project.updatedAt)}
            </span>
          </div>

          <AvatarStack collaborators={project.collaborators} maxVisible={3} />

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onToggleStar(project.id)}
              aria-label={
                project.isStarred
                  ? `Unstar ${project.name}`
                  : `Star ${project.name}`
              }
              className="flex h-7 w-7 items-center justify-center rounded-md text-[#858CA2] transition-colors hover:bg-[#1E2230] hover:text-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <Star
                className={cn(
                  'h-3.5 w-3.5',
                  project.isStarred && 'fill-amber-400 text-amber-400',
                )}
              />
            </button>
            {contextMenu}
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-[#222532] bg-[#12141B] transition-all duration-150 hover:border-[#343A4E] hover:bg-[#141720]">
      {/* Visual thumbnail */}
      <div
        onClick={() => onOpen(project)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen(project);
          }
        }}
        aria-label={`Open ${project.name}`}
        className="relative h-32 w-full cursor-pointer overflow-hidden border-b border-[#1E222E] bg-[#0D0F15] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500"
      >
        <WorkspacePreviewGraphic variant={project.template} />

        {/* Overlay badges */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <Badge variant="subtle" className="bg-[#11131B]/90 backdrop-blur-xs">
            {templateLabel}
          </Badge>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleStar(project.id);
          }}
          aria-label={
            project.isStarred
              ? `Unstar ${project.name}`
              : `Star ${project.name}`
          }
          className={cn(
            'absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-md border border-[#282C3C] bg-[#131620]/90 transition-colors hover:border-[#3A4056] hover:bg-[#1A1E2B] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
            project.isStarred
              ? 'text-amber-400'
              : 'text-[#848C9F] opacity-90 group-hover:opacity-100',
          )}
        >
          <Star
            className={cn(
              'h-3.5 w-3.5',
              project.isStarred && 'fill-amber-400 text-amber-400',
            )}
          />
        </button>
      </div>

      {/* Card content */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => onOpen(project)}
              className="truncate text-left text-sm font-semibold tracking-tight text-[#F1F3F9] transition-colors group-hover:text-indigo-300 focus:outline-none focus-visible:underline"
            >
              {project.name}
            </button>
            {contextMenu}
          </div>

          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#9097AC]">
            {project.description}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[#1D202C] pt-3">
          <div className="flex items-center gap-3 text-[11px] text-[#848C9F]">
            <span className="inline-flex items-center gap-1">
              <Layers className="h-3 w-3" />
              {project.boardCount}{' '}
              {project.boardCount === 1 ? 'board' : 'boards'}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {formatRelativeDate(project.updatedAt)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Badge
              variant={project.ownership === 'shared' ? 'accent' : 'subtle'}
              className="px-1.5 py-0 text-[10px]"
            >
              {project.ownership === 'shared' ? 'Shared' : 'Personal'}
            </Badge>
            <AvatarStack collaborators={project.collaborators} maxVisible={3} />
          </div>
        </div>
      </div>
    </article>
  );
}
