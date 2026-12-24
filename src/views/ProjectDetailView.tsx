import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Clock,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  BomItem,
  ProjectItem,
  ProjectStatus,
  WorkspaceState,
} from '../types/domain';
import { computeComponentStock } from '../core/inventory';
import { itemTotalPaise } from '../core/budget';
import { buildResumeBriefFacts } from '../core/resume';
import {
  currentYearMonth,
  formatMonthLabel,
  formatPaise,
  formatRelativeDate,
  rupeesToPaise,
} from '../core/money';
import { ProjectHardwareTabs } from '../components/ProjectHardwareTabs';

interface ProjectDetailViewProps {
  project: ProjectItem;
  state: WorkspaceState;
  onBack: () => void;
  onUpdateProject: (id: string, patch: Partial<Omit<ProjectItem, 'id' | 'createdAt'>>) => void;
  onAllocate: (projectId: string, componentId: string, qty: number) => { ok: boolean; reason?: string };
  onReleaseAllocation: (allocationId: string) => void;
  onAddMilestone: (projectId: string, title: string, targetMonth: string) => void;
  onCycleMilestone: (id: string) => void;
  onAddBom: (item: Omit<BomItem, 'id' | 'manualOrder'>) => void;
  onUpdateBom: (id: string, patch: Partial<Omit<BomItem, 'id'>>) => void;
  onDeleteBom: (id: string) => void;
  onAddExpense: (entry: {
    projectId: string;
    bomItemId?: string;
    description: string;
    amountPaise: number;
    date: string;
  }) => void;
  onLogProgress: (entry: {
    projectId: string;
    done: string;
    nextStep: string;
    blockers: string;
    commitSha?: string;
  }) => void;
  onCreateMissingFolders: (projectId: string, paths: string[]) => void;
  onBumpVersion: (projectId: string, nextVersion: string, summary: string) => void;
  onAddFirmwareTemplate: (projectId: string, framework: 'platformio' | 'arduino') => void;
}

type DetailTab = 'resume' | 'workspace' | 'revisions' | 'showcase' | 'parts' | 'milestones' | 'bom' | 'expenses';

