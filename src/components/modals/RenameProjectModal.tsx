import { Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { Project } from '../../types';
import { cn } from '../../utils/format';
import { Modal } from '../ui/Modal';

interface RenameProjectModalProps {
  project: Project | null;
  onClose: () => void;
  onConfirmRename: (projectId: string, newName: string) => Promise<void>;
}

function RenameProjectForm({
  project,
  onClose,
  onConfirmRename,
}: {
  project: Project;
  onClose: () => void;
  onConfirmRename: (projectId: string, newName: string) => Promise<void>;
}) {
  const [name, setName] = useState(project.name);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Project name is required.');
      return;
    }
    if (trimmed.length < 2) {
      setError('Project name must be at least 2 characters.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onConfirmRename(project.id, trimmed);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to rename project.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div>
        <label
          htmlFor="rename-project-input"
          className="block text-xs font-medium text-[#D5DAE6]"
        >
          Project name
        </label>
        <input
          id="rename-project-input"
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError(null);
          }}
          maxLength={80}
          className={cn(
            'mt-1.5 h-9 w-full rounded-lg border bg-[#0E1016] px-3 text-xs text-[#F1F3F9] focus:outline-none',
            error
              ? 'border-rose-500/70 focus:border-rose-400'
              : 'border-[#272B39] focus:border-indigo-500',
          )}
        />
        {error && <p className="mt-1 text-[11px] text-rose-400">{error}</p>}
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-[#222531] pt-4">
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          className="h-8 rounded-lg border border-[#2B3040] bg-[#161923] px-3.5 text-xs font-medium text-[#D5DAE6] hover:bg-[#1D212E]"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
        >
          {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>Save Name</span>
        </button>
      </div>
    </form>
  );
}

export function RenameProjectModal({
  project,
  onClose,
  onConfirmRename,
}: RenameProjectModalProps) {
  return (
    <Modal
      isOpen={Boolean(project)}
      onClose={onClose}
      title="Rename Project"
      description="Update the display name for this local workspace project."
      maxWidthClass="max-w-md"
    >
      {project && (
        <RenameProjectForm
          key={project.id}
          project={project}
          onClose={onClose}
          onConfirmRename={onConfirmRename}
        />
      )}
    </Modal>
  );
}
