import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSchedule,
  createReprintJobAndTask,
  detectDependencyCycle,
  getUnblockedTasksNow,
  parseGcodeEstimate,
  type PrinterMachine,
  type PrintJob,
  type ScheduleTask,
} from './scheduler';

const TWO_PRINTERS: PrinterMachine[] = [
  { id: 'prn-1', name: 'Prusa MK4', model: 'MK4', status: 'idle' },
  { id: 'prn-2', name: 'Ender-3 S3', model: 'Ender 3', status: 'idle' },
];

describe('scheduler engine', () => {
  it('detects dependency cycles cleanly', () => {
    const tasks: ScheduleTask[] = [
      { id: 'a', projectId: 'p1', title: 'A', resource: 'human', durationHours: 2, dependsOn: ['b'], status: 'todo', priority: 1 },
      { id: 'b', projectId: 'p1', title: 'B', resource: 'human', durationHours: 2, dependsOn: ['a'], status: 'todo', priority: 1 },
    ];
    const cycle = detectDependencyCycle(tasks);
    assert.ok(cycle.includes('a') && cycle.includes('b'));
    const result = computeSchedule(tasks, [], TWO_PRINTERS);
    assert.equal(result.hasCycle, true);
    assert.equal(result.slots.length, 0);
  });

  it('schedules two printers in parallel (one job per printer at a time)', () => {
    const jobs: PrintJob[] = [
      { id: 'j1', projectId: 'p1', partName: 'Bracket A', revisionLabel: 'Rev A', printerId: 'prn-1', material: 'PETG', estimatedHours: 4, estimatedGrams: 40, status: 'queued', createdAt: '' },
      { id: 'j2', projectId: 'p1', partName: 'Bracket B', revisionLabel: 'Rev A', printerId: 'prn-2', material: 'PETG', estimatedHours: 4, estimatedGrams: 40, status: 'queued', createdAt: '' },
    ];
    const tasks: ScheduleTask[] = [
      { id: 't1', projectId: 'p1', title: 'Print A', resource: 'printer', durationHours: 4, dependsOn: [], status: 'todo', priority: 1, linkedPrintJobId: 'j1' },
      { id: 't2', projectId: 'p1', title: 'Print B', resource: 'printer', durationHours: 4, dependsOn: [], status: 'todo', priority: 1, linkedPrintJobId: 'j2' },
    ];
    const res = computeSchedule(tasks, jobs, TWO_PRINTERS, { startHourOffset: 9, referenceDateIso: '2026-01-01T00:00:00.000Z' });
    const s1 = res.slots.find((s) => s.taskId === 't1')!;
    const s2 = res.slots.find((s) => s.taskId === 't2')!;
    assert.equal(s1.lane, 'prn-1');
    assert.equal(s2.lane, 'prn-2');
    assert.equal(s1.startHour, s2.startHour);
    assert.equal(res.totalHours, 4);
  });

  it('allows unattended overnight printing while human tasks respect working hours', () => {
    const tasks: ScheduleTask[] = [
      { id: 'p', projectId: 'p1', title: 'Long chassis print', resource: 'printer', durationHours: 14, dependsOn: [], status: 'todo', priority: 1, unattended: true },
      { id: 'h', projectId: 'p1', title: 'Write PID firmware', resource: 'human', durationHours: 4, dependsOn: [], status: 'todo', priority: 1 },
    ];
    const res = computeSchedule(tasks, [], TWO_PRINTERS, { startHourOffset: 9, workStartHour: 9, workEndHour: 18, referenceDateIso: '2026-01-01T00:00:00.000Z' });
    const pSlot = res.slots.find((s) => s.taskId === 'p')!;
    const hSlot = res.slots.find((s) => s.taskId === 'h')!;
    assert.equal(pSlot.startHour, 9);
    assert.equal(pSlot.endHour, 23); // ran past 18:00 overnight
    assert.equal(pSlot.isOvernightPrint, true);
    assert.equal(hSlot.startHour, 9);
    assert.equal(hSlot.endHour, 13); // ran in parallel during work hours
  });

  it('delays downstream assembly when delivery arrives late', () => {
    const tasks: ScheduleTask[] = [
      { id: 'del', projectId: 'p1', title: 'Gearmotor delivery', resource: 'delivery', durationHours: 0, dependsOn: [], status: 'todo', priority: 1, earliestStartDate: '2026-01-05' },
      { id: 'asm', projectId: 'p1', title: 'Assemble drivetrain', resource: 'human', durationHours: 3, dependsOn: ['del'], status: 'todo', priority: 1 },
    ];
    const res = computeSchedule(tasks, [], TWO_PRINTERS, { referenceDateIso: '2026-01-01T00:00:00.000Z', startHourOffset: 9 });
    const asm = res.slots.find((s) => s.taskId === 'asm')!;
    assert.ok(asm.startHour >= 96); // 4 days later = 96h
    assert.equal(res.estimatedFinishDate, '2026-01-05');
  });

  it('queues a reprint job and pushes dependent finish time after failed print', () => {
    const failedJob: PrintJob = { id: 'j-orig', projectId: 'p1', partName: 'Bracket', revisionLabel: 'Rev B', printerId: 'prn-1', material: 'PETG', estimatedHours: 3, estimatedGrams: 35, status: 'failed', createdAt: '' };
    const tasks: ScheduleTask[] = [
      { id: 't-print', projectId: 'p1', title: 'Print Bracket', resource: 'printer', durationHours: 3, dependsOn: [], status: 'in_progress', priority: 1, linkedPrintJobId: 'j-orig' },
      { id: 't-mount', projectId: 'p1', title: 'Mount motor', resource: 'human', durationHours: 2, dependsOn: ['t-print'], status: 'todo', priority: 1 },
    ];
    const { reprintJob, updatedTasks } = createReprintJobAndTask({
      failedJob,
      tasks,
      newJobId: 'j-reprint',
      newTaskId: 't-reprint',
    });
    assert.equal(reprintJob.reprintOfJobId, 'j-orig');
    const mount = updatedTasks.find((t) => t.id === 't-mount')!;
    assert.deepEqual(mount.dependsOn, ['t-reprint']);
    const unblocked = getUnblockedTasksNow(updatedTasks);
    assert.deepEqual(unblocked.map((t) => t.id), ['t-reprint']);
  });

  it('parses PrusaSlicer/Cura G-code estimates cleanly', () => {
    const prusa = `; estimated printing time (normal mode) = 2h 30m 0s\n; total filament used [g] = 42.6\n; filament_type = PETG`;
    const est = parseGcodeEstimate(prusa);
    assert.equal(est.estimatedHours, 2.5);
    assert.equal(est.estimatedGrams, 42.6);
    assert.equal(est.filamentType, 'PETG');
  });
});
