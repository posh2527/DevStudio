import { Info, Link2, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { projectService } from '../../services/projectService';
import type { JoinProjectResult } from '../../types';
import { cn } from '../../utils/format';
import { Modal } from '../ui/Modal';

interface JoinProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function JoinProjectForm({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [inviteInput, setInviteInput] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<JoinProjectResult | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = inviteInput.trim();
    if (!cleaned) {
      setValidationError('Enter an invitation link or project invite code.');
      return;
    }
    if (cleaned.length < 4) {
      setValidationError('Invitation code appears too short.');
      return;
    }

    // If a local DevStudio workspace URL or project ID is provided, join that room directly
    const workspaceMatch = cleaned.match(/\/workspace\/([^/?#]+)/);
    if (workspaceMatch?.[1]) {
      onClose();
      navigate(`/workspace/${workspaceMatch[1]}`);
      return;
    }

    setValidationError(null);
    setResult(null);
    setIsSubmitting(true);

    try {
      const response = await projectService.joinProject({
        inviteCodeOrUrl: cleaned,
      });
      setResult(response);
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Unable to process invitation.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div>
        <label
          htmlFor="join-project-input"
          className="block text-xs font-medium text-[#D5DAE6]"
        >
          Invitation link or code <span className="text-rose-400">*</span>
        </label>
        <div className="relative mt-1.5">
          <Link2 className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-[#737B90]" />
          <input
            id="join-project-input"
            type="text"
            value={inviteInput}
            onChange={(e) => {
              setInviteInput(e.target.value);
              if (validationError) setValidationError(null);
              if (result) setResult(null);
            }}
            placeholder="https://devstudio.app/invite/... or DEV-8492"
            aria-invalid={Boolean(validationError)}
            className={cn(
              'h-9 w-full rounded-lg border bg-[#0E1016] pr-3 pl-8 text-xs text-[#F1F3F9] placeholder-[#656C80] focus:outline-none',
              validationError
                ? 'border-rose-500/70 focus:border-rose-400'
                : 'border-[#272B39] focus:border-indigo-500',
            )}
          />
        </div>
        {validationError && (
          <p className="mt-1 text-[11px] text-rose-400">{validationError}</p>
        )}
      </div>

      {result && (
        <div
          role="status"
          className="rounded-lg border border-indigo-500/30 bg-indigo-500/[0.08] p-3"
        >
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-indigo-200">
                Backend Sync Not Connected
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#B6BDD0]">
                {result.message}
              </p>
              <p className="mt-1.5 truncate font-mono text-[10px] text-[#8E96AB]">
                Input received: {result.codeOrUrl}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-end gap-2 border-t border-[#222531] pt-4">
        <button
          type="button"
          onClick={onClose}
          className="h-8 rounded-lg border border-[#2B3040] bg-[#161923] px-3.5 text-xs font-medium text-[#D5DAE6] transition-colors hover:bg-[#1D212E]"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-indigo-500 disabled:opacity-60"
        >
          {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>Join Project</span>
        </button>
      </div>
    </form>
  );
}

export function JoinProjectModal({ isOpen, onClose }: JoinProjectModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Join a Project"
      description="Connect to an existing collaborative workspace using an invitation link or code."
      maxWidthClass="max-w-md"
    >
      {isOpen && <JoinProjectForm onClose={onClose} />}
    </Modal>
  );
}
