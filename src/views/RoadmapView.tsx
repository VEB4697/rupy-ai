import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, BookmarkPlus, ChevronDown, RotateCcw, Users } from 'lucide-react';
import type { WorkspaceState } from '../types/domain';
import { computeBudgetRoadmap } from '../core/budget';
import {
  formatMonthLabel,
  formatPaise,
  paiseToRupeesInput,
  rupeesToPaise,
} from '../core/money';
import { EmptyState } from '../components/EmptyState';

interface RoadmapViewProps {
  state: WorkspaceState;
  onUpdateAllowance: (paise: number) => void;
  onToggleBuyCheaper: (value: boolean) => void;
  onSetMonthFunding: (
    projectId: string,
    month: string,
    expectedPaise: number,
    receivedPaise: number | null,
    contributor?: string
  ) => void;
  onAddContribution: (entry: {
    projectId: string;
    month: string;
    expectedPaise: number;
    receivedPaise: number | null;
    contributor: string;
  }) => void;
  onSaveVersion: (
    projectId: string,
    label: string,
    totalCostPaise: number,
    completionMonth: string | null,
    monthsCount: number
  ) => void;
}

export function RoadmapView({
  state,
  onUpdateAllowance,
  onToggleBuyCheaper,
  onSetMonthFunding,
  onAddContribution,
  onSaveVersion,
}: RoadmapViewProps) {
  const defaultProject =
    state.projects.find((p) =>
      state.bomItems.some((b) => b.projectId === p.id)
    ) ?? state.projects[0];

  const [projectId, setProjectId] = useState(defaultProject?.id ?? '');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [allowanceInput, setAllowanceInput] = useState(
    paiseToRupeesInput(state.settings.defaultMonthlyAllowancePaise)
  );
  const [contribMonth, setContribMonth] = useState('');
  const [contribName, setContribName] = useState('');
  const [contribAmount, setContribAmount] = useState('');
  const [versionLabel, setVersionLabel] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const activeProject =
    state.projects.find((p) => p.id === projectId) ?? state.projects[0];

  const projectBom = useMemo(
    () =>
      activeProject
        ? state.bomItems.filter((b) => b.projectId === activeProject.id)
        : [],
    [state.bomItems, activeProject]
  );

  const projectFunding = useMemo(
    () =>
      activeProject
        ? state.fundingEntries.filter((f) => f.projectId === activeProject.id)
        : [],
    [state.fundingEntries, activeProject]
  );

  const plan = useMemo(() => {
    if (!activeProject) return null;
    return computeBudgetRoadmap({
      bomItems: projectBom,
      fundingEntries: projectFunding,
      openingBalancePaise: Math.max(0, rupeesToPaise(openingBalance)),
      defaultMonthlyAllowancePaise: state.settings.defaultMonthlyAllowancePaise,
      buyCheaperFirst: state.settings.buyCheaperFirst,
    });
  }, [
    activeProject,
    projectBom,
    projectFunding,
    openingBalance,
    state.settings.defaultMonthlyAllowancePaise,
    state.settings.buyCheaperFirst,
  ]);

  const versions = useMemo(
    () =>
      activeProject
        ? state.budgetVersions.filter((v) => v.projectId === activeProject.id)
        : [],
    [state.budgetVersions, activeProject]
  );

  const handleApplyAllowance = () => {
    onUpdateAllowance(Math.max(0, rupeesToPaise(allowanceInput)));
  };

  const handleAddContrib = (e: FormEvent) => {
    e.preventDefault();
    if (!activeProject || !contribMonth || !contribName.trim()) return;
    const paise = Math.max(0, rupeesToPaise(contribAmount));
    if (paise <= 0) return;
    onAddContribution({
      projectId: activeProject.id,
      month: contribMonth,
      expectedPaise: paise,
      receivedPaise: paise,
      contributor: contribName.trim(),
    });
    setContribName('');
    setContribAmount('');
  };

  const handleSaveSnapshot = () => {
    if (!activeProject || !plan || !plan.ok) return;
    const label = versionLabel.trim() || `Snapshot (${plan.monthsToComplete} mo)`;
    onSaveVersion(
      activeProject.id,
      label,
      plan.totalCostPaise,
      plan.completionMonth,
      plan.monthsToComplete
    );
    setVersionLabel('');
    setSavedNotice(`Saved plan version "${label}".`);
    setTimeout(() => setSavedNotice(''), 3000);
  };

  if (!activeProject) {
    return (
      <EmptyState
        title="No project selected for roadmap"
        description="Create a project with BOM items to run the deterministic monthly purchase engine."
        dark={state.settings.theme === 'dark'}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1c1d1f] dark:text-white">
            Roadmap
          </h1>
          <p className="mt-1 text-xs text-[#55575c] dark:text-[#a0a3ab]">
            Exact integer-paise math. Marking a month missed shifts dates forward without changing total cost.
          </p>
        </div>

        <div className="relative flex items-center">
          <label htmlFor="roadmap-project" className="sr-only">
            Select project
          </label>
          <select
            id="roadmap-project"
            value={activeProject.id}
            onChange={(e) => setProjectId(e.target.value)}
            className="appearance-none rounded-lg border border-[#d6d3c9] bg-white py-2 pl-3.5 pr-10 text-xs font-semibold text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#1a1d23] dark:text-white"
          >
            {state.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute right-3 h-3.5 w-3.5 text-[#6c6e75] dark:text-[#8d919a]"
          />
        </div>
      </div>

      {/* Deterministic Engine Controls */}
      <section className="rounded-xl border border-[#dfddd5] bg-white p-5 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
        <div className="grid gap-4 md:grid-cols-12 md:items-end">
          <div className="md:col-span-3">
            <label htmlFor="rm-allowance" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
              Monthly allowance ({state.settings.currency})
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="rm-allowance"
                type="number"
                min="0"
                step="100"
                value={allowanceInput}
                onChange={(e) => setAllowanceInput(e.target.value)}
                onBlur={handleApplyAllowance}
                className="w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              />
              <button
                type="button"
                onClick={handleApplyAllowance}
                className="rounded-lg border border-[#d6d3c9] px-3 text-xs font-medium text-[#3b3d42] hover:bg-[#f0eee8] whitespace-nowrap shrink-0 dark:border-[#2d323c] dark:text-[#d0d2d7] dark:hover:bg-[#252931]"
              >
                Apply
              </button>
            </div>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="rm-opening" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
              Opening balance ({state.settings.currency})
            </label>
            <input
              id="rm-opening"
              type="number"
              min="0"
              step="100"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
            />
          </div>

          <div className="md:col-span-3">
            <label className="flex h-10 cursor-pointer items-center gap-2 text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
              <input
                type="checkbox"
                checked={state.settings.buyCheaperFirst}
                onChange={(e) => onToggleBuyCheaper(e.target.checked)}
                className="h-4 w-4 rounded border-[#d6d3c9] accent-[#a34923]"
              />
              <span>Buy cheaper ready items first</span>
            </label>
          </div>

          <div className="flex items-center gap-2 md:col-span-3 md:justify-end">
            <input
              type="text"
              value={versionLabel}
              onChange={(e) => setVersionLabel(e.target.value)}
              placeholder="Plan label..."
              aria-label="Plan version label"
              className="min-w-[120px] flex-1 max-w-[180px] rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-xs text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
            />
            <button
              type="button"
              onClick={handleSaveSnapshot}
              className="rupy-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              <span>Save</span>
            </button>
          </div>
        </div>
        {savedNotice && (
          <p className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {savedNotice}
          </p>
        )}
      </section>

      {/* Summary Readout Strip */}
      {plan && (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[#dfddd5] bg-white p-4 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#6c6e75] dark:text-[#8d919a]">Total cost</p>
            <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-[#1c1d1f] dark:text-white">
              {formatPaise(plan.totalCostPaise, state.settings.currency)}
            </p>
          </div>
          <div className="rounded-xl border border-[#dfddd5] bg-white p-4 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#6c6e75] dark:text-[#8d919a]">Already bought</p>
            <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatPaise(plan.purchasedAlreadyPaise, state.settings.currency)}
            </p>
          </div>
          <div className="rounded-xl border border-[#dfddd5] bg-white p-4 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#6c6e75] dark:text-[#8d919a]">Left to buy</p>
            <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-[#1c1d1f] dark:text-white">
              {formatPaise(plan.remainingCostPaise, state.settings.currency)}
            </p>
          </div>
          <div className="rounded-xl border border-[#dfddd5] bg-white p-4 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#6c6e75] dark:text-[#8d919a]">Projected finish</p>
            <p className="mt-1.5 text-xl font-bold text-[#a34923] dark:text-[#e08a5a]">
              {plan.completionMonth ? formatMonthLabel(plan.completionMonth) : 'Unscheduled'}
            </p>
            {plan.monthsToComplete > 0 && (
              <p className="mt-0.5 font-mono text-[11px] text-[#6c6e75] tabular-nums dark:text-[#8d919a]">
                {plan.monthsToComplete} month(s) total
              </p>
            )}
          </div>
        </section>
      )}

      {/* Warnings */}
      {plan && plan.warnings.length > 0 && (
        <div className="space-y-2 rounded-xl border border-amber-300/70 bg-amber-50/70 p-4 dark:border-amber-900/60 dark:bg-amber-950/30">
          {plan.warnings.map((w, i) => (
            <div key={i} className="flex items-start gap-2 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>{w.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* Ruled Month-by-Month Schedule */}
      {plan && !plan.ok ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {plan.error}
        </div>
      ) : plan && plan.months.length > 0 ? (
        <div className="space-y-2.5 border-l-2 border-[#d6d3c9] pl-4 dark:border-[#2e333e]">
          {plan.months.map((m) => (
            <article
              key={m.month}
              className="rounded-xl border border-[#dfddd5] bg-white p-4 sm:p-5 dark:border-[#2a2e38] dark:bg-[#1a1d23]"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-[#1c1d1f] dark:text-white">
                      Month {m.index} · {formatMonthLabel(m.month)}
                    </h2>
                    <span
                      className={`inline-flex items-center gap-1 font-mono text-[11px] font-medium capitalize ${
                        m.status === 'missed'
                          ? 'text-red-600 dark:text-red-400'
                          : m.status === 'received'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : m.status === 'partial'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-[#6c6e75] dark:text-[#8d919a]'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          m.status === 'missed'
                            ? 'bg-red-600'
                            : m.status === 'received'
                              ? 'bg-emerald-600'
                              : m.status === 'partial'
                                ? 'bg-amber-500'
                                : 'bg-[#a0a3ab]'
                        }`}
                        aria-hidden="true"
                      />
                      {m.status}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-[#6c6e75] tabular-nums dark:text-[#8d919a]">
                    Open {formatPaise(m.openingBalancePaise, state.settings.currency)} · Fund{' '}
                    {formatPaise(m.effectiveFundingPaise, state.settings.currency)} · Spend{' '}
                    {formatPaise(m.spentPaise, state.settings.currency)} · Close{' '}
                    {formatPaise(m.closingBalancePaise, state.settings.currency)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onSetMonthFunding(
                        activeProject.id,
                        m.month,
                        m.expectedFundingPaise,
                        0
                      )
                    }
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      m.status === 'missed'
                        ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300'
                        : 'border-[#d6d3c9] text-[#3b3d42] hover:bg-[#f0eee8] dark:border-[#2d323c] dark:text-[#d0d2d7] dark:hover:bg-[#252931]'
                    }`}
                  >
                    Mark missed
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSetMonthFunding(
                        activeProject.id,
                        m.month,
                        m.expectedFundingPaise,
                        m.expectedFundingPaise
                      )
                    }
                    className="rounded-lg border border-[#d6d3c9] px-2.5 py-1.5 text-[11px] font-medium text-[#3b3d42] hover:bg-[#f0eee8] whitespace-nowrap shrink-0 dark:border-[#2d323c] dark:text-[#d0d2d7] dark:hover:bg-[#252931]"
                  >
                    Mark received
                  </button>
                  {m.status !== 'planned' && (
                    <button
                      type="button"
                      onClick={() =>
                        onSetMonthFunding(
                          activeProject.id,
                          m.month,
                          m.expectedFundingPaise,
                          null
                        )
                      }
                      aria-label={`Reset funding status for ${formatMonthLabel(m.month)}`}
                      className="rounded-lg border border-[#d6d3c9] p-1.5 text-[#6c6e75] hover:bg-[#f0eee8] hover:text-[#1c1d1f] dark:border-[#2d323c] dark:text-[#8d919a] dark:hover:bg-[#252931] dark:hover:text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {m.purchases.length > 0 ? (
                <ul className="mt-3 divide-y divide-[#eceae2] border-t border-[#eceae2] pt-1 dark:divide-[#252931] dark:border-[#252931]">
                  {m.purchases.map((p) => (
                    <li
                      key={p.bomItemId}
                      className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                    >
                      <div>
                        <span className="font-medium text-[#1c1d1f] dark:text-white">
                          {p.name}
                        </span>
                        <span className="ml-2 font-mono text-[11px] text-[#6c6e75] tabular-nums dark:text-[#8d919a]">
                          ×{p.qty} · P{p.priority}
                        </span>
                        {p.perishableWarning && (
                          <p className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-400">
                            {p.perishableWarning}
                          </p>
                        )}
                      </div>
                      <span className="font-mono font-medium tabular-nums text-[#1c1d1f] dark:text-white">
                        {formatPaise(p.costPaise, state.settings.currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 border-t border-[#eceae2] pt-2.5 text-xs text-[#6c6e75] dark:border-[#252931] dark:text-[#8d919a]">
                  {m.savingForItemName
                    ? `Saving up for ${m.savingForItemName} — balance carried forward.`
                    : 'No purchases scheduled this month.'}
                </p>
              )}
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          title="All shopping list items purchased"
          description="Add pending items in the project's shopping list tab to generate a monthly plan."
          dark={state.settings.theme === 'dark'}
        />
      )}

      {/* Team Contributions + Saved Versions */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-[#dfddd5] bg-white p-5 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#a34923] dark:text-[#e08a5a]" />
            <h2 className="text-sm font-semibold text-[#1c1d1f] dark:text-white">
              Add team contribution
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#55575c] dark:text-[#a0a3ab]">
            Multiple contributors sum cleanly for the same month.
          </p>
          <form onSubmit={handleAddContrib} className="mt-3.5 grid gap-2.5 sm:grid-cols-3">
            <input
              type="month"
              required
              value={contribMonth}
              onChange={(e) => setContribMonth(e.target.value)}
              aria-label="Contribution month"
              className="rounded-lg border border-[#d6d3c9] bg-white px-2.5 py-2 font-mono text-xs text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
            />
            <input
              type="text"
              required
              value={contribName}
              onChange={(e) => setContribName(e.target.value)}
              placeholder="Contributor name"
              aria-label="Contributor name"
              className="rounded-lg border border-[#d6d3c9] bg-white px-2.5 py-2 text-xs text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
            />
            <input
              type="number"
              required
              min="1"
              value={contribAmount}
              onChange={(e) => setContribAmount(e.target.value)}
              placeholder={`Amount (${state.settings.currency})`}
              aria-label="Contribution amount"
              className="rounded-lg border border-[#d6d3c9] bg-white px-2.5 py-2 font-mono text-xs tabular-nums text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
            />
            <button
              type="submit"
              className="sm:col-span-3 rounded-lg border border-[#d6d3c9] py-2 text-xs font-semibold text-[#1c1d1f] hover:bg-[#f0eee8] dark:border-[#2d323c] dark:text-[#e4e6eb] dark:hover:bg-[#252931]"
            >
              Add contribution & replan
            </button>
          </form>
        </section>

        <section className="rounded-xl border border-[#dfddd5] bg-white p-5 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
          <h2 className="text-sm font-semibold text-[#1c1d1f] dark:text-white">
            Saved plan versions
          </h2>
          {versions.length === 0 ? (
            <p className="mt-2.5 text-xs text-[#55575c] dark:text-[#a0a3ab]">
              Save snapshots before changing prices or allowances to compare schedules.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[#eceae2] text-xs dark:divide-[#252931]">
              {versions.map((v) => (
                <li key={v.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-[#1c1d1f] dark:text-white">{v.label}</p>
                    <p className="font-mono text-[11px] text-[#6c6e75] tabular-nums dark:text-[#8d919a]">
                      {v.completionMonth ? formatMonthLabel(v.completionMonth) : 'Unscheduled'} ·{' '}
                      {v.monthsCount} mo
                    </p>
                  </div>
                  <span className="font-mono font-medium tabular-nums text-[#3b3d42] dark:text-[#d0d2d7]">
                    {formatPaise(v.totalCostPaise, state.settings.currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
