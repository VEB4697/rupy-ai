import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Moon,
  Plus,
  Printer,
  RotateCw,
  ShieldAlert,
} from 'lucide-react';
import type { WorkspaceState } from '../types/domain';
import {
  computeSchedule,
  getUnblockedTasksNow,
  parseGcodeEstimate,
  parseReadOnlyPrinterStatus,
  type ScheduleResource,
} from '../core/scheduler';
import { matchLessonsForContext } from '../core/lessons';
import { Modal } from '../components/Modal';

interface SchedulerViewProps {
  state: WorkspaceState;
  onAddTask: (task: Omit<WorkspaceState['scheduleTasks'][number], 'id'>) => void;
  onToggleTaskDone: (taskId: string) => void;
  onFailPrintJob: (jobId: string) => void;
}

export function SchedulerView({
  state,
  onAddTask,
  onToggleTaskDone,
  onFailPrintJob,
}: SchedulerViewProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [monitorOpen, setMonitorOpen] = useState(false);
  const [gcodeText, setGcodeText] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newResource, setNewResource] = useState<ScheduleResource>('human');
  const [newDuration, setNewDuration] = useState('2');
  const [newAssignee, setNewAssignee] = useState(state.profile.displayName);

  const schedule = useMemo(
    () =>
      computeSchedule(state.scheduleTasks, state.printJobs, state.printers, {
        startHourOffset: 9,
        workStartHour: 9,
        workEndHour: 18,
      }),
    [state.scheduleTasks, state.printJobs, state.printers],
  );

  const unblockedNow = useMemo(() => getUnblockedTasksNow(state.scheduleTasks), [state.scheduleTasks]);

  const gcodeEst = useMemo(() => (gcodeText.trim() ? parseGcodeEstimate(gcodeText) : null), [gcodeText]);

  const prePrintWarnings = useMemo(
    () => matchLessonsForContext(state.lessons, ['PETG', 'Prusa MK4', 'bracket']),
    [state.lessons],
  );

  const lanes = useMemo(() => {
    const printerLanes = state.printers.map((p) => ({
      id: p.id,
      label: p.name,
      sub: 'Printer · unattended OK',
    }));
    return [
      ...printerLanes,
      { id: 'human', label: 'Workbench (Human)', sub: '09:00–18:00 hours' },
      { id: 'machine', label: 'Shop Machine', sub: 'Drill / CNC / Solder' },
      { id: 'delivery', label: 'Deliveries', sub: 'Parcel gating dates' },
    ];
  }, [state.printers]);

  const maxSpan = Math.max(24, Math.ceil(schedule.totalHours + 9));
  const telemetry = parseReadOnlyPrinterStatus(null);

  const handleCreateTask = () => {
    if (!newTitle.trim()) return;
    onAddTask({
      projectId: state.projects[0]?.id ?? 'prj-rover',
      title: newTitle.trim(),
      resource: newResource,
      durationHours: Math.max(0.5, Number(newDuration) || 2),
      dependsOn: [],
      status: 'todo',
      priority: 2,
      assignee: newResource === 'printer' ? undefined : newAssignee.trim() || undefined,
      unattended: newResource === 'printer',
    });
    setNewTitle('');
    setAddOpen(false);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Print &amp; Work Scheduler</h1>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            Keep firmware and bench tasks moving while printers run unattended. Dates computed deterministically.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMonitorOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-black/15 px-3 py-2 text-xs font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
          >
            <Printer className="h-3.5 w-3.5" />
            OctoPrint / Moonraker
          </button>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#a34923] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#8c3d1d]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add task
          </button>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-black/10 bg-[var(--wb-surface)] p-3.5 dark:border-white/10">
          <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">Projected Finish</div>
          <div className="mt-1 font-mono text-lg font-semibold">{schedule.estimatedFinishDate || 'Cycle'}</div>
        </div>
        <div className="rounded-xl border border-black/10 bg-[var(--wb-surface)] p-3.5 dark:border-white/10">
          <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">Critical Span</div>
          <div className="mt-1 font-mono text-lg font-semibold">{schedule.totalHours} h</div>
        </div>
        <div className="rounded-xl border border-black/10 bg-[var(--wb-surface)] p-3.5 dark:border-white/10">
          <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">Unblocked Now</div>
          <div className="mt-1 font-mono text-lg font-semibold text-[#a34923] dark:text-[#e08a5a]">{unblockedNow.length}</div>
        </div>
        <div className="rounded-xl border border-black/10 bg-[var(--wb-surface)] p-3.5 dark:border-white/10">
          <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">Active Printers</div>
          <div className="mt-1 font-mono text-lg font-semibold">{state.printers.length}</div>
        </div>
      </div>

      {schedule.hasCycle && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200">
          <AlertTriangle className="mr-2 inline h-4 w-4" />
          Dependency cycle detected across tasks: {schedule.cycleTaskIds.join(', ')}. Remove a circular dependency to recalculate dates.
        </div>
      )}

      {/* Pre-Print Lesson Warning */}
      {prePrintWarnings.length > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-[#a34923]/30 bg-[#a34923]/5 p-4 text-sm">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#a34923] dark:text-[#e08a5a]" />
          <div>
            <div className="font-medium text-neutral-900 dark:text-neutral-100">
              Lesson reminder before printing: {prePrintWarnings[0].title}
            </div>
            <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
              {prePrintWarnings[0].rule}
            </p>
          </div>
        </div>
      )}

      {/* What can I do now? + Resource Lane Timeline */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-3 rounded-xl border border-black/10 bg-[var(--wb-surface)] p-4 dark:border-white/10">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Clock className="h-4 w-4 text-[#a34923]" />
            What can I do now?
          </h2>
          {unblockedNow.length === 0 ? (
            <p className="text-xs text-neutral-500">All unblocked tasks are done.</p>
          ) : (
            <div className="space-y-2">
              {unblockedNow.map((t) => (
                <div
                  key={t.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-black/10 p-2.5 text-xs dark:border-white/10"
                >
                  <div>
                    <div className="font-medium">{t.title}</div>
                    <div className="mt-0.5 font-mono text-[11px] text-neutral-500">
                      {t.resource} · {t.durationHours}h{t.assignee ? ` · ${t.assignee}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleTaskDone(t.id)}
                    className="rounded-md border border-black/10 px-2 py-1 text-[11px] font-medium hover:bg-black/5 dark:border-white/15"
                    title="Mark done"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Multi-lane Schedule */}
        <div className="overflow-x-auto rounded-xl border border-black/10 bg-[var(--wb-surface)] p-4 lg:col-span-2 dark:border-white/10">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <CalendarClock className="h-4 w-4 text-[#a34923]" />
              Resource-Lane Timeline
            </h2>
            <span className="font-mono text-[11px] text-neutral-500">Scale: 0–{maxSpan}h</span>
          </div>

          <div className="min-w-[460px] space-y-4">
            {lanes.map((lane) => {
              const laneSlots = schedule.slots.filter((s) => s.lane === lane.id && s.status !== 'done');
              return (
                <div key={lane.id} className="grid grid-cols-[140px_1fr] items-start gap-3">
                  <div className="pt-1.5">
                    <div className="text-xs font-medium">{lane.label}</div>
                    <div className="text-[11px] text-neutral-500">{lane.sub}</div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="relative h-8 rounded-lg border border-black/10 bg-black/[0.03] dark:border-white/10 dark:bg-white/[0.03]">
                      {laneSlots.map((slot) => {
                        const leftPct = Math.min(82, Math.max(0, (slot.startHour / maxSpan) * 100));
                        const rawWidthPct = (Math.max(slot.endHour - slot.startHour, 2.5) / maxSpan) * 100;
                        const widthPct = Math.min(100 - leftPct, Math.max(18, rawWidthPct));
                        const shortLabel = slot.title.split(' ').slice(0, 2).join(' ');
                        return (
                          <div
                            key={slot.taskId}
                            title={`${slot.title} (${slot.startHour}h → ${slot.endHour}h)`}
                            style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                            className={`absolute top-1 bottom-1 flex items-center gap-1 overflow-hidden rounded-md px-2 text-[11px] font-medium ${
                              slot.resource === 'printer'
                                ? 'bg-[#a34923] text-white'
                                : slot.resource === 'delivery'
                                  ? 'bg-amber-700/90 text-white'
                                  : 'bg-neutral-800 text-white dark:bg-neutral-200 dark:text-neutral-900'
                            }`}
                          >
                            {slot.isOvernightPrint && <Moon className="h-3 w-3 shrink-0" />}
                            <span className="truncate">{shortLabel}</span>
                          </div>
                        );
                      })}
                    </div>
                    {laneSlots.length > 0 && (
                      <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-neutral-500">
                        {laneSlots.map((slot) => (
                          <span key={slot.taskId} className="font-mono">
                            {slot.startHour}h–{slot.endHour}h: {slot.title}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Print Jobs Queue */}
      <div className="overflow-hidden rounded-xl border border-black/10 bg-[var(--wb-surface)] dark:border-white/10">
        <div className="border-b border-black/10 px-4 py-3 dark:border-white/10">
          <h2 className="text-sm font-semibold">Print Jobs Queue (one job per printer at a time)</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-xs">
            <thead className="border-b border-black/10 text-[11px] uppercase tracking-wider text-neutral-500 dark:border-white/10">
              <tr>
                <th className="px-4 py-2.5">Part / Rev</th>
                <th className="px-4 py-2.5">Printer</th>
                <th className="px-4 py-2.5">Material</th>
                <th className="px-4 py-2.5 font-mono">Estimate</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/5">
              {state.printJobs.map((job) => {
                const printer = state.printers.find((p) => p.id === job.printerId);
                return (
                  <tr key={job.id}>
                    <td className="px-4 py-3 font-medium">
                      {job.partName} <span className="font-mono text-neutral-500">({job.revisionLabel})</span>
                    </td>
                    <td className="px-4 py-3">{printer?.name ?? job.printerId}</td>
                    <td className="px-4 py-3 font-mono">{job.material}</td>
                    <td className="px-4 py-3 font-mono">{job.estimatedHours} h · {job.estimatedGrams} g</td>
                    <td className="px-4 py-3 capitalize">{job.status}</td>
                    <td className="px-4 py-3 text-right">
                      {job.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => onFailPrintJob(job.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-black/15 px-2.5 py-1 text-[11px] font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
                        >
                          <RotateCw className="h-3 w-3" />
                          Mark failed &amp; reprint
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Task Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add scheduled task">
        <div className="space-y-3 text-sm">
          <div>
            <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400">Task title</label>
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Tune wheel PID constants"
              className="mt-1 w-full rounded-lg border border-black/15 bg-transparent px-3 py-2 text-sm dark:border-white/15"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400">Resource</label>
              <select
                value={newResource}
                onChange={(e) => setNewResource(e.target.value as ScheduleResource)}
                className="mt-1 w-full rounded-lg border border-black/15 bg-[var(--wb-surface)] px-3 py-2 text-sm dark:border-white/15"
              >
                <option value="human">Human (work hours)</option>
                <option value="printer">Printer (unattended OK)</option>
                <option value="machine">Shop Machine</option>
                <option value="delivery">Delivery Gate</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400">Duration (hours)</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={newDuration}
                onChange={(e) => setNewDuration(e.target.value)}
                className="mt-1 w-full rounded-lg border border-black/15 bg-transparent px-3 py-2 font-mono text-sm dark:border-white/15"
              />
            </div>
          </div>
          {newResource !== 'printer' && (
            <div>
              <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400">Assignee</label>
              <input
                value={newAssignee}
                onChange={(e) => setNewAssignee(e.target.value)}
                className="mt-1 w-full rounded-lg border border-black/15 bg-transparent px-3 py-2 text-sm dark:border-white/15"
              />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="rounded-lg border border-black/15 px-3 py-1.5 text-xs font-medium dark:border-white/15"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleCreateTask}
              className="rounded-lg bg-[#a34923] px-3 py-1.5 text-xs font-medium text-white"
            >
              Add to schedule
            </button>
          </div>
        </div>
      </Modal>

      {/* Read-only OctoPrint / Moonraker + G-code Estimate Modal */}
      <Modal open={monitorOpen} onClose={() => setMonitorOpen(false)} title="Printer Monitor & G-code Estimator">
        <div className="space-y-4 text-xs">
          <div className="rounded-lg border border-black/10 p-3 dark:border-white/10">
            <div className="font-semibold">Read-only safety policy</div>
            <p className="mt-1 text-neutral-600 dark:text-neutral-400">{telemetry.note}</p>
            <div className="mt-2 font-mono text-[11px] text-neutral-500">
              Configured LAN endpoints: {state.printers.map((p) => `${p.name} (${p.endpoint ?? 'none'})`).join(' · ')}
            </div>
          </div>
          <div>
            <label className="font-medium">Paste G-code header comments to estimate hours &amp; grams</label>
            <textarea
              rows={4}
              value={gcodeText}
              onChange={(e) => setGcodeText(e.target.value)}
              placeholder="; estimated printing time (normal mode) = 2h 30m 0s&#10;; total filament used [g] = 42.6&#10;; filament_type = PETG"
              className="mt-1 w-full rounded-lg border border-black/15 bg-transparent p-2.5 font-mono text-xs dark:border-white/15"
            />
            {gcodeEst && (
              <div className="mt-2 font-mono text-[11px] text-[#a34923] dark:text-[#e08a5a]">
                Parsed: {gcodeEst.estimatedHours ?? '—'} h · {gcodeEst.estimatedGrams ?? '—'} g · {gcodeEst.filamentType ?? 'Unknown material'}
              </div>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
