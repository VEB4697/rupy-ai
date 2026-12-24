export type ScheduleResource = 'printer' | 'human' | 'delivery' | 'machine';
export type ScheduleTaskStatus = 'todo' | 'in_progress' | 'done' | 'blocked';
export type PrintJobStatus = 'queued' | 'printing' | 'paused' | 'failed' | 'completed';

export interface PrinterMachine {
  id: string;
  name: string;
  model: string;
  status: 'idle' | 'printing' | 'offline';
  endpoint?: string; // Read-only OctoPrint / Moonraker URL (no auto-heat/start)
}

export interface ScheduleTask {
  id: string;
  projectId: string;
  title: string;
  resource: ScheduleResource;
  durationHours: number;
  dependsOn: string[];
  status: ScheduleTaskStatus;
  priority: 1 | 2 | 3;
  assignee?: string;
  earliestStartDate?: string; // YYYY-MM-DD (e.g. parcel expected delivery)
  unattended?: boolean; // printers can run overnight outside working hours
  linkedPartId?: string;
  linkedRevisionLabel?: string;
  linkedPrintJobId?: string;
}

export interface PrintJob {
  id: string;
  projectId: string;
  partName: string;
  revisionLabel: string;
  printerId: string;
  material: string;
  estimatedHours: number;
  estimatedGrams: number;
  status: PrintJobStatus;
  gcodeFilename?: string;
  notes?: string;
  reprintOfJobId?: string;
  createdAt: string;
}

export interface ScheduleOptions {
  startHourOffset?: number; // hour 0 = start of Day 1
  workStartHour?: number; // default 9
  workEndHour?: number; // default 18
  referenceDateIso?: string; // default '2026-01-01T00:00:00Z' or today
}

export interface ScheduledSlot {
  taskId: string;
  lane: string; // printerId | 'human' | 'delivery' | 'machine'
  resource: ScheduleResource;
  title: string;
  startHour: number;
  endHour: number;
  isOvernightPrint: boolean;
  isCritical: boolean;
  status: ScheduleTaskStatus;
  assignee?: string;
}

export interface ScheduleResult {
  slots: ScheduledSlot[];
  totalHours: number;
  estimatedFinishDate: string;
  criticalTaskIds: string[];
  hasCycle: boolean;
  cycleTaskIds: string[];
}

export interface GcodeEstimate {
  estimatedHours: number | null;
  estimatedGrams: number | null;
  filamentType: string | null;
}

export interface PrinterTelemetrySummary {
  reachable: boolean;
  state: string;
  progressPercent: number | null;
  bedTempC: number | null;
  nozzleTempC: number | null;
  note: string;
}

export function detectDependencyCycle(tasks: ScheduleTask[]): string[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const state = new Map<string, 0 | 1 | 2>(); // 0=unvisited, 1=visiting, 2=done
  const stack: string[] = [];
  const cycleSet = new Set<string>();

  function visit(id: string): void {
    const s = state.get(id) ?? 0;
    if (s === 2) return;
    if (s === 1) {
      const idx = stack.indexOf(id);
      if (idx >= 0) {
        for (let i = idx; i < stack.length; i++) cycleSet.add(stack[i]);
      }
      return;
    }
    state.set(id, 1);
    stack.push(id);
    const task = byId.get(id);
    if (task) {
      for (const dep of task.dependsOn) {
        if (byId.has(dep)) visit(dep);
      }
    }
    stack.pop();
    state.set(id, 2);
  }

  for (const t of tasks) visit(t.id);
  return Array.from(cycleSet);
}

function advanceToWorkingHour(hour: number, workStart: number, workEnd: number): number {
  const day = Math.floor(hour / 24);
  const tod = hour - day * 24;
  if (tod < workStart) return day * 24 + workStart;
  if (tod >= workEnd) return (day + 1) * 24 + workStart;
  return hour;
}

function scheduleWorkingDuration(start: number, duration: number, workStart: number, workEnd: number): number {
  let cursor = advanceToWorkingHour(start, workStart, workEnd);
  let remaining = Math.max(0.25, duration);
  while (remaining > 1e-6) {
    cursor = advanceToWorkingHour(cursor, workStart, workEnd);
    const day = Math.floor(cursor / 24);
    const dayEnd = day * 24 + workEnd;
    const chunk = Math.min(remaining, dayEnd - cursor);
    cursor += chunk;
    remaining -= chunk;
  }
  return cursor;
}

