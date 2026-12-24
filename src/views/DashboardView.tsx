import { useMemo } from 'react';
import { ArrowRight, Bell, Check, Clock, Plus, X } from 'lucide-react';
import type { NavSection, WorkspaceState } from '../types/domain';
import { computeComponentStock } from '../core/inventory';
import { computeBudgetRoadmap } from '../core/budget';
import { buildResumeBriefFacts } from '../core/resume';
import { formatMonthLabel, formatPaise, formatRelativeDate } from '../core/money';

interface DashboardViewProps {
  state: WorkspaceState;
  onNavigate: (section: NavSection) => void;
  onOpenProject: (projectId: string) => void;
  onSnoozeReminder: (id: string, days: number) => void;
  onDismissReminder: (id: string) => void;
  onAddReminder: () => void;
  onDismissFirstRun: () => void;
}

export function DashboardView({
  state,
  onNavigate,
  onOpenProject,
  onSnoozeReminder,
  onDismissReminder,
  onAddReminder,
  onDismissFirstRun,
}: DashboardViewProps) {
  const inventoryStats = useMemo(() => {
    let totalOwned = 0;
    let totalFree = 0;
    let totalAllocated = 0;
    let totalDamaged = 0;
    let totalValuePaise = 0;
    for (const c of state.components) {
      const s = computeComponentStock(c, state.allocations);
      totalOwned += s.owned;
      totalFree += s.free;
      totalAllocated += s.allocated;
      totalDamaged += s.damaged;
      totalValuePaise += s.owned * c.unitCostPaise;
    }
    return { totalOwned, totalFree, totalAllocated, totalDamaged, totalValuePaise };
  }, [state.components, state.allocations]);

  const activeProject = useMemo(
    () =>
      state.projects.find((p) => p.status === 'active') ??
      state.projects.find((p) => p.status === 'paused') ??
      state.projects[0],
    [state.projects]
  );

  const activeBrief = useMemo(() => {
    if (!activeProject) return null;
    return buildResumeBriefFacts({
      project: activeProject,
      progressLogs: state.progressLogs,
      milestones: state.milestones,
      allocations: state.allocations,
      bomItems: state.bomItems,
      expenses: state.expenses,
      components: state.components,
    });
  }, [activeProject, state]);

  const roadmapPreview = useMemo(() => {
    if (!activeProject) return null;
    const bom = state.bomItems.filter((b) => b.projectId === activeProject.id);
    const funding = state.fundingEntries.filter((f) => f.projectId === activeProject.id);
    if (bom.length === 0) return null;
    return computeBudgetRoadmap({
      bomItems: bom,
      fundingEntries: funding,
      openingBalancePaise: 0,
      defaultMonthlyAllowancePaise: state.settings.defaultMonthlyAllowancePaise,
      buyCheaperFirst: state.settings.buyCheaperFirst,
    });
  }, [activeProject, state.bomItems, state.fundingEntries, state.settings]);

  const nextPurchase = useMemo(() => {
    if (!roadmapPreview || !roadmapPreview.ok) return null;
    for (const m of roadmapPreview.months) {
      if (m.purchases.length > 0) {
        return { month: m.month, item: m.purchases[0] };
      }
    }
    return null;
  }, [roadmapPreview]);

  const enabledReminders = state.reminders.filter((r) => r.enabled);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      {/* Compact Workbench Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1c1d1f] dark:text-white">
            Workbench
          </h1>
          <p className="mt-1 text-sm text-[#55575c] dark:text-[#a0a3ab]">
            Your parts, build ideas, purchase schedule, and last session — all in one tidy place.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('assistant')}
          className="rupy-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <span>Get a build idea</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Three-Step First Run (SPEC-02 §6) */}
      {!state.firstRunDismissed && (
        <section
          aria-label="Quick start steps"
          className="rounded-xl border border-[#dfddd5] bg-[#faf9f6] p-4 dark:border-[#2a2e38] dark:bg-[#171a20]"
        >
          <div className="flex items-center justify-between gap-2 pb-3">
            <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#6c6e75] dark:text-[#8d919a]">
              First run · Three quick steps
            </p>
            <button
              type="button"
              onClick={onDismissFirstRun}
              aria-label="Dismiss quick start"
              className="rounded p-1 text-[#6c6e75] hover:bg-[#eae7df] hover:text-[#1c1d1f] dark:hover:bg-[#252931] dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="rounded-lg border border-[#e2e0d8] bg-white p-3.5 text-left transition-colors hover:border-[#a34923] dark:border-[#2a2e38] dark:bg-[#1a1d23] dark:hover:border-[#e08a5a]"
            >
              <span className="font-mono text-[11px] font-semibold text-[#a34923] dark:text-[#e08a5a]">
                Step 1
              </span>
              <p className="mt-1 text-sm font-semibold text-[#1c1d1f] dark:text-white">
                Add parts you own
              </p>
              <p className="mt-0.5 text-xs text-[#55575c] dark:text-[#a0a3ab]">
                Labelled drawers track owned, damaged, and usable stock.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="rounded-lg border border-[#e2e0d8] bg-white p-3.5 text-left transition-colors hover:border-[#a34923] dark:border-[#2a2e38] dark:bg-[#1a1d23] dark:hover:border-[#e08a5a]"
            >
              <span className="font-mono text-[11px] font-semibold text-[#a34923] dark:text-[#e08a5a]">
                Step 2
              </span>
              <p className="mt-1 text-sm font-semibold text-[#1c1d1f] dark:text-white">
                Get a build idea
              </p>
              <p className="mt-0.5 text-xs text-[#55575c] dark:text-[#a0a3ab]">
                Ideas are checked against parts you can use right now.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('roadmap')}
              className="rounded-lg border border-[#e2e0d8] bg-white p-3.5 text-left transition-colors hover:border-[#a34923] dark:border-[#2a2e38] dark:bg-[#1a1d23] dark:hover:border-[#e08a5a]"
            >
              <span className="font-mono text-[11px] font-semibold text-[#a34923] dark:text-[#e08a5a]">
                Step 3
              </span>
              <p className="mt-1 text-sm font-semibold text-[#1c1d1f] dark:text-white">
                Plan your spending
              </p>
              <p className="mt-0.5 text-xs text-[#55575c] dark:text-[#a0a3ab]">
                A ruled month-by-month timeline shifts safely if funding is late.
              </p>
            </button>
          </div>
        </section>
      )}

      {/* Plain-Language Bench Readout Strip */}
      <section aria-label="Workbench overview metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('inventory')}
          className="rounded-xl border border-[#dfddd5] bg-white p-4 text-left transition-colors hover:border-[#b9b5aa] dark:border-[#2a2e38] dark:bg-[#1a1d23] dark:hover:border-[#424754]"
        >
          <p className="text-xs font-medium text-[#55575c] dark:text-[#a0a3ab]">
            Parts you can use
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1c1d1f] dark:text-white">
            {inventoryStats.totalFree}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#6c6e75] tabular-nums dark:text-[#8d919a]">
            {inventoryStats.totalOwned} owned · {inventoryStats.totalAllocated} in use · {inventoryStats.totalDamaged} damaged
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('assistant')}
          className="rounded-xl border border-[#dfddd5] bg-white p-4 text-left transition-colors hover:border-[#b9b5aa] dark:border-[#2a2e38] dark:bg-[#1a1d23] dark:hover:border-[#424754]"
        >
          <p className="text-xs font-medium text-[#55575c] dark:text-[#a0a3ab]">
            Saved build ideas
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1c1d1f] dark:text-white">
            {state.savedIdeas.length}
          </p>
          <p className="mt-1 text-[11px] text-[#6c6e75] dark:text-[#8d919a]">
            Checked against live parts
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('roadmap')}
          className="rounded-xl border border-[#dfddd5] bg-white p-4 text-left transition-colors hover:border-[#b9b5aa] dark:border-[#2a2e38] dark:bg-[#1a1d23] dark:hover:border-[#424754]"
        >
          <p className="text-xs font-medium text-[#55575c] dark:text-[#a0a3ab]">
            Next purchase
          </p>
          <p className="mt-2 truncate font-mono text-xl font-semibold text-[#1c1d1f] dark:text-white">
            {nextPurchase ? formatMonthLabel(nextPurchase.month) : 'None pending'}
          </p>
          <p className="mt-1 truncate font-mono text-[11px] text-[#6c6e75] tabular-nums dark:text-[#8d919a]">
            {nextPurchase
              ? `${nextPurchase.item.name} · ${formatPaise(nextPurchase.item.costPaise, state.settings.currency)}`
              : 'All planned items bought'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => activeProject && onOpenProject(activeProject.id)}
          className="rounded-xl border border-[#dfddd5] bg-white p-4 text-left transition-colors hover:border-[#b9b5aa] dark:border-[#2a2e38] dark:bg-[#1a1d23] dark:hover:border-[#424754]"
        >
          <p className="text-xs font-medium text-[#55575c] dark:text-[#a0a3ab]">
            Budget left to fund
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#a34923] dark:text-[#e08a5a]">
            {activeBrief
              ? formatPaise(activeBrief.remainingBudgetPaise, state.settings.currency)
              : formatPaise(0, state.settings.currency)}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#6c6e75] tabular-nums dark:text-[#8d919a]">
            Parts value {formatPaise(inventoryStats.totalValuePaise, state.settings.currency)}
          </p>
        </button>
      </section>

      {/* Main Split: Active Job Card (Where You Stopped) + Reminders */}
      <div className="grid items-start gap-5 lg:grid-cols-12">
        <section className="rounded-xl border border-[#dfddd5] bg-white p-5 lg:col-span-7 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eceae2] pb-3.5 dark:border-[#252931]">
            <div>
              <p className="font-mono text-[11px] text-[#6c6e75] dark:text-[#8d919a]">
                Where you stopped
              </p>
              <h2 className="mt-0.5 text-lg font-semibold text-[#1c1d1f] dark:text-white">
                {activeBrief ? activeBrief.projectTitle : 'No active project yet'}
              </h2>
            </div>
            {activeBrief && (
              <button
                type="button"
                onClick={() => onOpenProject(activeBrief.projectId)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d3c9] bg-[#faf9f6] px-3 py-1.5 text-xs font-medium text-[#1c1d1f] hover:bg-[#eae7df] whitespace-nowrap shrink-0 dark:border-[#343944] dark:bg-[#131519] dark:text-white dark:hover:bg-[#252931]"
              >
                <span>Open job card</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {activeBrief ? (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#55575c] dark:text-[#a0a3ab]">
                <span className="inline-flex items-center gap-1.5 capitalize">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" aria-hidden="true" />
                  <span>{activeBrief.status}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>Last session {formatRelativeDate(activeBrief.lastSessionDate)}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {activeBrief.completedMilestones}/{activeBrief.totalMilestones} steps done
                </span>
              </div>

              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="text-xs font-medium text-[#6c6e75] dark:text-[#8d919a]">
                    Finished last time
                  </dt>
                  <dd className="mt-0.5 text-[#1c1d1f] dark:text-[#e6e5e1]">
                    {activeBrief.lastDone}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-[#6c6e75] dark:text-[#8d919a]">
                    Do this next
                  </dt>
                  <dd className="mt-0.5 font-medium text-[#a34923] dark:text-[#e08a5a]">
                    {activeBrief.nextStep}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-[#6c6e75] dark:text-[#8d919a]">
                    Waiting on
                  </dt>
                  <dd className="mt-0.5 text-[#55575c] dark:text-[#a0a3ab]">
                    {activeBrief.blockers}
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="py-8 text-center">
              <p className="text-sm text-[#55575c] dark:text-[#a0a3ab]">
                Create a project to keep notes, parts, and budget in one place.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="rupy-btn-primary mt-3 rounded-lg px-4 py-2 text-xs font-semibold"
              >
                New project
              </button>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[#dfddd5] bg-white p-5 lg:col-span-5 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
          <div className="flex items-center justify-between gap-2 border-b border-[#eceae2] pb-3.5 dark:border-[#252931]">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#a34923] dark:text-[#e08a5a]" />
              <h2 className="text-base font-semibold text-[#1c1d1f] dark:text-white">
                Reminders
              </h2>
            </div>
            <button
              type="button"
              onClick={onAddReminder}
              className="inline-flex items-center gap-1 rounded-md border border-[#d6d3c9] px-2.5 py-1 text-xs font-medium text-[#44464b] hover:bg-[#f0eee8] dark:border-[#343944] dark:text-[#b4b7bf] dark:hover:bg-[#252931]"
            >
              <Plus className="h-3 w-3" />
              <span>Add</span>
            </button>
          </div>

          {enabledReminders.length === 0 ? (
            <p className="py-6 text-xs text-[#6c6e75] dark:text-[#8d919a]">
              No active reminders right now.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[#eceae2] dark:divide-[#252931]">
              {enabledReminders.map((rem) => {
                const proj = state.projects.find((p) => p.id === rem.projectId);
                const isOverdue = rem.dueAt < today;
                return (
                  <li key={rem.id} className="py-3 first:pt-1 last:pb-0">
                    <p className="text-sm font-medium text-[#1c1d1f] dark:text-white">
                      {rem.title}
                    </p>
                    <p
                      className={`mt-1 inline-flex items-center gap-1.5 font-mono text-[11px] tabular-nums ${
                        isOverdue
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-[#6c6e75] dark:text-[#8d919a]'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${isOverdue ? 'bg-red-600' : 'bg-amber-500'}`}
                        aria-hidden="true"
                      />
                      <span>
                        {isOverdue ? 'Overdue' : 'Due'} {rem.dueAt} · {proj?.title ?? 'Project'}
                      </span>
                    </p>
                    <div className="mt-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSnoozeReminder(rem.id, 7)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#d6d3c9] px-2.5 py-1 text-[11px] font-medium text-[#44464b] hover:bg-[#f0eee8] dark:border-[#343944] dark:text-[#b4b7bf] dark:hover:bg-[#252931]"
                      >
                        <Clock className="h-3 w-3" />
                        <span>Snooze 7d</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDismissReminder(rem.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#d6d3c9] px-2.5 py-1 text-[11px] font-medium text-[#44464b] hover:bg-[#f0eee8] dark:border-[#343944] dark:text-[#b4b7bf] dark:hover:bg-[#252931]"
                      >
                        <Check className="h-3 w-3" />
                        <span>Done</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Activity Ledger */}
      <section className="rounded-xl border border-[#dfddd5] bg-white p-5 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
        <div className="flex items-center justify-between border-b border-[#eceae2] pb-3 dark:border-[#252931]">
          <h2 className="text-sm font-semibold text-[#1c1d1f] dark:text-white">
            Recent bench log
          </h2>
          <span className="font-mono text-[11px] text-[#6c6e75] tabular-nums dark:text-[#8d919a]">
            {state.auditLog.length} entries
          </span>
        </div>
        {state.auditLog.length === 0 ? (
          <p className="py-5 text-xs text-[#6c6e75] dark:text-[#8d919a]">
            No actions logged yet.
          </p>
        ) : (
          <ul className="divide-y divide-[#eceae2] dark:divide-[#252931]">
            {state.auditLog.slice(0, 6).map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-medium text-[#1c1d1f] dark:text-white">
                    {entry.target}
                  </span>
                  <span className="mx-1.5 text-[#c8c5bc] dark:text-[#343944]" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#55575c] dark:text-[#a0a3ab]">{entry.summary}</span>
                </div>
                <span className="font-mono text-[11px] text-[#6c6e75] tabular-nums whitespace-nowrap shrink-0 dark:text-[#8d919a]">
                  {entry.actor === 'ai' ? 'AI (approved)' : 'You'} · {formatRelativeDate(entry.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
