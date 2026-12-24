import { useId } from 'react';
import type { NavSection, UserProfile } from '../types/domain';
import {
  Wrench,
  Cpu,
  FolderKanban,
  CalendarRange,
  Sparkles,
  BookOpen,
  Puzzle,
  UserRound,
  Settings,
  X,
  Printer,
  Truck,
  ShieldAlert,
  GraduationCap,
} from 'lucide-react';

interface SidebarProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  dueRemindersCount: number;
  profile: UserProfile;
}

const MAIN_RAIL: { id: NavSection; label: string; icon: typeof Wrench }[] = [
  { id: 'dashboard', label: 'Bench', icon: Wrench },
  { id: 'inventory', label: 'Parts', icon: Cpu },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'scheduler', label: 'Scheduler', icon: Printer },
  { id: 'orders', label: 'Orders', icon: Truck },
  { id: 'lessons', label: 'Lessons', icon: ShieldAlert },
  { id: 'coach', label: 'Skill Coach', icon: GraduationCap },
  { id: 'roadmap', label: 'Roadmap', icon: CalendarRange },
  { id: 'assistant', label: 'Assistant', icon: Sparkles },
  { id: 'library', label: 'Library', icon: BookOpen },
  { id: 'plugins', label: 'Plugins', icon: Puzzle },
];

const UTILITY_RAIL: { id: NavSection; label: string; icon: typeof UserRound }[] = [
  { id: 'profile', label: 'Profile', icon: UserRound },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function RupyLogoMark() {
  const uid = useId();
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
      data-logo-id={uid}
    >
      <rect x="2" y="2" width="20" height="20" rx="5" fill="#A34923" />
      <path
        d="M8.5 16.5V7.5H12.4C14.1 7.5 15.2 8.45 15.2 10.05C15.2 11.35 14.5 12.2 13.3 12.5L15.6 16.5H13.4L11.35 12.75H10.35V16.5H8.5ZM10.35 11.15H12.2C12.95 11.15 13.35 10.75 13.35 10.05C13.35 9.35 12.95 9 12.2 9H10.35V11.15Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function Sidebar({
  active,
  onSelect,
  mobileOpen,
  onCloseMobile,
  dueRemindersCount,
  profile,
}: SidebarProps) {
  const renderItem = (item: { id: NavSection; label: string; icon: typeof Wrench }) => {
    const Icon = item.icon;
    const isActive = active === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          onSelect(item.id);
          onCloseMobile();
        }}
        aria-current={isActive ? 'page' : undefined}
        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
          isActive
            ? 'bg-[#eae7df] text-[#1c1d1f] dark:bg-[#252931] dark:text-white'
            : 'text-[#55575c] hover:bg-[#f0eee8] hover:text-[#1c1d1f] dark:text-[#a0a3ab] dark:hover:bg-[#1e2128] dark:hover:text-white'
        }`}
      >
        <span className="flex items-center gap-2.5">
          <Icon
            className={`h-4 w-4 shrink-0 ${
              isActive ? 'text-[#a34923] dark:text-[#e08a5a]' : 'text-[#6c6e75] dark:text-[#848891]'
            }`}
          />
          <span>{item.label}</span>
        </span>
        {item.id === 'dashboard' && dueRemindersCount > 0 && (
          <span className="font-mono text-[11px] font-medium tabular-nums text-[#a34923] dark:text-[#e08a5a]">
            {dueRemindersCount}
          </span>
        )}
      </button>
    );
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between p-3">
      <div>
        <div className="flex items-center justify-between px-2 pb-5 pt-1">
          <button
            type="button"
            onClick={() => {
              onSelect('dashboard');
              onCloseMobile();
            }}
            className="flex items-center gap-2 text-left focus-visible:rounded-md"
          >
            <RupyLogoMark />
            <span className="text-[15px] font-semibold tracking-tight text-[#1c1d1f] dark:text-white whitespace-nowrap shrink-0">
              Rupy.AI
            </span>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-md p-1 text-[#55575c] hover:bg-[#f0eee8] lg:hidden dark:text-[#a0a3ab] dark:hover:bg-[#252931]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label="Workbench tool rail" className="space-y-0.5">
          {MAIN_RAIL.map(renderItem)}
        </nav>
      </div>

      <div className="space-y-1 border-t border-[#e2e0d8] pt-3 dark:border-[#252931]">
        {UTILITY_RAIL.map(renderItem)}
        <button
          type="button"
          onClick={() => {
            onSelect('profile');
            onCloseMobile();
          }}
          className="mt-2 flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-[#f0eee8] dark:hover:bg-[#1e2128]"
        >
          {profile.photoDataUrl ? (
            <img
              src={profile.photoDataUrl}
              alt={profile.displayName}
              className="h-7 w-7 rounded-md object-cover border border-[#dfddd5] dark:border-[#2d323c]"
            />
          ) : (
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#dfddd5] bg-[#eae7df] text-xs font-semibold text-[#1c1d1f] dark:border-[#2d323c] dark:bg-[#252931] dark:text-white">
              {(profile.displayName || 'M').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-[#1c1d1f] dark:text-white">
              {profile.displayName}
            </p>
            <p className="truncate font-mono text-[11px] text-[#6c6e75] dark:text-[#8d919a]">
              @{profile.username}
            </p>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-56 shrink-0 border-r border-[#dfddd5] bg-[#faf9f6] lg:block dark:border-[#252931] dark:bg-[#171a20]">
        <div className="sticky top-0 h-screen overflow-y-auto">{navContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Dismiss navigation backdrop"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/45"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] border-r border-[#dfddd5] bg-[#faf9f6] shadow-xl dark:border-[#252931] dark:bg-[#171a20]">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