export function ProjectDetailView({
  project,
  state,
  onBack,
  onUpdateProject,
  onAllocate,
  onReleaseAllocation,
  onAddMilestone,
  onCycleMilestone,
  onAddBom,
  onUpdateBom,
  onDeleteBom,
  onAddExpense,
  onLogProgress,
  onCreateMissingFolders,
  onBumpVersion,
  onAddFirmwareTemplate,
}: ProjectDetailViewProps) {
  const [tab, setTab] = useState<DetailTab>('resume');

  // Resume / Progress form
  const [doneText, setDoneText] = useState('');
  const [nextStepText, setNextStepText] = useState('');
  const [blockersText, setBlockersText] = useState('');
  const [aiBrief, setAiBrief] = useState('');
  const [aiBriefError, setAiBriefError] = useState('');
  const [aiBriefLoading, setAiBriefLoading] = useState(false);

  // Allocation form
  const [selectedCompId, setSelectedCompId] = useState(state.components[0]?.id ?? '');
  const [allocQty, setAllocQty] = useState('1');
  const [allocError, setAllocError] = useState('');

  // Milestone form
  const [msTitle, setMsTitle] = useState('');
  const [msMonth, setMsMonth] = useState(currentYearMonth());

  // BOM form
  const [bomName, setBomName] = useState('');
  const [bomQty, setBomQty] = useState('1');
  const [bomPrice, setBomPrice] = useState('');
  const [bomPriority, setBomPriority] = useState<1 | 2 | 3>(2);
  const [bomPerishable, setBomPerishable] = useState(false);
  const [bomVolatile, setBomVolatile] = useState(false);

  // Expense form
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');

  const brief = useMemo(
    () =>
      buildResumeBriefFacts({
        project,
        progressLogs: state.progressLogs,
        milestones: state.milestones,
        allocations: state.allocations,
        bomItems: state.bomItems,
        expenses: state.expenses,
        components: state.components,
      }),
    [project, state]
  );

  const projectAllocs = useMemo(
    () => state.allocations.filter((a) => a.projectId === project.id),
    [state.allocations, project.id]
  );

  const projectMilestones = useMemo(
    () =>
      state.milestones
        .filter((m) => m.projectId === project.id)
        .sort((a, b) => a.order - b.order),
    [state.milestones, project.id]
  );

  const projectBom = useMemo(
    () =>
      state.bomItems
        .filter((b) => b.projectId === project.id)
        .sort((a, b) => a.priority - b.priority || a.manualOrder - b.manualOrder),
    [state.bomItems, project.id]
  );

  const projectExpenses = useMemo(
    () => state.expenses.filter((e) => e.projectId === project.id),
    [state.expenses, project.id]
  );

  const handleGenerateBrief = async () => {
    setAiBriefLoading(true);
    setAiBriefError('');
    try {
      const res = await fetch('/api/ai/resume-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ facts: brief }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiBriefError(data.error ?? 'Could not generate AI resume summary.');
        return;
      }
      setAiBrief(data.summary ?? '');
    } catch {
      setAiBriefError('Unable to reach server AI endpoint. Your database brief above is always available offline.');
    } finally {
      setAiBriefLoading(false);
    }
  };

  const handleLogSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!doneText.trim() || !nextStepText.trim()) return;
    onLogProgress({
      projectId: project.id,
      done: doneText.trim(),
      nextStep: nextStepText.trim(),
      blockers: blockersText.trim(),
    });
    setDoneText('');
    setNextStepText('');
    setBlockersText('');
  };

  const handleAllocSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCompId) return;
    const res = onAllocate(project.id, selectedCompId, Number.parseInt(allocQty, 10) || 0);
    if (!res.ok) {
      setAllocError(res.reason ?? 'Allocation rejected.');
    } else {
      setAllocError('');
      setAllocQty('1');
    }
  };

  const handleMilestoneSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!msTitle.trim()) return;
    onAddMilestone(project.id, msTitle.trim(), msMonth);
    setMsTitle('');
  };

  const handleBomSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!bomName.trim()) return;
    onAddBom({
      projectId: project.id,
      name: bomName.trim(),
      qty: Math.max(1, Number.parseInt(bomQty, 10) || 1),
      unitPricePaise: Math.max(0, rupeesToPaise(bomPrice)),
      priority: bomPriority,
      dependsOn: [],
      perishable: bomPerishable,
      volatilePrice: bomVolatile,
    });
    setBomName('');
    setBomQty('1');
    setBomPrice('');
    setBomPerishable(false);
    setBomVolatile(false);
  };

  const handleExpenseSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!expDesc.trim()) return;
    const amountPaise = Math.max(0, rupeesToPaise(expAmount));
    if (amountPaise <= 0) return;
    onAddExpense({
      projectId: project.id,
      description: expDesc.trim(),
      amountPaise,
      date: new Date().toISOString().slice(0, 10),
    });
    setExpDesc('');
    setExpAmount('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6c6e75] hover:text-[#1c1d1f] dark:text-[#8d919a] dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to projects</span>
          </button>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#1c1d1f] dark:text-white">
            {project.title}
          </h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#55575c] dark:text-[#a0a3ab]">
            {project.goal}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="prj-detail-status" className="sr-only">
            Project status
          </label>
          <select
            id="prj-detail-status"
            value={project.status}
            onChange={(e) =>
              onUpdateProject(project.id, { status: e.target.value as ProjectStatus })
            }
            className="rounded-lg border border-[#d6d3c9] bg-white px-3.5 py-2 text-xs font-semibold capitalize text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#1a1d23] dark:text-white"
          >
            {(['idea', 'planned', 'active', 'paused', 'completed', 'archived'] as ProjectStatus[]).map(
              (s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              )
            )}
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Project sections"
        className="flex w-fit max-w-full items-center gap-0.5 overflow-x-auto rounded-lg border border-[#dfddd5] bg-[#eae7df]/70 p-0.5 dark:border-[#2a2e38] dark:bg-[#171a20]"
      >
        {(
          [
            ['resume', 'Resume'],
            ['workspace', 'Workspace & Code'],
            ['revisions', 'Revisions & 3D'],
            ['showcase', 'Showcase'],
            ['parts', `Parts (${projectAllocs.length})`],
            ['milestones', `Milestones (${brief.completedMilestones}/${brief.totalMilestones})`],
            ['bom', `BOM (${projectBom.length})`],
            ['expenses', `Expenses (${projectExpenses.length})`],
          ] as [DetailTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === id
                ? 'bg-white text-[#1c1d1f] shadow-xs dark:bg-[#252931] dark:text-white'
                : 'text-[#55575c] hover:text-[#1c1d1f] dark:text-[#8d919a] dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {(tab === 'workspace' || tab === 'revisions' || tab === 'showcase') && (
        <ProjectHardwareTabs
          tab={tab}
          project={project}
          state={state}
          onCreateMissingFolders={onCreateMissingFolders}
          onBumpVersion={onBumpVersion}
          onAddFirmwareTemplate={onAddFirmwareTemplate}
        />
      )}

      {tab === 'resume' && (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <section className="rounded-xl border border-[#dfddd5] bg-white p-5 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-[#1c1d1f] dark:text-white">
                  Where you stopped
                </h2>
                <button
                  type="button"
                  onClick={handleGenerateBrief}
                  disabled={aiBriefLoading}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d3c9] px-3 py-1.5 text-xs font-medium text-[#3b3d42] hover:bg-[#f0eee8] disabled:opacity-60 dark:border-[#2d323c] dark:text-[#d0d2d7] dark:hover:bg-[#252931]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#a34923] dark:text-[#e08a5a]" />
                  <span>{aiBriefLoading ? 'Summarizing...' : 'Polish with AI'}</span>
                </button>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-3 border-b border-[#eceae2] pb-4 text-xs text-[#6c6e75] tabular-nums dark:border-[#252931] dark:text-[#8d919a]">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider">Last session</p>
                  <p className="mt-0.5 font-medium text-[#1c1d1f] dark:text-white">
                    {formatRelativeDate(brief.lastSessionDate)}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider">Reserved parts</p>
                  <p className="mt-0.5 font-mono font-medium text-[#1c1d1f] dark:text-white">
                    {brief.allocatedPartsCount} units
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider">Left to buy</p>
                  <p className="mt-0.5 font-mono font-medium text-[#1c1d1f] dark:text-white">
                    {formatPaise(brief.remainingBudgetPaise, state.settings.currency)}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2.5 text-xs leading-relaxed">
                <p>
                  <span className="font-semibold text-[#1c1d1f] dark:text-white">Done: </span>
                  <span className="text-[#55575c] dark:text-[#a0a3ab]">{brief.lastDone}</span>
                </p>
                <p>
                  <span className="font-semibold text-[#1c1d1f] dark:text-white">Next step: </span>
                  <span className="text-[#a34923] font-medium dark:text-[#e08a5a]">{brief.nextStep}</span>
                </p>
                <p>
                  <span className="font-semibold text-[#1c1d1f] dark:text-white">Blockers: </span>
                  <span className="text-[#55575c] dark:text-[#a0a3ab]">{brief.blockers}</span>
                </p>
              </div>

              {aiBrief && (
                <div className="mt-4 rounded-lg border border-[#eceae2] bg-[#faf9f6] p-3.5 text-xs leading-relaxed text-[#2d2f34] dark:border-[#252931] dark:bg-[#121417] dark:text-[#d7d9de]">
                  {aiBrief}
                </div>
              )}
              {aiBriefError && (
                <p className="mt-3 text-xs text-red-600 dark:text-red-400">{aiBriefError}</p>
              )}
            </section>

            <section className="rounded-xl border border-[#dfddd5] bg-white p-5 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
              <h2 className="text-base font-semibold text-[#1c1d1f] dark:text-white">
                Session history
              </h2>
              {brief.recentLogs.length === 0 ? (
                <p className="mt-3 text-xs text-[#6c6e75] dark:text-[#8d919a]">
                  No progress notes recorded yet.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-[#eceae2] dark:divide-[#252931]">
                  {brief.recentLogs.map((log) => (
                    <li key={log.id} className="py-3 first:pt-0 last:pb-0 text-xs">
                      <p className="font-mono text-[11px] text-[#6c6e75] tabular-nums dark:text-[#8d919a]">
                        {formatRelativeDate(log.createdAt)}
                        {log.commitSha ? ` · commit ${log.commitSha}` : ''}
                      </p>
                      <p className="mt-1 text-[#1c1d1f] dark:text-[#e4e6eb]">{log.done}</p>
                      <p className="mt-0.5 text-[#55575c] dark:text-[#a0a3ab]">
                        Next: {log.nextStep}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="rounded-xl border border-[#dfddd5] bg-white p-5 lg:col-span-5 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
            <h2 className="text-base font-semibold text-[#1c1d1f] dark:text-white">
              Log progress note
            </h2>
            <p className="mt-1 text-xs text-[#55575c] dark:text-[#a0a3ab]">
              Capture where you stopped so reopening feels effortless.
            </p>
            <form onSubmit={handleLogSubmit} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="log-done" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
                  What did you finish?
                </label>
                <textarea
                  id="log-done"
                  required
                  rows={3}
                  value={doneText}
                  onChange={(e) => setDoneText(e.target.value)}
                  placeholder="Wired encoder interrupts and verified 3.3V rail..."
                  className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="log-next" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
                  Next step when you return
                </label>
                <input
                  id="log-next"
                  type="text"
                  required
                  value={nextStepText}
                  onChange={(e) => setNextStepText(e.target.value)}
                  placeholder="Mount wheel hubs and tune PID loop"
                  className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="log-blockers" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
                  Blockers (optional)
                </label>
                <input
                  id="log-blockers"
                  type="text"
                  value={blockersText}
                  onChange={(e) => setBlockersText(e.target.value)}
                  placeholder="Waiting on aluminum standoffs..."
                  className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
                />
              </div>
              <button type="submit" className="rupy-btn-primary w-full rounded-lg py-2 text-xs font-semibold">
                Save progress note
              </button>
            </form>
          </section>
        </div>
      )}

      {tab === 'parts' && (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="overflow-x-auto rounded-xl border border-[#dfddd5] bg-white lg:col-span-8 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#eceae2] bg-[#faf9f6] text-[11px] font-medium text-[#6c6e75] dark:border-[#252931] dark:bg-[#15181e] dark:text-[#8d919a]">
                <tr>
                  <th className="px-4 py-3">Part</th>
                  <th className="px-4 py-3">Drawer bin</th>
                  <th className="px-4 py-3 text-right">Qty reserved</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eceae2] dark:divide-[#252931]">
                {projectAllocs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-xs text-[#6c6e75] dark:text-[#8d919a]">
                      No parts reserved for this project yet.
                    </td>
                  </tr>
                ) : (
                  projectAllocs.map((alloc) => {
                    const comp = state.components.find((c) => c.id === alloc.componentId);
                    return (
                      <tr key={alloc.id}>
                        <td className="px-4 py-3 font-medium text-[#1c1d1f] dark:text-white">
                          {comp?.name ?? alloc.componentId}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#6c6e75] dark:text-[#8d919a]">
                          {comp?.location ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[#3b3d42] dark:text-[#d0d2d7]">
                          {alloc.qty}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => onReleaseAllocation(alloc.id)}
                            className="rounded-lg border border-[#d6d3c9] px-2.5 py-1 text-[11px] font-medium text-[#3b3d42] hover:bg-[#f0eee8] dark:border-[#2d323c] dark:text-[#d0d2d7] dark:hover:bg-[#252931]"
                          >
                            Release
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <section className="rounded-xl border border-[#dfddd5] bg-white p-5 lg:col-span-4 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
            <h2 className="text-base font-semibold text-[#1c1d1f] dark:text-white">
              Reserve usable part
            </h2>
            <form onSubmit={handleAllocSubmit} className="mt-4 space-y-3.5">
              {allocError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {allocError}
                </p>
              )}
              <div>
                <label htmlFor="alloc-comp" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
                  Part from bench
                </label>
                <select
                  id="alloc-comp"
                  value={selectedCompId}
                  onChange={(e) => setSelectedCompId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
                >
                  {state.components.map((c) => {
                    const s = computeComponentStock(c, state.allocations);
                    return (
                      <option key={c.id} value={c.id}>
                        {c.name} ({s.free} usable)
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label htmlFor="alloc-qty" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
                  Quantity
                </label>
                <input
                  id="alloc-qty"
                  type="number"
                  min="1"
                  value={allocQty}
                  onChange={(e) => setAllocQty(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
                />
              </div>
              <button type="submit" className="rupy-btn-primary w-full rounded-lg py-2 text-xs font-semibold">
                Reserve for project
              </button>
            </form>
          </section>
        </div>
      )}

      {tab === 'milestones' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#dfddd5] bg-white p-5 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
            <ul className="divide-y divide-[#eceae2] dark:divide-[#252931]">
              {projectMilestones.map((ms) => (
                <li key={ms.id} className="flex items-center justify-between gap-4 py-3">
                  <button
                    type="button"
                    onClick={() => onCycleMilestone(ms.id)}
                    className="flex items-center gap-3 text-left"
                  >
                    {ms.status === 'done' ? (
                      <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : ms.status === 'in_progress' ? (
                      <Clock className="h-4.5 w-4.5 shrink-0 text-[#a34923] dark:text-[#e08a5a]" />
                    ) : (
                      <Circle className="h-4.5 w-4.5 shrink-0 text-[#c4c1b8] dark:text-[#454a56]" />
                    )}
                    <div>
                      <p
                        className={`text-sm font-medium ${
                          ms.status === 'done'
                            ? 'line-through text-[#8d9098] dark:text-[#656973]'
                            : 'text-[#1c1d1f] dark:text-white'
                        }`}
                      >
                        {ms.title}
                      </p>
                      <p className="font-mono text-[11px] text-[#6c6e75] tabular-nums dark:text-[#8d919a]">
                        {formatMonthLabel(ms.targetMonth)} · {ms.status.replace('_', ' ')}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>

            <form onSubmit={handleMilestoneSubmit} className="mt-4 flex flex-wrap gap-2.5 border-t border-[#eceae2] pt-4 dark:border-[#252931]">
              <input
                type="text"
                required
                value={msTitle}
                onChange={(e) => setMsTitle(e.target.value)}
                placeholder="Add new milestone..."
                aria-label="New milestone title"
                className="min-w-[220px] flex-1 rounded-lg border border-[#d6d3c9] bg-white px-3.5 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              />
              <input
                type="month"
                value={msMonth}
                onChange={(e) => setMsMonth(e.target.value)}
                aria-label="Milestone target month"
                className="rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 font-mono text-xs text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              />
              <button
                type="submit"
                className="rupy-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add milestone</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {tab === 'bom' && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-[#dfddd5] bg-white dark:border-[#2a2e38] dark:bg-[#1a1d23]">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-[#eceae2] bg-[#faf9f6] text-[11px] font-medium text-[#6c6e75] dark:border-[#252931] dark:bg-[#15181e] dark:text-[#8d919a]">
                <tr>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-3 py-3">Priority</th>
                  <th className="px-3 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Unit price</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eceae2] dark:divide-[#252931]">
                {projectBom.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#1c1d1f] dark:text-white">{item.name}</p>
                      {(item.perishable || item.volatilePrice) && (
                        <p className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-400">
                          {item.perishable ? 'Perishable item' : ''}
                          {item.perishable && item.volatilePrice ? ' · ' : ''}
                          {item.volatilePrice ? 'Volatile price' : ''}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px] text-[#6c6e75] dark:text-[#8d919a]">
                      P{item.priority}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#3b3d42] dark:text-[#d0d2d7]">
                      {item.qty}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#3b3d42] dark:text-[#d0d2d7]">
                      {formatPaise(item.unitPricePaise, state.settings.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-[#1c1d1f] dark:text-white">
                      {formatPaise(itemTotalPaise(item), state.settings.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateBom(item.id, {
                            purchasedAt: item.purchasedAt ? undefined : new Date().toISOString(),
                          })
                        }
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                          item.purchasedAt
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'border-[#d6d3c9] text-[#55575c] hover:bg-[#f0eee8] dark:border-[#2d323c] dark:text-[#a0a3ab] dark:hover:bg-[#252931]'
                        }`}
                      >
                        {item.purchasedAt ? 'Purchased' : 'Planned'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteBom(item.id)}
                        aria-label={`Delete BOM item ${item.name}`}
                        className="rounded-lg p-1.5 text-[#787a82] hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleBomSubmit}
            className="rounded-xl border border-[#dfddd5] bg-white p-5 dark:border-[#2a2e38] dark:bg-[#1a1d23]"
          >
            <h3 className="text-sm font-semibold text-[#1c1d1f] dark:text-white">
              Add shopping list item
            </h3>
            <div className="mt-3.5 grid gap-2.5 sm:grid-cols-12">
              <input
                type="text"
                required
                value={bomName}
                onChange={(e) => setBomName(e.target.value)}
                placeholder="Part name"
                aria-label="BOM part name"
                className="sm:col-span-5 rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              />
              <input
                type="number"
                min="1"
                value={bomQty}
                onChange={(e) => setBomQty(e.target.value)}
                placeholder="Qty"
                aria-label="BOM quantity"
                className="sm:col-span-2 rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={bomPrice}
                onChange={(e) => setBomPrice(e.target.value)}
                placeholder={`Unit price (${state.settings.currency})`}
                aria-label="BOM unit price"
                className="sm:col-span-3 rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              />
              <select
                value={bomPriority}
                onChange={(e) => setBomPriority(Number(e.target.value) as 1 | 2 | 3)}
                aria-label="BOM priority"
                className="sm:col-span-2 rounded-lg border border-[#d6d3c9] bg-white px-2.5 py-2 text-xs text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              >
                <option value={1}>P1 Critical</option>
                <option value={2}>P2 Important</option>
                <option value={3}>P3 Optional</option>
              </select>
            </div>
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#55575c] dark:text-[#a0a3ab]">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={bomPerishable}
                    onChange={(e) => setBomPerishable(e.target.checked)}
                    className="rounded border-[#d6d3c9] accent-[#a34923]"
                  />
                  <span>Perishable (e.g., LiPo pack)</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={bomVolatile}
                    onChange={(e) => setBomVolatile(e.target.checked)}
                    className="rounded border-[#d6d3c9] accent-[#a34923]"
                  />
                  <span>Volatile market price</span>
                </label>
              </div>
              <button type="submit" className="rupy-btn-primary rounded-lg px-4 py-2 text-xs font-semibold">
                Add item
              </button>
            </div>
          </form>
        </div>
      )}

      {tab === 'expenses' && (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="overflow-x-auto rounded-xl border border-[#dfddd5] bg-white lg:col-span-8 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#eceae2] bg-[#faf9f6] text-[11px] font-medium text-[#6c6e75] dark:border-[#252931] dark:bg-[#15181e] dark:text-[#8d919a]">
                <tr>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eceae2] dark:divide-[#252931]">
                {projectExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-4 py-10 text-center text-xs text-[#6c6e75] dark:text-[#8d919a]">
                      No expenses logged yet.
                    </td>
                  </tr>
                ) : (
                  projectExpenses.map((ex) => (
                    <tr key={ex.id}>
                      <td className="px-4 py-3 font-medium text-[#1c1d1f] dark:text-white">
                        {ex.description}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-[#6c6e75] tabular-nums dark:text-[#8d919a]">
                        {ex.date}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-[#1c1d1f] dark:text-white">
                        {formatPaise(ex.amountPaise, state.settings.currency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleExpenseSubmit}
            className="space-y-3.5 rounded-xl border border-[#dfddd5] bg-white p-5 lg:col-span-4 dark:border-[#2a2e38] dark:bg-[#1a1d23]"
          >
            <h3 className="text-base font-semibold text-[#1c1d1f] dark:text-white">
              Record expense
            </h3>
            <div>
              <label htmlFor="exp-desc" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
                Description
              </label>
              <input
                id="exp-desc"
                type="text"
                required
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder="e.g. M3 screw assortment + shipping"
                className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="exp-amt" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
                Amount ({state.settings.currency})
              </label>
              <input
                id="exp-amt"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              />
            </div>
            <button type="submit" className="rupy-btn-primary w-full rounded-lg py-2 text-xs font-semibold">
              Log expense
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
