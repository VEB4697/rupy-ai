import type {
  AllocationItem,
  BomItem,
  ComponentItem,
  ExpenseEntry,
  MilestoneItem,
  ProgressLog,
  ProjectItem,
} from '../types/domain';
import { itemTotalPaise } from './budget';

export interface ResumeBriefFacts {
  projectId: string;
  projectTitle: string;
  status: ProjectItem['status'];
  lastSessionDate: string;
  lastDone: string;
  nextStep: string;
  blockers: string;
  completedMilestones: number;
  totalMilestones: number;
  allocatedPartsCount: number;
  totalBomPaise: number;
  spentPaise: number;
  remainingBudgetPaise: number;
  recentLogs: ProgressLog[];
}

export function buildResumeBriefFacts(params: {
  project: ProjectItem;
  progressLogs: ProgressLog[];
  milestones: MilestoneItem[];
  allocations: AllocationItem[];
  bomItems: BomItem[];
  expenses: ExpenseEntry[];
  components: ComponentItem[];
}): ResumeBriefFacts {
  const logs = params.progressLogs
    .filter((l) => l.projectId === params.project.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const projectMilestones = params.milestones.filter(
    (m) => m.projectId === params.project.id
  );
  const completedMilestones = projectMilestones.filter(
    (m) => m.status === 'done'
  ).length;

  const projectAllocs = params.allocations.filter(
    (a) => a.projectId === params.project.id
  );
  const allocatedPartsCount = projectAllocs.reduce((sum, a) => sum + a.qty, 0);

  const projectBom = params.bomItems.filter(
    (b) => b.projectId === params.project.id
  );
  const totalBomPaise = projectBom.reduce((sum, b) => sum + itemTotalPaise(b), 0);

  const projectExpenses = params.expenses.filter(
    (e) => e.projectId === params.project.id
  );
  const spentPaise = projectExpenses.reduce((sum, e) => sum + e.amountPaise, 0);

  const latest = logs[0];
  return {
    projectId: params.project.id,
    projectTitle: params.project.title,
    status: params.project.status,
    lastSessionDate: latest?.createdAt ?? params.project.lastWorkedAt,
    lastDone: latest?.done ?? 'No session note logged yet.',
    nextStep: latest?.nextStep ?? 'Add your first progress log or allocate free parts.',
    blockers: latest?.blockers?.trim() || 'None recorded',
    completedMilestones,
    totalMilestones: projectMilestones.length,
    allocatedPartsCount,
    totalBomPaise,
    spentPaise,
    remainingBudgetPaise: Math.max(0, totalBomPaise - spentPaise),
    recentLogs: logs.slice(0, 3),
  };
}
