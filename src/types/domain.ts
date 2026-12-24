export type NavSection =
  | 'dashboard'
  | 'inventory'
  | 'projects'
  | 'scheduler'
  | 'orders'
  | 'lessons'
  | 'coach'
  | 'roadmap'
  | 'assistant'
  | 'library'
  | 'plugins'
  | 'profile'
  | 'settings';

export type ProjectStatus =
  | 'idea'
  | 'planned'
  | 'active'
  | 'paused'
  | 'completed'
  | 'archived';

export type ComponentCategory =
  | 'Microcontroller'
  | 'Sensor'
  | 'Actuator'
  | 'Power & Battery'
  | 'Display'
  | 'Mechanical'
  | 'RF & Comms'
  | 'Fastener & Wiring'
  | 'Other';

export interface ComponentItem {
  id: string;
  name: string;
  category: ComponentCategory;
  specs: string;
  qtyOwned: number;
  qtyDamaged: number;
  unitCostPaise: number;
  location: string;
  datasheetUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  goal: string;
  status: ProjectStatus;
  repoUrl?: string;
  localPath?: string;
  coverImage?: string;
  sharedWith?: string[];
  lastWorkedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface AllocationItem {
  id: string;
  projectId: string;
  componentId: string;
  qty: number;
  createdAt: string;
}

export interface BomItem {
  id: string;
  projectId: string;
  name: string;
  qty: number;
  unitPricePaise: number;
  priority: 1 | 2 | 3; // 1 = critical, 2 = important, 3 = nice-to-have
  manualOrder: number;
  dependsOn: string[]; // IDs of other bom items
  purchasedAt?: string;
  perishable?: boolean;
  volatilePrice?: boolean;
  notes?: string;
}

export interface FundingEntry {
  id: string;
  projectId: string;
  month: string; // YYYY-MM
  expectedPaise: number;
  receivedPaise: number | null; // null = future / not yet recorded; 0 = missed month
  contributor: string;
}

export interface ExpenseEntry {
  id: string;
  projectId: string;
  bomItemId?: string;
  description: string;
  amountPaise: number;
  date: string; // YYYY-MM-DD
}

export interface MilestoneItem {
  id: string;
  projectId: string;
  title: string;
  order: number;
  status: 'todo' | 'in_progress' | 'done';
  targetMonth: string; // YYYY-MM
}

export interface ProgressLog {
  id: string;
  projectId: string;
  done: string;
  nextStep: string;
  blockers: string;
  commitSha?: string;
  createdAt: string;
}

export interface DocumentItem {
  id: string;
  title: string;
  source: string;
  type: 'datasheet' | 'readme' | 'note' | 'guide';
  content: string;
  updatedAt: string;
}

export interface DocumentChunk {
  id: string;
  documentId: string;
  documentTitle: string;
  source: string;
  section: string;
  text: string;
  index: number;
}

export interface ReminderItem {
  id: string;
  projectId: string;
  title: string;
  dueAt: string; // YYYY-MM-DD
  intervalDays: number;
  snoozedUntil?: string;
  enabled: boolean;
}

export interface AuditLogEntry {
  id: string;
  actor: 'user' | 'ai';
  action: string;
  target: string;
  summary: string;
  createdAt: string;
}

export interface SavedIdea {
  id: string;
  title: string;
  pitch: string;
  source: 'ai' | 'user';
  partsUsed: { componentId?: string; name: string; qty: number }[];
  partsMissing: { name: string; qty: number; estimatedPaise?: number }[];
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  estimatedHours: number;
  skills: string[];
  firstSteps: string[];
  safetyNotes: string[];
  createdAt: string;
}

export interface BudgetPlanVersion {
  id: string;
  projectId: string;
  label: string;
  totalCostPaise: number;
  completionMonth: string | null;
  monthsCount: number;
  createdAt: string;
}

export interface PluginItem {
  id: string;
  name: string;
  version: string;
  author?: string;
  license?: string;
  type?: 'skill' | 'mcp';
  command?: string;
  commitSha?: string;
  repository?: string;
  description: string;
  transport: 'stdio' | 'local';
  bundled: boolean;
  enabled: boolean;
  healthStatus?: 'ok' | 'idle' | 'warning';
  logs?: string[];
  permissions: {
    id: 'read_files' | 'write_files' | 'network';
    label: string;
    approved: boolean;
  }[];
}

export interface UserProfile {
  displayName: string;
  username: string;
  bio: string;
  organization: string;
  skills: string[];
  interests: string[];
  location: string;
  email: string;
  photoDataUrl?: string;
  githubConnected: boolean;
}

export interface SkillItem {
  id: string;
  folder: string;
  name: string;
  summary: string;
  content: string;
  enabled: boolean;
}

export interface WorkspaceSettings {
  theme: 'light' | 'dark';
  currency: 'INR' | 'USD' | 'EUR';
  defaultMonthlyAllowancePaise: number;
  buyCheaperFirst: boolean;
  reminderIntervalDays: number;
  ownerName: string;
}

export interface PartRevision {
  id: string;
  projectId: string;
  partName: string;
  revisionLabel: string; // e.g. 'Rev A', 'Rev B'
  files: { name: string; hash: string; sizeBytes: number }[];
  boreDiameterMm?: number;
  reason: string;
  author: string;
  date: string; // YYYY-MM-DD
  linkedIssueId?: string;
  printResult: 'unprinted' | 'pass' | 'fail' | 'needs_tuning';
  masterCadFile?: string;
}

export interface ProjectVersionTag {
  version: string;
  date: string;
  summary: string;
  author: string;
}

export interface CadExternalFile {
  id: string;
  projectId: string;
  name: string;
  format: 'STEP' | 'DXF' | 'FCStd' | 'F3D';
  revisionLabel: string;
  sizeBytes: number;
  note: string;
}

export interface ProjectWorkspaceMeta {
  projectId: string;
  version: string;
  existingPaths: string[];
  firmwareFiles: string[];
  parametricFile: string;
  parametricSource: string;
  versionTags: ProjectVersionTag[];
  externalCadFiles: CadExternalFile[];
}

export interface WorkspaceState {
  components: ComponentItem[];
  projects: ProjectItem[];
  allocations: AllocationItem[];
  bomItems: BomItem[];
  fundingEntries: FundingEntry[];
  expenses: ExpenseEntry[];
  milestones: MilestoneItem[];
  progressLogs: ProgressLog[];
  documents: DocumentItem[];
  reminders: ReminderItem[];
  auditLog: AuditLogEntry[];
  savedIdeas: SavedIdea[];
  budgetVersions: BudgetPlanVersion[];
  plugins: PluginItem[];
  skills: SkillItem[];
  profile: UserProfile;
  firstRunDismissed: boolean;
  settings: WorkspaceSettings;
  // Prompt 03 extensions (merged safely on upgrade)
  projectWorkspaces: ProjectWorkspaceMeta[];
  partRevisions: PartRevision[];
  printers: import('../core/scheduler').PrinterMachine[];
  scheduleTasks: import('../core/scheduler').ScheduleTask[];
  printJobs: import('../core/scheduler').PrintJob[];
  orders: import('../core/procurement').OrderRecord[];
  invoices: import('../core/procurement').InvoiceRecord[];
  issues: import('../core/lessons').HardwareIssue[];
  lessons: import('../core/lessons').LessonEntry[];
  skillRatings: import('../core/coach').SkillSelfRating[];
  coachPrivate: boolean;
}

export type InspectorTarget =
  | { kind: 'part'; id: string }
  | { kind: 'project'; id: string }
  | { kind: 'plugin'; id: string }
  | null;

export interface ProposedWriteToolAction {
  id: string;
  toolName: 'add_component' | 'create_project' | 'log_progress' | 'set_reminder';
  title: string;
  summary: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'approved' | 'rejected';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  readToolsUsed?: string[];
  proposedActions?: ProposedWriteToolAction[];
}
