import type { Collaborator } from '../../types';

interface AvatarStackProps {
  collaborators: Collaborator[];
  maxVisible?: number;
}

export function AvatarStack({
  collaborators,
  maxVisible = 3,
}: AvatarStackProps) {
  const visible = collaborators.slice(0, maxVisible);
  const overflowCount = collaborators.length - visible.length;

  return (
    <div
      className="flex items-center -space-x-1.5"
      title={collaborators.map((c) => `${c.name} (${c.role})`).join(', ')}
    >
      {visible.map((person) => (
        <span
          key={person.id}
          title={`${person.name} • ${person.role}`}
          style={{ backgroundColor: person.avatarColor }}
          className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#141720] text-[10px] font-semibold tracking-tight text-white shadow-sm"
        >
          {person.initials}
        </span>
      ))}
      {overflowCount > 0 && (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#141720] bg-[#252936] text-[10px] font-medium text-[#CBD2E1]">
          +{overflowCount}
        </span>
      )}
    </div>
  );
}