export function computeSchedule(
  tasks: ScheduleTask[],
  printJobs: PrintJob[],
  printers: PrinterMachine[],
  options: ScheduleOptions = {},
): ScheduleResult {
  const cycleIds = detectDependencyCycle(tasks);
  if (cycleIds.length > 0) {
    return {
      slots: [],
      totalHours: 0,
      estimatedFinishDate: '',
      criticalTaskIds: [],
      hasCycle: true,
      cycleTaskIds: cycleIds,
    };
  }

  const workStart = options.workStartHour ?? 9;
  const workEnd = options.workEndHour ?? 18;
  const baseHour = options.startHourOffset ?? workStart;
  const refIso = options.referenceDateIso ?? new Date().toISOString().slice(0, 10) + 'T00:00:00.000Z';
  const refMs = Date.parse(refIso);

  const jobById = new Map(printJobs.map((j) => [j.id, j]));
  const activePrinters = printers.filter((p) => p.status !== 'offline');
  const laneFreeHour = new Map<string, number>();

  for (const p of activePrinters) laneFreeHour.set(p.id, baseHour);
  laneFreeHour.set('human', baseHour);
  laneFreeHour.set('machine', baseHour);
  laneFreeHour.set('delivery', 0);

  const byId = new Map(tasks.map((t) => [t.id, t]));
  const endHourByTask = new Map<string, number>();
  const slotByTask = new Map<string, ScheduledSlot>();
  const pending = new Set(tasks.map((t) => t.id));

  while (pending.size > 0) {
    const ready = Array.from(pending)
      .map((id) => byId.get(id)!)
      .filter((t) => t.dependsOn.every((dep) => !byId.has(dep) || !pending.has(dep)))
      .sort((a, b) => a.priority - b.priority || b.durationHours - a.durationHours);

    if (ready.length === 0) break;

    for (const task of ready) {
      let depReady = baseHour;
      for (const dep of task.dependsOn) {
        const depEnd = endHourByTask.get(dep);
        if (depEnd !== undefined) depReady = Math.max(depReady, depEnd);
      }

      if (task.earliestStartDate) {
        const dateMs = Date.parse(task.earliestStartDate + 'T00:00:00.000Z');
        if (!Number.isNaN(dateMs) && !Number.isNaN(refMs)) {
          const offsetHours = Math.max(0, (dateMs - refMs) / 3600_000);
          depReady = Math.max(depReady, offsetHours);
        }
      }

      // Completed tasks occupy zero future time
      if (task.status === 'done') {
        endHourByTask.set(task.id, baseHour);
        slotByTask.set(task.id, {
          taskId: task.id,
          lane: task.resource === 'printer' && activePrinters[0] ? activePrinters[0].id : task.resource,
          resource: task.resource,
          title: task.title,
          startHour: baseHour,
          endHour: baseHour,
          isOvernightPrint: false,
          isCritical: false,
          status: task.status,
          assignee: task.assignee,
        });
        pending.delete(task.id);
        continue;
      }

      let lane: string = task.resource;
      let startHour = depReady;
      let endHour = depReady;

      if (task.resource === 'printer') {
        const linkedJob = task.linkedPrintJobId ? jobById.get(task.linkedPrintJobId) : undefined;
        let chosenPrinterId = linkedJob?.printerId;
        if (!chosenPrinterId || !activePrinters.some((p) => p.id === chosenPrinterId)) {
          // Pick the earliest-available active printer
          chosenPrinterId =
            activePrinters.sort(
              (a, b) => (laneFreeHour.get(a.id) ?? baseHour) - (laneFreeHour.get(b.id) ?? baseHour),
            )[0]?.id ?? 'printer-default';
        }
        lane = chosenPrinterId;
        startHour = Math.max(depReady, laneFreeHour.get(lane) ?? baseHour);
        // Unattended printers run continuously including nights while human sleeps
        if (task.unattended !== false) {
          endHour = startHour + Math.max(0.25, task.durationHours);
        } else {
          startHour = advanceToWorkingHour(startHour, workStart, workEnd);
          endHour = scheduleWorkingDuration(startHour, task.durationHours, workStart, workEnd);
        }
        laneFreeHour.set(lane, endHour);
      } else if (task.resource === 'delivery') {
        lane = 'delivery';
        startHour = Math.max(0, depReady);
        endHour = startHour + Math.max(0, task.durationHours);
      } else {
        lane = task.resource;
        const laneAvail = task.assignee ? baseHour : (laneFreeHour.get(lane) ?? baseHour);
        startHour = advanceToWorkingHour(Math.max(depReady, laneAvail), workStart, workEnd);
        endHour = scheduleWorkingDuration(startHour, task.durationHours, workStart, workEnd);
        if (!task.assignee) {
          laneFreeHour.set(lane, endHour);
        }
      }

      const todStart = startHour % 24;
      const todEnd = endHour % 24;
      const spansNight =
        task.resource === 'printer' &&
        (endHour - startHour >= 12 || todStart >= workEnd || todStart < workStart || todEnd > workEnd || todEnd < workStart);

      endHourByTask.set(task.id, endHour);
      slotByTask.set(task.id, {
        taskId: task.id,
        lane,
        resource: task.resource,
        title: task.title,
        startHour: Number(startHour.toFixed(2)),
        endHour: Number(endHour.toFixed(2)),
        isOvernightPrint: spansNight,
        isCritical: false,
        status: task.status,
        assignee: task.assignee,
      });
      pending.delete(task.id);
    }
  }

  const slots = Array.from(slotByTask.values()).sort((a, b) => a.startHour - b.startHour);
  const totalHours = slots.reduce((max, s) => Math.max(max, s.endHour), baseHour);

  // Backtrack critical path from the finishing task(s)
  const criticalSet = new Set<string>();
  const finishers = slots.filter((s) => Math.abs(s.endHour - totalHours) < 0.05 && s.status !== 'done');
  const queue = finishers.map((f) => f.taskId);
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (criticalSet.has(id)) continue;
    criticalSet.add(id);
    const task = byId.get(id);
    if (!task) continue;
    for (const dep of task.dependsOn) {
      const depSlot = slotByTask.get(dep);
      const curSlot = slotByTask.get(id);
      if (depSlot && curSlot && depSlot.status !== 'done' && curSlot.startHour - depSlot.endHour < 16) {
        queue.push(dep);
      }
    }
  }

  for (const s of slots) {
    s.isCritical = criticalSet.has(s.taskId);
  }

  const finishMs = (Number.isNaN(refMs) ? Date.now() : refMs) + totalHours * 3600_000;
  const estimatedFinishDate = new Date(finishMs).toISOString().slice(0, 10);

  return {
    slots,
    totalHours: Number((totalHours - baseHour).toFixed(2)),
    estimatedFinishDate,
    criticalTaskIds: Array.from(criticalSet),
    hasCycle: false,
    cycleTaskIds: [],
  };
}

