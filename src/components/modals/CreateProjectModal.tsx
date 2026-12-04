import { Check, Clock, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { TEMPLATE_DEFINITIONS } from '../../mocks/dashboardData';
import type {
  CreateProjectInput,
  ProjectTemplate,
  Workspace,
} from '../../types';
import { cn } from '../../utils/format';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTemplate?: ProjectTemplate;
  workspaces: Workspace[];
  activeWorkspaceId: string | 'all';
  onSubmit: (input: CreateProjectInput) => Promise<void>;
}

interface CreateProjectFormProps {
  onClose: () => void;
  defaultTemplate: ProjectTemplate;
  workspaces: Workspace[];
  activeWorkspaceId: string | 'all';
  onSubmit: (input: CreateProjectInput) => Promise<void>;
}

function CreateProjectForm({
  onClose,
  defaultTemplate,
  workspaces,
  activeWorkspaceId,
  onSubmit,
}: CreateProjectFormProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [template, setTemplate] = useState<ProjectTemplate>(
    defaultTemplate === 'presentation' ? 'blank' : defaultTemplate,
  );
  const [workspaceId, setWorkspaceId] = useState<string>(
    activeWorkspaceId !== 'all'
      ? activeWorkspaceId
      : workspaces[0]?.id ?? 'ws-core',
  );
  const [nameError, setNameError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError('Please enter a project name.');
      return;
    }
    if (trimmed.length < 2) {
      setNameError('Project name must be at least 2 characters.');
      return;
    }

    setNameError(null);
    setSubmitError(null);
    setIsSubmitting(true);

    try {
      await onSubmit({
        name: trimmed,
        description: description.trim(),
        template,
        workspaceId,
      });
      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to create project.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div>
        <label
          htmlFor="create-project-name"
          className="block text-xs font-medium text-[#D5DAE6]"
        >
          Project name <span className="text-rose-400">*</span>
        </label>
        <input
          id="create-project-name"
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (nameError) setNameError(null);
          }}
          placeholder="e.g. Payment Gateway Architecture"
          maxLength={80}
          aria-invalid={Boolean(nameError)}
          aria-describedby={nameError ? 'create-project-name-err' : undefined}
          className={cn(
            'mt-1.5 h-9 w-full rounded-lg border bg-[#0E1016] px-3 text-xs text-[#F1F3F9] placeholder-[#656C80] focus:outline-none',
            nameError
              ? 'border-rose-500/70 focus:border-rose-400'
              : 'border-[#272B39] focus:border-indigo-500',
          )}
        />
        {nameError && (
          <p
            id="create-project-name-err"
            className="mt-1 text-[11px] text-rose-400"
          >
            {nameError}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="create-project-desc"
          className="block text-xs font-medium text-[#D5DAE6]"
        >
          Short description
        </label>
        <textarea
          id="create-project-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          maxLength={180}
          placeholder="Describe the system, workflow, or interface you are planning..."
          className="mt-1.5 w-full resize-none rounded-lg border border-[#272B39] bg-[#0E1016] px-3 py-2 text-xs text-[#F1F3F9] placeholder-[#656C80] focus:border-indigo-500 focus:outline-none"
        />
      </div>

      {workspaces.length > 0 && (
        <div>
          <label
            htmlFor="create-project-workspace"
            className="block text-xs font-medium text-[#D5DAE6]"
          >
            Workspace
          </label>
          <select
            id="create-project-workspace"
            value={workspaceId}
            onChange={(e) => setWorkspaceId(e.target.value)}
            className="mt-1.5 h-9 w-full rounded-lg border border-[#272B39] bg-[#0E1016] px-3 text-xs text-[#F1F3F9] focus:border-indigo-500 focus:outline-none"
          >
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name} ({ws.tier})
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <span className="block text-xs font-medium text-[#D5DAE6]">
          Project template
        </span>
        <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {TEMPLATE_DEFINITIONS.map((tpl) => {
            const isSelected = template === tpl.id;
            const isDisabled = Boolean(tpl.isUpcoming);

            return (
              <button
                key={tpl.id}
                type="button"
                disabled={isDisabled}
                onClick={() => setTemplate(tpl.id)}
                className={cn(
                  'flex items-start justify-between gap-2 rounded-lg border p-2.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                  isDisabled
                    ? 'cursor-not-allowed border-[#222532] bg-[#101219] opacity-60'
                    : isSelected
                      ? 'border-indigo-500/70 bg-indigo-500/10'
                      : 'border-[#252937] bg-[#101219] hover:border-[#343A4E] hover:bg-[#141721]',
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-medium text-[#F1F3F9]">
                      {tpl.label}
                    </span>
                    {tpl.isUpcoming && (
                      <Badge variant="upcoming" className="px-1.5 py-0 text-[10px]">
                        <Clock className="h-2.5 w-2.5" />
                        Upcoming
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#8A91A6]">
                    {tpl.description}
                  </p>
                </div>
                {isSelected && !isDisabled && (
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-indigo-500 text-white">
                    <Check className="h-2.5 w-2.5" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {submitError && (
        <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {submitError}
        </p>
      )}

      <div className="flex items-center justify-end gap-2 border-t border-[#222531] pt-4">
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          className="h-8 rounded-lg border border-[#2B3040] bg-[#161923] px-3.5 text-xs font-medium text-[#D5DAE6] transition-colors hover:bg-[#1D212E] disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-indigo-500 disabled:opacity-60"
        >
          {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>Create Project</span>
        </button>
      </div>
    </form>
  );
}

export function CreateProjectModal({
  isOpen,
  onClose,
  defaultTemplate = 'blank',
  workspaces,
  activeWorkspaceId,
  onSubmit,
}: CreateProjectModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create New Project"
      description="Create a local project entry using mock workspace storage."
      maxWidthClass="max-w-xl"
    >
      {isOpen && (
        <CreateProjectForm
          key={`${defaultTemplate}-${activeWorkspaceId}`}
          onClose={onClose}
          defaultTemplate={defaultTemplate}
          workspaces={workspaces}
          activeWorkspaceId={activeWorkspaceId}
          onSubmit={onSubmit}
        />
      )}
    </Modal>
  );
}
