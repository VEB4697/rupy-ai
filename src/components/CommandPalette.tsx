import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarRange,
  Cpu,
  FolderKanban,
  Puzzle,
  Search,
  Settings,
  Sparkles,
  UserRound,
  Wrench,
  Printer,
  Truck,
  ShieldAlert,
  GraduationCap,
} from 'lucide-react';
import type { NavSection, WorkspaceState } from '../types/domain';
import { computeComponentStock } from '../core/inventory';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  state: WorkspaceState;
  onNavigate: (section: NavSection) => void;
  onInspectPart: (id: string) => void;
  onOpenProject: (id: string) => void;
}

export function CommandPalette({
  open,
  onClose,
  state,
  onNavigate,
  onInspectPart,
  onOpenProject,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const t = setTimeout(() => inputRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const actions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pages: { id: string; label: string; meta: string; icon: typeof Wrench; run: () => void }[] = [
      { id: 'pg-bench', label: 'Bench', meta: 'Overview & first-run', icon: Wrench, run: () => onNavigate('dashboard') },
      { id: 'pg-parts', label: 'Parts', meta: 'Drawers & table', icon: Cpu, run: () => onNavigate('inventory') },
      { id: 'pg-projects', label: 'Projects', meta: 'Job cards & 3D', icon: FolderKanban, run: () => onNavigate('projects') },
      { id: 'pg-scheduler', label: 'Scheduler', meta: 'Printers & parallel tasks', icon: Printer, run: () => onNavigate('scheduler') },
      { id: 'pg-orders', label: 'Orders', meta: 'Invoices & AWB tracking', icon: Truck, run: () => onNavigate('orders') },
      { id: 'pg-lessons', label: 'Lessons', meta: 'Issues & CAD diffs', icon: ShieldAlert, run: () => onNavigate('lessons') },
      { id: 'pg-coach', label: 'Skill Coach', meta: 'Private evidence guide', icon: GraduationCap, run: () => onNavigate('coach') },
      { id: 'pg-roadmap', label: 'Roadmap', meta: 'Ruled purchase timeline', icon: CalendarRange, run: () => onNavigate('roadmap') },
      { id: 'pg-assistant', label: 'Assistant', meta: 'Ideas & approval chat', icon: Sparkles, run: () => onNavigate('assistant') },
      { id: 'pg-library', label: 'Library', meta: 'Datasheets & citations', icon: BookOpen, run: () => onNavigate('library') },
      { id: 'pg-plugins', label: 'Plugins', meta: 'External tools & skills', icon: Puzzle, run: () => onNavigate('plugins') },
      { id: 'pg-profile', label: 'Profile', meta: 'Account, photo & deletion', icon: UserRound, run: () => onNavigate('profile') },
      { id: 'pg-settings', label: 'Settings', meta: 'Theme, currency & costs', icon: Settings, run: () => onNavigate('settings') },
    ];

    const parts = state.components.slice(0, 20).map((c) => {
      const s = computeComponentStock(c, state.allocations);
      return {
        id: `pt-${c.id}`,
        label: c.name,
        meta: `${s.free} you can use · ${c.location}`,
        icon: Cpu,
        run: () => onInspectPart(c.id),
      };
    });

    const projs = state.projects.map((p) => ({
      id: `pr-${p.id}`,
      label: p.title,
      meta: `Project · ${p.status}`,
      icon: FolderKanban,
      run: () => onOpenProject(p.id),
    }));

    const all = [...pages, ...projs, ...parts];
    if (!q) return all.slice(0, 12);
    return all
      .filter((a) => a.label.toLowerCase().includes(q) || a.meta.toLowerCase().includes(q))
      .slice(0, 14);
  }, [query, state.components, state.allocations, state.projects, onNavigate, onInspectPart, onOpenProject]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <button
        type="button"
        aria-label="Close command palette"
        onClick={onClose}
        className="fixed inset-0 bg-black/45"
      />
      <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-xl border border-[#dfddd5] bg-[#faf9f6] shadow-2xl dark:border-[#2d323c] dark:bg-[#1a1d23]">
        <div className="flex items-center gap-3 border-b border-[#e2e0d8] px-4 py-3 dark:border-[#2a2e38]">
          <Search className="h-4 w-4 text-[#6c6e75] dark:text-[#8d919a]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a part, project, or tool..."
            aria-label="Search commands, parts, and projects"
            className="w-full bg-transparent text-sm text-[#1c1d1f] placeholder:text-[#787a82] focus:outline-none dark:text-white"
          />
          <kbd className="rounded border border-[#dfddd5] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#6c6e75] dark:border-[#343944] dark:bg-[#131519] dark:text-[#8d919a]">
            Esc
          </kbd>
        </div>

        <ul className="max-h-[420px] overflow-y-auto p-2">
          {actions.length === 0 ? (
            <li className="px-3 py-6 text-center text-xs text-[#6c6e75] dark:text-[#8d919a]">
              No matching tools, projects, or parts.
            </li>
          ) : (
            actions.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      item.run();
                      onClose();
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-[#eae7df] dark:hover:bg-[#252931]"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0 text-[#a34923] dark:text-[#e08a5a]" />
                      <span className="truncate font-medium text-[#1c1d1f] dark:text-white">
                        {item.label}
                      </span>
                    </span>
                    <span className="truncate font-mono text-[11px] text-[#6c6e75] dark:text-[#8d919a]">
                      {item.meta}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