export function getUnblockedTasksNow(tasks: ScheduleTask[]): ScheduleTask[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  return tasks
    .filter((t) => t.status === 'todo' || t.status === 'in_progress')
    .filter((t) => t.dependsOn.every((depId) => {
      const dep = byId.get(depId);
      return !dep || dep.status === 'done';
    }))
    .sort((a, b) => a.priority - b.priority);
}

export function createReprintJobAndTask(input: {
  failedJob: PrintJob;
  tasks: ScheduleTask[];
  newJobId: string;
  newTaskId: string;
  nowIso?: string;
}): { reprintJob: PrintJob; reprintTask: ScheduleTask; updatedTasks: ScheduleTask[] } {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const reprintJob: PrintJob = {
    ...input.failedJob,
    id: input.newJobId,
    status: 'queued',
    reprintOfJobId: input.failedJob.id,
    notes: `Reprint queued after failed job ${input.failedJob.id}`,
    createdAt: nowIso,
  };

  const originalTask = input.tasks.find((t) => t.linkedPrintJobId === input.failedJob.id);
  const reprintTask: ScheduleTask = {
    id: input.newTaskId,
    projectId: input.failedJob.projectId,
    title: `Reprint ${input.failedJob.partName} (${input.failedJob.revisionLabel})`,
    resource: 'printer',
    durationHours: input.failedJob.estimatedHours,
    dependsOn: originalTask ? [...originalTask.dependsOn] : [],
    status: 'todo',
    priority: 1,
    unattended: true,
    linkedRevisionLabel: input.failedJob.revisionLabel,
    linkedPrintJobId: reprintJob.id,
  };

  const updatedTasks = input.tasks.map((t) => {
    if (originalTask && t.id === originalTask.id) {
      return { ...t, status: 'blocked' as const };
    }
    if (originalTask && t.dependsOn.includes(originalTask.id)) {
      return {
        ...t,
        dependsOn: Array.from(new Set([...t.dependsOn.filter((d) => d !== originalTask.id), reprintTask.id])),
      };
    }
    return t;
  });

  return {
    reprintJob,
    reprintTask,
    updatedTasks: [...updatedTasks, reprintTask],
  };
}

