import {
  Boxes,
  Check,
  ChevronDown,
  Clock,
  FolderKanban,
  HelpCircle,
  Home,
  LayoutGrid,
  LayoutTemplate,
  Lightbulb,
  PanelLeftClose,
  PanelLeftOpen,
  Presentation,
  Settings,
  Star,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { NavSection, User, Workspace } from '../../types';
import { cn } from '../../utils/format';
import { DevStudioLogo } from '../ui/Logo';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  workspaces: Workspace[];
  activeWorkspaceId: string | 'all';
  onSelectWorkspace: (workspaceId: string | 'all') => void;
  currentUser: User | null;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
}

interface NavItemConfig {
  id: NavSection;
  label: string;
  icon: typeof Home;
  badge?: string;
}

const MAIN_NAV_ITEMS: NavItemConfig[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'my-projects', label: 'My Projects', icon: FolderKanban },
  { id: 'shared', label: 'Shared with Me', icon: Users },
  { id: 'recent', label: 'Recent Projects', icon: Clock },
  { id: 'templates', label: 'Templates', icon: LayoutGrid },
  { id: 'starred', label: 'Starred', icon: Star },
];

const TOOL_NAV_ITEMS: NavItemConfig[] = [
  { id: 'brainstorming', label: 'Brainstorming', icon: Lightbulb },
  { id: 'architecture', label: 'System Architecture', icon: Boxes },
  { id: 'ui-design', label: 'UI Design', icon: LayoutTemplate },
  {
    id: 'presentations',
    label: 'Presentations',
    icon: Presentation,
    badge: 'Soon',
  },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  workspaces,
  activeWorkspaceId,
  onSelectWorkspace,
  currentUser,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
  onOpenSettings,
  onOpenHelp,
}: SidebarProps) {
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const workspaceMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        workspaceMenuRef.current &&
        !workspaceMenuRef.current.contains(e.target as Node)
      ) {
        setWorkspaceMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const selectedWorkspace =
    activeWorkspaceId === 'all'
      ? null
      : workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];

  const handleNavClick = (id: NavSection) => {
    onSelectSection(id);
    onCloseMobile();
  };

  const renderNavButton = (item: NavItemConfig) => {
    const Icon = item.icon;
    const isActive = activeSection === item.id;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleNavClick(item.id)}
        title={isCollapsed ? item.label : undefined}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
          isCollapsed && 'justify-center px-2',
          isActive
            ? 'bg-[#1A1D29] text-[#F1F3F9] shadow-[inset_0_0_0_1px_rgba(99,102,241,0.28)]'
            : 'text-[#959CB0] hover:bg-[#161922] hover:text-[#E2E6F0]',
        )}
      >
        <Icon
          className={cn(
            'h-4 w-4 shrink-0 transition-colors',
            isActive
              ? 'text-indigo-400'
              : 'text-[#737B90] group-hover:text-[#B4BCCE]',
          )}
        />
        {!isCollapsed && (
          <>
            <span className="truncate">{item.label}</span>
            {item.badge && (
              <span className="ml-auto rounded border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium leading-none text-amber-300">
                {item.badge}
              </span>
            )}
          </>
        )}
      </button>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-[#212430] bg-[#0F1117]">
      {/* Brand + Workspace selector */}
      <div className="border-b border-[#1E212C] px-3 pt-3.5 pb-3">
        <div
          className={cn(
            'flex items-center',
            isCollapsed ? 'justify-center' : 'justify-between px-1',
          )}
        >
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="flex items-center gap-2.5 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <DevStudioLogo className="h-7 w-7 shrink-0" />
            {!isCollapsed && (
              <div className="text-left">
                <span className="block text-sm font-semibold tracking-tight text-[#F1F3F9]">
                  DevStudio
                </span>
              </div>
            )}
          </button>

          {isMobileOpen && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-md p-1 text-[#8A91A6] hover:bg-[#1A1D27] hover:text-[#F1F3F9] lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Workspace Selector */}
        {!isCollapsed && (
          <div className="relative mt-3" ref={workspaceMenuRef}>
            <button
              type="button"
              onClick={() => setWorkspaceMenuOpen((prev) => !prev)}
              aria-expanded={workspaceMenuOpen}
              aria-haspopup="listbox"
              className="flex w-full items-center justify-between rounded-lg border border-[#242836] bg-[#141720] px-2.5 py-2 text-left transition-colors hover:border-[#32374A] hover:bg-[#181C27] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#E5E8F0]">
                  {selectedWorkspace ? selectedWorkspace.name : 'All Workspaces'}
                </p>
                <p className="truncate text-[11px] text-[#7D859A]">
                  {selectedWorkspace
                    ? `${selectedWorkspace.tier} • ${selectedWorkspace.memberCount} ${
                        selectedWorkspace.memberCount === 1 ? 'member' : 'members'
                      }`
                    : `${workspaces.length} local workspaces`}
                </p>
              </div>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 shrink-0 text-[#7D859A] transition-transform',
                  workspaceMenuOpen && 'rotate-180',
                )}
              />
            </button>

            {workspaceMenuOpen && (
              <div
                role="listbox"
                aria-label="Select workspace"
                className="absolute right-0 left-0 z-30 mt-1.5 rounded-lg border border-[#2A2E3D] bg-[#161923] p-1 shadow-xl shadow-black/60"
              >
                <button
                  type="button"
                  role="option"
                  aria-selected={activeWorkspaceId === 'all'}
                  onClick={() => {
                    onSelectWorkspace('all');
                    setWorkspaceMenuOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs text-[#D5DAE6] transition-colors hover:bg-[#1F2433]"
                >
                  <span>All Workspaces</span>
                  {activeWorkspaceId === 'all' && (
                    <Check className="h-3.5 w-3.5 text-indigo-400" />
                  )}
                </button>
                <div className="my-1 border-t border-[#232735]" />
                {workspaces.map((ws) => (
                  <button
                    key={ws.id}
                    type="button"
                    role="option"
                    aria-selected={activeWorkspaceId === ws.id}
                    onClick={() => {
                      onSelectWorkspace(ws.id);
                      setWorkspaceMenuOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left transition-colors hover:bg-[#1F2433]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[#E5E8F0]">
                        {ws.name}
                      </p>
                      <p className="text-[10px] text-[#7D859A]">{ws.tier}</p>
                    </div>
                    {activeWorkspaceId === ws.id && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Navigation lists */}
      <nav
        aria-label="Primary sidebar navigation"
        className="flex-1 space-y-5 overflow-y-auto px-2.5 py-3.5"
      >
        <div>
          {!isCollapsed && (
            <p className="mb-1.5 px-2.5 text-[10px] font-semibold tracking-wider text-[#666E82] uppercase">
              Workspace
            </p>
          )}
          <div className="space-y-0.5">
            {MAIN_NAV_ITEMS.map(renderNavButton)}
          </div>
        </div>

        <div>
          {!isCollapsed && (
            <p className="mb-1.5 px-2.5 text-[10px] font-semibold tracking-wider text-[#666E82] uppercase">
              Tools
            </p>
          )}
          <div className="space-y-0.5">
            {TOOL_NAV_ITEMS.map(renderNavButton)}
          </div>
        </div>
      </nav>

      {/* Bottom section */}
      <div className="border-t border-[#1E212C] px-2.5 py-3">
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={onOpenSettings}
            title={isCollapsed ? 'Settings' : undefined}
            className={cn(
              'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-[#959CB0] transition-colors hover:bg-[#161922] hover:text-[#E2E6F0] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
              isCollapsed && 'justify-center px-2',
            )}
          >
            <Settings className="h-4 w-4 shrink-0 text-[#737B90]" />
            {!isCollapsed && <span>Settings</span>}
          </button>

          <button
            type="button"
            onClick={onOpenHelp}
            title={isCollapsed ? 'Help & Support' : undefined}
            className={cn(
              'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-[#959CB0] transition-colors hover:bg-[#161922] hover:text-[#E2E6F0] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
              isCollapsed && 'justify-center px-2',
            )}
          >
            <HelpCircle className="h-4 w-4 shrink-0 text-[#737B90]" />
            {!isCollapsed && <span>Help & Support</span>}
          </button>
        </div>

        {/* User profile + collapse control */}
        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#1C1F2A] pt-2.5">
          {!isCollapsed && currentUser && (
            <div className="flex min-w-0 items-center gap-2.5 px-1">
              <span
                style={{ backgroundColor: currentUser.avatarColor }}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white"
              >
                {currentUser.initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#E5E8F0]">
                  {currentUser.name}
                </p>
                <p className="truncate text-[11px] text-[#7D859A]">
                  {currentUser.title}
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'hidden rounded-lg p-1.5 text-[#7D859A] transition-colors hover:bg-[#181B25] hover:text-[#E2E6F0] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 lg:inline-flex',
              isCollapsed && 'mx-auto',
            )}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 transition-[width] duration-200 lg:block',
          isCollapsed ? 'w-[68px]' : 'w-64',
        )}
      >
        <div
          className={cn(
            'fixed inset-y-0 left-0 z-30 transition-[width] duration-200',
            isCollapsed ? 'w-[68px]' : 'w-64',
          )}
        >
          {sidebarContent}
        </div>
      </aside>

      {/* Mobile slide-over drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/65"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-64 max-w-[80vw]">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
