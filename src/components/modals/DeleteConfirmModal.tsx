import { AlertTriangle, Loader2 } from 'lucide-react';
import { useState } from 'react';
import type { Project } from '../../types';
import { Modal } from '../ui/Modal';

interface DeleteConfirmModalProps {
  project: Project | null;
  onClose: () => void;
  onConfirmDelete: (projectId: string) => Promise<void>;
}

export function DeleteConfirmModal({
  project,
  onClose,
  onConfirmDelete,
}: DeleteConfirmModalProps) {
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (!project) return;
    setIsDeleting(true);
    try {
      await onConfirmDelete(project.id);
      onClose();
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(project)}
      onClose={onClose}
      title="Delete Project"
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border border-rose-500/25 bg-rose-500/[0.06] p-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <p className="text-xs leading-relaxed text-[#CBD2E1]">
            Are you sure you want to delete{' '}
            <span className="font-semibold text-[#F1F3F9]">
              {project?.name}
            </span>
            ? This removes the project from your local workspace list.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#222531] pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="h-8 rounded-lg border border-[#2B3040] bg-[#161923] px-3.5 text-xs font-medium text-[#D5DAE6] hover:bg-[#1D212E]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={isDeleting}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 text-xs font-medium text-white hover:bg-rose-500 disabled:opacity-60"
          >
            {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Delete Project</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
