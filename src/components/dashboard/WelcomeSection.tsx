import { FolderPlus, Link2 } from 'lucide-react';

interface WelcomeSectionProps {
  onCreateProject: () => void;
  onJoinProject: () => void;
}

export function WelcomeSection({
  onCreateProject,
  onJoinProject,
}: WelcomeSectionProps) {
  return (
    <section
      aria-labelledby="welcome-heading"
      className="rounded-xl border border-[#222532] bg-[#111319] px-5 py-5 sm:px-6"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="max-w-2xl">
          <div className="mb-1.5 flex items-center gap-2">
            <span className="inline-flex items-center rounded-md border border-indigo-500/25 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
              DevStudio Workspace
            </span>
            <span className="text-[11px] text-[#7D859A]">
              Local mock preview
            </span>
          </div>
          <h2
            id="welcome-heading"
            className="text-lg font-semibold tracking-tight text-[#F1F3F9] sm:text-xl"
          >
            Your ideas. One workspace.
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#9CA3B8] sm:text-[13px]">
            Plan, architect, design and collaborate — without interruptions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onCreateProject}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-indigo-600 px-3.5 text-xs font-medium text-white shadow-sm shadow-indigo-950/40 transition-colors hover:bg-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            <span>Create New Project</span>
          </button>

          <button
            type="button"
            onClick={onJoinProject}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#2B3040] bg-[#161923] px-3.5 text-xs font-medium text-[#DDE2EE] transition-colors hover:border-[#394055] hover:bg-[#1C202C] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <Link2 className="h-3.5 w-3.5 text-[#9CA3B8]" />
            <span>Join a Project</span>
          </button>
        </div>
      </div>
    </section>
  );
}