export function parseGcodeEstimate(gcodeText: string): GcodeEstimate {
  let estimatedHours: number | null = null;
  let estimatedGrams: number | null = null;
  let filamentType: string | null = null;

  // PrusaSlicer / OrcaSlicer: ; estimated printing time (normal mode) = 2h 30m 10s
  const prusaTime = gcodeText.match(/;\s*estimated printing time.*=\s*(?:(\d+)d\s*)?(?:(\d+)h\s*)?(?:(\d+)m\s*)?(?:(\d+)s)?/i);
  if (prusaTime) {
    const d = Number(prusaTime[1] ?? 0);
    const h = Number(prusaTime[2] ?? 0);
    const m = Number(prusaTime[3] ?? 0);
    const s = Number(prusaTime[4] ?? 0);
    estimatedHours = Number((d * 24 + h + m / 60 + s / 3600).toFixed(2));
  } else {
    // Cura: ;TIME:7200
    const curaTime = gcodeText.match(/;\s*TIME:(\d+)/i);
    if (curaTime) {
      estimatedHours = Number((Number(curaTime[1]) / 3600).toFixed(2));
    }
  }

  const gramsMatch = gcodeText.match(/;\s*(?:total )?filament used \[g\]\s*=\s*([\d.]+)/i);
  if (gramsMatch) {
    estimatedGrams = Number(parseFloat(gramsMatch[1]).toFixed(1));
  }

  const typeMatch = gcodeText.match(/;\s*filament_type\s*=\s*([A-Za-z0-9+_-]+)/i);
  if (typeMatch) {
    filamentType = typeMatch[1].toUpperCase();
  }

  return { estimatedHours, estimatedGrams, filamentType };
}

export function parseReadOnlyPrinterStatus(raw: unknown): PrinterTelemetrySummary {
  if (!raw || typeof raw !== 'object') {
    return {
      reachable: false,
      state: 'Unconfigured',
      progressPercent: null,
      bedTempC: null,
      nozzleTempC: null,
      note: 'Read-only LAN monitor only. Rupy.AI never starts prints or heats printers automatically.',
    };
  }
  const obj = raw as Record<string, unknown>;
  // Handle minimal OctoPrint or Moonraker-shaped JSON payloads safely
  const state = typeof obj.state === 'string'
    ? obj.state
    : typeof (obj.state as Record<string, unknown> | undefined)?.text === 'string'
      ? String((obj.state as Record<string, unknown>).text)
      : 'Unknown';
  const progressRaw =
    typeof obj.progress === 'number'
      ? obj.progress
      : typeof (obj.progress as Record<string, unknown> | undefined)?.completion === 'number'
        ? Number((obj.progress as Record<string, unknown>).completion)
        : null;

  return {
    reachable: true,
    state,
    progressPercent: progressRaw === null ? null : Math.round(Math.min(100, Math.max(0, progressRaw))),
    bedTempC: typeof obj.bedTempC === 'number' ? obj.bedTempC : null,
    nozzleTempC: typeof obj.nozzleTempC === 'number' ? obj.nozzleTempC : null,
    note: 'Read-only snapshot — control commands disabled by safety policy.',
  };
}
