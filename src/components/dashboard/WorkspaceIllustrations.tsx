import type { ProjectTemplate } from '../../types';

export function WorkspacePreviewGraphic({
  variant,
}: {
  variant: ProjectTemplate;
}) {
  switch (variant) {
    case 'brainstorming':
      return (
        <svg
          viewBox="0 0 240 112"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-full w-full"
          aria-hidden="true"
        >
          {/* Subtle dot grid */}
          <pattern
            id="brainstorm-dots"
            width="14"
            height="14"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="2" r="0.8" fill="#2A2F3E" />
          </pattern>
          <rect width="240" height="112" fill="url(#brainstorm-dots)" />

          {/* Connectors */}
          <path
            d="M118 56C100 56 88 36 68 36"
            stroke="#4F46E5"
            strokeOpacity="0.6"
            strokeWidth="1.4"
            strokeDasharray="3 3"
          />
          <path
            d="M122 56C142 56 154 34 172 34"
            stroke="#6366F1"
            strokeOpacity="0.55"
            strokeWidth="1.4"
          />
          <path
            d="M122 58C140 62 152 80 170 80"
            stroke="#475569"
            strokeWidth="1.4"
          />

          {/* Central mind map node */}
          <rect
            x="92"
            y="44"
            width="56"
            height="24"
            rx="6"
            fill="#1D2235"
            stroke="#6366F1"
            strokeWidth="1.4"
          />
          <rect x="102" y="53" width="36" height="5" rx="2.5" fill="#A5B4FC" />

          {/* Sticky note top-left */}
          <rect
            x="18"
            y="16"
            width="52"
            height="40"
            rx="5"
            fill="#242117"
            stroke="#CA8A04"
            strokeOpacity="0.55"
            strokeWidth="1.2"
          />
          <rect x="25" y="25" width="28" height="3.5" rx="1.75" fill="#FDE047" fillOpacity="0.7" />
          <rect x="25" y="33" width="36" height="3" rx="1.5" fill="#9CA3B8" fillOpacity="0.45" />
          <rect x="25" y="40" width="24" height="3" rx="1.5" fill="#9CA3B8" fillOpacity="0.35" />

          {/* Sticky note bottom-left */}
          <rect
            x="24"
            y="66"
            width="46"
            height="32"
            rx="5"
            fill="#1D1A2B"
            stroke="#8B5CF6"
            strokeOpacity="0.55"
            strokeWidth="1.2"
          />
          <rect x="31" y="75" width="24" height="3.5" rx="1.75" fill="#C4B5FD" fillOpacity="0.75" />
          <rect x="31" y="83" width="30" height="3" rx="1.5" fill="#9CA3B8" fillOpacity="0.4" />

          {/* Right branch nodes */}
          <rect
            x="170"
            y="21"
            width="50"
            height="24"
            rx="5"
            fill="#162129"
            stroke="#0EA5E9"
            strokeOpacity="0.55"
            strokeWidth="1.2"
          />
          <rect x="178" y="31" width="34" height="4" rx="2" fill="#7DD3FC" fillOpacity="0.75" />

          <rect
            x="168"
            y="68"
            width="52"
            height="24"
            rx="5"
            fill="#15221E"
            stroke="#10B981"
            strokeOpacity="0.5"
            strokeWidth="1.2"
          />
          <rect x="176" y="78" width="36" height="4" rx="2" fill="#6EE7B7" fillOpacity="0.7" />
        </svg>
      );

    case 'architecture':
      return (
        <svg
          viewBox="0 0 240 112"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-full w-full"
          aria-hidden="true"
        >
          <pattern
            id="arch-grid"
            width="16"
            height="16"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 16 0 L 0 0 0 16"
              fill="none"
              stroke="#1E222E"
              strokeWidth="0.75"
            />
          </pattern>
          <rect width="240" height="112" fill="url(#arch-grid)" />

          {/* Connections */}
          <path d="M58 56H86" stroke="#6366F1" strokeWidth="1.5" />
          <path d="M138 46L164 32" stroke="#6366F1" strokeOpacity="0.8" strokeWidth="1.4" />
          <path d="M138 66L164 80" stroke="#475569" strokeWidth="1.4" />
          <circle cx="86" cy="56" r="2.2" fill="#818CF8" />
          <circle cx="164" cy="32" r="2.2" fill="#818CF8" />
          <circle cx="164" cy="80" r="2.2" fill="#94A3B8" />

          {/* Gateway block */}
          <rect
            x="16"
            y="38"
            width="42"
            height="36"
            rx="6"
            fill="#171A24"
            stroke="#3B4154"
            strokeWidth="1.3"
          />
          <rect x="23" y="47" width="16" height="4" rx="2" fill="#818CF8" />
          <rect x="23" y="55" width="28" height="3" rx="1.5" fill="#64748B" />
          <rect x="23" y="62" width="22" height="3" rx="1.5" fill="#475569" />

          {/* Core service cluster */}
          <rect
            x="86"
            y="32"
            width="52"
            height="48"
            rx="6"
            fill="#1B1F30"
            stroke="#6366F1"
            strokeWidth="1.4"
          />
          <rect x="94" y="42" width="24" height="4" rx="2" fill="#C7D2FE" />
          <rect x="94" y="51" width="36" height="8" rx="2.5" fill="#131622" stroke="#31374A" />
          <rect x="94" y="63" width="36" height="8" rx="2.5" fill="#131622" stroke="#31374A" />

          {/* Queue / Worker */}
          <rect
            x="164"
            y="18"
            width="58"
            height="28"
            rx="5"
            fill="#171B26"
            stroke="#38BDF8"
            strokeOpacity="0.5"
            strokeWidth="1.2"
          />
          <rect x="172" y="27" width="28" height="3.5" rx="1.75" fill="#7DD3FC" />
          <rect x="172" y="34" width="40" height="3" rx="1.5" fill="#64748B" />

          {/* Database node */}
          <rect
            x="164"
            y="66"
            width="58"
            height="28"
            rx="5"
            fill="#161C22"
            stroke="#34D399"
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
          <ellipse cx="177" cy="76" rx="5" ry="2.5" stroke="#6EE7B7" strokeWidth="1.2" />
          <path d="M172 76V84C172 85.4 174.2 86.5 177 86.5C179.8 86.5 182 85.4 182 84V76" stroke="#6EE7B7" strokeWidth="1.2" />
          <rect x="188" y="75" width="26" height="3.5" rx="1.75" fill="#9CA3B8" />
          <rect x="188" y="82" width="18" height="3" rx="1.5" fill="#64748B" />
        </svg>
      );

    case 'ui-wireframe':
      return (
        <svg
          viewBox="0 0 240 112"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-full w-full"
          aria-hidden="true"
        >
          <rect width="240" height="112" fill="#101218" />

          {/* Desktop frame */}
          <rect
            x="18"
            y="16"
            width="136"
            height="80"
            rx="6"
            fill="#161923"
            stroke="#32374A"
            strokeWidth="1.3"
          />
          <path d="M18 29H154" stroke="#262A39" strokeWidth="1" />
          <circle cx="26" cy="22.5" r="1.8" fill="#475569" />
          <circle cx="32" cy="22.5" r="1.8" fill="#475569" />
          <circle cx="38" cy="22.5" r="1.8" fill="#475569" />
          {/* Sidebar inside desktop wireframe */}
          <rect x="24" y="35" width="26" height="54" rx="3" fill="#1C202D" />
          <rect x="28" y="41" width="18" height="3" rx="1.5" fill="#6366F1" />
          <rect x="28" y="48" width="14" height="2.5" rx="1.25" fill="#4B5563" />
          <rect x="28" y="54" width="16" height="2.5" rx="1.25" fill="#4B5563" />
          {/* Content cards inside desktop */}
          <rect x="56" y="35" width="90" height="18" rx="3" fill="#1E2333" stroke="#6366F1" strokeOpacity="0.45" />
          <rect x="56" y="58" width="42" height="31" rx="3" fill="#1B1F2C" />
          <rect x="104" y="58" width="42" height="31" rx="3" fill="#1B1F2C" />

          {/* Mobile frame */}
          <rect
            x="168"
            y="14"
            width="52"
            height="84"
            rx="8"
            fill="#181B26"
            stroke="#6366F1"
            strokeOpacity="0.7"
            strokeWidth="1.4"
          />
          <rect x="187" y="19" width="14" height="2.5" rx="1.25" fill="#374151" />
          <rect x="175" y="28" width="38" height="18" rx="3.5" fill="#23283B" />
          <rect x="175" y="51" width="38" height="10" rx="2.5" fill="#1E2231" />
          <rect x="175" y="65" width="38" height="10" rx="2.5" fill="#1E2231" />
          <rect x="175" y="80" width="38" height="10" rx="4" fill="#6366F1" fillOpacity="0.85" />
        </svg>
      );

    case 'presentation':
      return (
        <svg
          viewBox="0 0 240 112"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-full w-full"
          aria-hidden="true"
        >
          <rect width="240" height="112" fill="#101218" />

          {/* Back slide frame */}
          <rect
            x="48"
            y="16"
            width="144"
            height="76"
            rx="6"
            fill="#141720"
            stroke="#282C3B"
            strokeWidth="1.2"
          />
          {/* Front active slide */}
          <rect
            x="32"
            y="24"
            width="136"
            height="74"
            rx="6"
            fill="#181C28"
            stroke="#4B526B"
            strokeWidth="1.3"
          />
          <rect x="44" y="36" width="54" height="6" rx="2" fill="#C7D2FE" fillOpacity="0.8" />
          <rect x="44" y="47" width="42" height="3" rx="1.5" fill="#64748B" />
          <rect x="44" y="54" width="36" height="3" rx="1.5" fill="#475569" />
          {/* Embedded diagram frame in slide */}
          <rect
            x="104"
            y="36"
            width="52"
            height="48"
            rx="4"
            fill="#12151E"
            stroke="#6366F1"
            strokeOpacity="0.45"
          />
          <rect x="112" y="45" width="16" height="10" rx="2" fill="#4F46E5" fillOpacity="0.6" />
          <rect x="132" y="65" width="16" height="10" rx="2" fill="#38BDF8" fillOpacity="0.5" />
          <path d="M128 50H140V65" stroke="#818CF8" strokeOpacity="0.7" strokeWidth="1.2" />

          {/* Mini slide strip */}
          <rect x="180" y="28" width="40" height="24" rx="4" fill="#171A24" stroke="#6366F1" strokeOpacity="0.5" />
          <rect x="180" y="58" width="40" height="24" rx="4" fill="#151821" stroke="#2D3242" />
        </svg>
      );

    case 'blank':
    default:
      return (
        <svg
          viewBox="0 0 240 112"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-full w-full"
          aria-hidden="true"
        >
          <pattern
            id="blank-dots"
            width="16"
            height="16"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="2" r="0.9" fill="#2A2F3E" />
          </pattern>
          <rect width="240" height="112" fill="url(#blank-dots)" />
          <rect
            x="64"
            y="26"
            width="112"
            height="60"
            rx="6"
            stroke="#363C4E"
            strokeDasharray="4 4"
            strokeWidth="1.4"
          />
          <path
            d="M120 46V66M110 56H130"
            stroke="#6366F1"
            strokeOpacity="0.75"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}
