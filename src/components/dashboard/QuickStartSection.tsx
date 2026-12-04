import {
  ArrowRight,
  Boxes,
  Clock,
  LayoutTemplate,
  Lightbulb,
  Presentation,
} from 'lucide-react';
import type { ProjectTemplate } from '../../types';
import { cn } from '../../utils/format';
import { Badge } from '../ui/Badge';
import { WorkspacePreviewGraphic } from './WorkspaceIllustrations';

interface QuickStartSectionProps {
  onSelectTemplate: (template: ProjectTemplate) => void;
  onSelectUpcomingPresentation: () => void;
}

interface QuickStartCardConfig {
  id: string;
  template: ProjectTemplate;
  title: string;
  description: string;
  actionLabel: string;
  icon: typeof Lightbulb;
  accentClass: string;
  isUpcoming?: boolean;
}

const QUICK_START_CARDS: QuickStartCardConfig[] = [
  {
    id: 'qs-brainstorming',
    template: 'brainstorming',
    title: 'Brainstorming',
    description: 'Plan ideas, requirements and workflows.',
    actionLabel: 'New brainstorm',
    icon: Lightbulb,
    accentClass: 'text-amber-300 bg-amber-500/10 border-amber-500/20',
  },
  {
    id: 'qs-architecture',
    template: 'architecture',
    title: 'System Architecture',
    description: 'Design backend systems and technical diagrams.',
    actionLabel: 'New diagram',
    icon: Boxes,
    accentClass: 'text-indigo-300 bg-indigo-500/10 border-indigo-500/20',
  },
  {
    id: 'qs-ui-design',
    template: 'ui-wireframe',
    title: 'UI Design',
    description: 'Create mobile and desktop wireframes.',
    actionLabel: 'New wireframe',
    icon: LayoutTemplate,
    accentClass: 'text-sky-300 bg-sky-500/10 border-sky-500/20',
  },
  {
    id: 'qs-presentations',
    template: 'presentation',
    title: 'Presentations',
    description: 'Turn project ideas and designs into presentations.',
    actionLabel: 'Upcoming feature',
    icon: Presentation,
    accentClass: 'text-violet-300 bg-violet-500/10 border-violet-500/20',
    isUpcoming: true,
  },
];

export function QuickStartSection({
  onSelectTemplate,
  onSelectUpcomingPresentation,
}: QuickStartSectionProps) {
  return (
    <section aria-labelledby="quickstart-heading">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2
            id="quickstart-heading"
            className="text-sm font-semibold tracking-tight text-[#F1F3F9]"
          >
            Quick Start
          </h2>
          <p className="text-xs text-[#8A91A6]">
            Launch a tailored workspace template or explore upcoming capabilities.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {QUICK_START_CARDS.map((card) => {
          const Icon = card.icon;

          return (
            <div
              key={card.id}
              className={cn(
                'group flex flex-col overflow-hidden rounded-xl border border-[#222532] bg-[#12141B] transition-all duration-150',
                card.isUpcoming
                  ? 'border-dashed border-[#2A2E3D] opacity-90 hover:border-[#363B4E]'
                  : 'hover:border-[#343A4D] hover:bg-[#141720]',
              )}
            >
              {/* Preview Illustration */}
              <div className="relative h-28 w-full overflow-hidden border-b border-[#1E212D] bg-[#0E1016]">
                <WorkspacePreviewGraphic variant={card.template} />
                {card.isUpcoming && (
                  <div className="absolute top-2.5 right-2.5">
                    <Badge variant="upcoming">
                      <Clock className="h-2.5 w-2.5" />
                      Upcoming
                    </Badge>
                  </div>
                )}
              </div>

              {/* Card Body */}
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'inline-flex h-6 w-6 items-center justify-center rounded-md border',
                        card.accentClass,
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <h3 className="text-[13px] font-semibold text-[#F1F3F9]">
                      {card.title}
                    </h3>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#959CB0]">
                    {card.description}
                  </p>
                </div>

                <div className="mt-4 pt-1">
                  {card.isUpcoming ? (
                    <button
                      type="button"
                      onClick={onSelectUpcomingPresentation}
                      className="inline-flex w-full items-center justify-between rounded-lg border border-[#262A38] bg-[#151822] px-3 py-1.5 text-xs font-medium text-[#9CA3B8] transition-colors hover:border-[#34394B] hover:text-[#E2E6F0] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                      <span>{card.actionLabel}</span>
                      <Clock className="h-3.5 w-3.5 text-[#7A8194]" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectTemplate(card.template)}
                      className="inline-flex w-full items-center justify-between rounded-lg border border-[#262A38] bg-[#161924] px-3 py-1.5 text-xs font-medium text-[#E2E6F0] transition-colors group-hover:border-indigo-500/35 group-hover:bg-indigo-500/10 group-hover:text-indigo-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                      <span>{card.actionLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
