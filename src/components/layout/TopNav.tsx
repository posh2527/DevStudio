import {
  Bell,
  LogOut,
  Menu,
  Plus,
  Search,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import type { NotificationItem, User } from '../../types';
import { cn } from '../../utils/format';

interface TopNavProps {
  pageTitle: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  currentUser: User | null;
  notifications: NotificationItem[];
  onMarkAllNotificationsRead: () => void;
  onOpenNewProject: () => void;
  onOpenMobileSidebar: () => void;
  onOpenSettings: () => void;
  onLogout?: () => void;
}

export function TopNav({
  pageTitle,
  searchQuery,
  onSearchChange,
  currentUser,
  notifications,
  onMarkAllNotificationsRead,
  onOpenNewProject,
  onOpenMobileSidebar,
  onOpenSettings,
  onLogout,
}: TopNavProps) {
  const isOnline = useOnlineStatus();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (
        profileRef.current &&
        !profileRef.current.contains(e.target as Node)
      ) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-[#212430] bg-[#0B0C10]/90 px-4 backdrop-blur-sm sm:px-6">
      {/* Left: Mobile drawer trigger + Page title */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open navigation menu"
          className="rounded-lg p-1.5 text-[#9CA3B8] hover:bg-[#171A24] hover:text-[#F1F3F9] lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="truncate text-sm font-semibold tracking-tight text-[#F1F3F9] sm:text-[15px]">
          {pageTitle}
        </h1>
      </div>

      {/* Center: Global project search */}
      <div className="hidden max-w-md flex-1 md:block">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#737B90]" />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search projects, boards, or descriptions..."
            aria-label="Search projects"
            className="h-8 w-full rounded-lg border border-[#242836] bg-[#12141C] pr-14 pl-8 text-xs text-[#F1F3F9] placeholder-[#6B7387] transition-colors focus:border-indigo-500/70 focus:bg-[#141722] focus:outline-none"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 rounded p-0.5 text-[#7D859A] hover:text-[#E2E6F0]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="pointer-events-none absolute right-2.5 rounded border border-[#282C3B] bg-[#171A24] px-1.5 py-0.5 font-mono text-[10px] text-[#7A8194]">
              ⌘K
            </kbd>
          )}
        </div>
      </div>

      {/* Right: Online status, notifications, avatar, New Project */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        {/* Online / Offline status indicator */}
        <div
          title={
            isOnline
              ? 'Browser network connection active (local mock mode)'
              : 'Browser is offline — local data remains available'
          }
          className={cn(
            'hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium sm:inline-flex',
            isOnline
              ? 'border-[#232836] bg-[#12151E] text-[#9CA3B8]'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-300',
          )}
        >
          {isOnline ? (
            <>
              <Wifi className="h-3 w-3 text-emerald-400" />
              <span>Online</span>
            </>
          ) : (
            <>
              <WifiOff className="h-3 w-3 text-amber-400" />
              <span>Offline</span>
            </>
          )}
        </div>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notifications"
            aria-expanded={notifOpen}
            className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[#959CB0] transition-colors hover:border-[#252936] hover:bg-[#151822] hover:text-[#F1F3F9] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-indigo-500" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 z-30 mt-2 w-80 rounded-xl border border-[#292D3B] bg-[#141720] p-3 shadow-2xl shadow-black/60">
              <div className="flex items-center justify-between border-b border-[#222532] pb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#F1F3F9]">
                    Notifications
                  </span>
                  <span className="rounded bg-[#1E2230] px-1.5 py-0.5 text-[10px] text-[#8E96AB]">
                    Sample
                  </span>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="text-[11px] font-medium text-indigo-400 hover:text-indigo-300"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="mt-2 space-y-2">
                {notifications.map((item) => (
                  <div
                    key={item.id}
                    className={cn(
                      'rounded-lg border p-2.5 text-left',
                      item.read
                        ? 'border-[#1E222E] bg-[#11141C]'
                        : 'border-indigo-500/25 bg-indigo-500/[0.06]',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-[#E5E8F0]">
                        {item.title}
                      </p>
                      <span className="text-[10px] text-[#757C90]">
                        {item.timestamp}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#959CB0]">
                      {item.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User Avatar */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileOpen((prev) => !prev)}
            aria-label="User profile menu"
            aria-expanded={profileOpen}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#2B3040] bg-[#171A24] text-xs font-semibold text-white transition-transform hover:scale-[1.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            style={
              currentUser
                ? { backgroundColor: currentUser.avatarColor }
                : undefined
            }
          >
            {currentUser?.initials ?? 'DS'}
          </button>

          {profileOpen && currentUser && (
            <div className="absolute right-0 z-30 mt-2 w-60 rounded-xl border border-[#292D3B] bg-[#141720] p-2 shadow-2xl shadow-black/60">
              <div className="border-b border-[#222532] px-2.5 py-2">
                <p className="text-xs font-semibold text-[#F1F3F9]">
                  {currentUser.name}
                </p>
                <p className="truncate text-[11px] text-[#8A91A6]">
                  {currentUser.email}
                </p>
                <span className="mt-1.5 inline-block rounded border border-[#282D3B] bg-[#1A1D28] px-1.5 py-0.5 text-[10px] text-[#9CA3B8]">
                  Local Preview Profile
                </span>
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onOpenSettings();
                  }}
                  className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs text-[#CBD2E1] hover:bg-[#1D212D]"
                >
                  Workspace Settings
                </button>
                {onLogout && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onLogout();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-rose-400 hover:bg-rose-500/10"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out / Switch Profile</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Prominent New Project CTA */}
        <button
          type="button"
          onClick={onOpenNewProject}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-medium text-white shadow-sm shadow-indigo-950/50 transition-colors hover:bg-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0C10]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Project</span>
        </button>
      </div>
    </header>
  );
}
