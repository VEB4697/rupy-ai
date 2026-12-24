/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState, type FormEvent } from 'react';
import { Menu, Moon, Plus, Search, Sun } from 'lucide-react';
import type {
  ComponentCategory,
  InspectorTarget,
  NavSection,
  ProjectStatus,
  ProposedWriteToolAction,
} from './types/domain';
import { useWorkspace } from './hooks/useWorkspace';
import { COMPONENT_CATEGORIES } from './core/inventory';
import { rupeesToPaise } from './core/money';
import { Sidebar, RupyLogoMark } from './components/Sidebar';
import { CommandPalette } from './components/CommandPalette';
import { InspectorDrawer } from './components/InspectorDrawer';
import { StatusStrip } from './components/StatusStrip';
import { Modal } from './components/Modal';
import { DashboardView } from './views/DashboardView';
import { InventoryView } from './views/InventoryView';
import { ProjectsView } from './views/ProjectsView';
import { ProjectDetailView } from './views/ProjectDetailView';
import { RoadmapView } from './views/RoadmapView';
import { AssistantView } from './views/AssistantView';
import { LibraryView } from './views/LibraryView';
import { PluginsView } from './views/PluginsView';
import { ProfileView } from './views/ProfileView';
import { SettingsView } from './views/SettingsView';
import { SchedulerView } from './views/SchedulerView';
import { OrdersView } from './views/OrdersView';
import { LessonsView } from './views/LessonsView';
import { CoachView } from './views/CoachView';

const SECTION_LABELS: Record<NavSection, string> = {
  dashboard: 'Bench',
  inventory: 'Parts',
  projects: 'Projects',
  scheduler: 'Scheduler',
  orders: 'Orders & Invoices',
  lessons: 'Errors & Lessons',
  coach: 'Skill Coach',
  roadmap: 'Roadmap',
  assistant: 'Assistant',
  library: 'Library',
  plugins: 'Plugins',
  profile: 'Profile',
  settings: 'Settings',
};

export default function App() {
  const ws = useWorkspace();
  const { state } = ws;

  const [section, setSection] = useState<NavSection>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [inspector, setInspector] = useState<InspectorTarget>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  // Quick Add Reminder Modal
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [remTitle, setRemTitle] = useState('');
  const [remProjectId, setRemProjectId] = useState(state.projects[0]?.id ?? '');
  const [remDue, setRemDue] = useState(
    new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10)
  );
  const [remInterval, setRemInterval] = useState('14');

  // Ctrl+K / Cmd+K global shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const dueRemindersCount = state.reminders.filter(
    (r) => r.enabled && r.dueAt <= new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10)
  ).length;

  const openProject = (projectId: string) => {
    setSelectedProjectId(projectId);
    setSection('projects');
    setInspector({ kind: 'project', id: projectId });
  };

  const navigate = (next: NavSection) => {
    setSection(next);
    setSelectedProjectId(null);
    setInspector(null);
  };

  const handleApproveAiAction = (action: ProposedWriteToolAction) => {
    const p = action.payload;
    if (action.toolName === 'add_component') {
      const rawCat = String(p.category ?? 'Other');
      const cat =
        COMPONENT_CATEGORIES.find(
          (c) => c.toLowerCase() === rawCat.toLowerCase()
        ) ?? ('Other' as ComponentCategory);
      ws.addComponent(
        {
          name: String(p.name ?? action.title).trim() || 'Unnamed component',
          category: cat,
          specs: String(p.specs ?? ''),
          qtyOwned: Math.max(1, Number(p.qtyOwned ?? p.qty ?? 1)),
          qtyDamaged: Math.max(0, Number(p.qtyDamaged ?? 0)),
          unitCostPaise: Math.max(
            0,
            rupeesToPaise(String(p.unitCostRupees ?? p.unitCost ?? 0))
          ),
          location: String(p.location ?? 'Unassigned'),
        },
        'ai'
      );
    } else if (action.toolName === 'create_project') {
      const rawStatus = String(p.status ?? 'planned');
      const validStatuses: ProjectStatus[] = [
        'idea',
        'planned',
        'active',
        'paused',
        'completed',
        'archived',
      ];
      ws.addProject(
        {
          title: String(p.title ?? action.title).trim() || 'Untitled Project',
          goal: String(p.goal ?? action.summary),
          status: validStatuses.includes(rawStatus as ProjectStatus)
            ? (rawStatus as ProjectStatus)
            : 'planned',
        },
        'ai'
      );
    } else if (action.toolName === 'log_progress') {
      const targetProjId =
        String(p.projectId ?? '') || state.projects[0]?.id || '';
      if (targetProjId) {
        ws.addProgressLog(
          {
            projectId: targetProjId,
            done: String(p.done ?? action.summary),
            nextStep: String(p.nextStep ?? 'Review next milestone'),
            blockers: String(p.blockers ?? ''),
          },
          'ai'
        );
      }
    } else if (action.toolName === 'set_reminder') {
      const targetProjId =
        String(p.projectId ?? '') || state.projects[0]?.id || '';
      ws.addReminder(
        {
          projectId: targetProjId,
          title: String(p.title ?? action.title),
          dueAt: String(
            p.dueAt ?? new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10)
          ),
          intervalDays: Math.max(1, Number(p.intervalDays ?? 14)),
          enabled: true,
        },
        'ai'
      );
    }
  };

  const handleReminderSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim()) return;
    ws.addReminder({
      projectId: remProjectId || state.projects[0]?.id || '',
      title: remTitle.trim(),
      dueAt: remDue,
      intervalDays: Math.max(1, Number.parseInt(remInterval, 10) || 14),
      enabled: true,
    });
    setRemTitle('');
    setReminderModalOpen(false);
  };

  const activeProject =
    section === 'projects' && selectedProjectId
      ? state.projects.find((p) => p.id === selectedProjectId) ?? null
      : null;

  return (
    <div className="flex min-h-screen bg-[#f3f2ee] text-[#1c1d1f] dark:bg-[#121417] dark:text-[#e6e5e1]">
      <Sidebar
        active={section}
        onSelect={navigate}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        dueRemindersCount={dueRemindersCount}
        profile={state.profile}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Workbench Top Bar: breadcrumb, Ctrl+K Search, Theme, + Add */}
        <header className="sticky top-0 z-30 flex h-12 items-center justify-between gap-3 border-b border-[#dfddd5] bg-[#faf9f6] px-4 sm:px-5 dark:border-[#252931] dark:bg-[#171a20]">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-1 text-[#55575c] hover:bg-[#eae7df] lg:hidden dark:text-[#a0a3ab] dark:hover:bg-[#252931]"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center lg:hidden">
              <RupyLogoMark />
            </div>
            <p className="truncate text-[13px] font-medium text-[#55575c] dark:text-[#a0a3ab]">
              <span>{SECTION_LABELS[section]}</span>
              {activeProject && (
                <>
                  <span className="mx-1.5 text-[#c8c5bc] dark:text-[#343944]" aria-hidden="true">
                    /
                  </span>
                  <span className="text-[#1c1d1f] dark:text-white">{activeProject.title}</span>
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open search and command palette"
              className="inline-flex h-8 items-center gap-2 rounded-lg border border-[#d6d3c9] bg-white px-2.5 text-xs text-[#6c6e75] hover:border-[#b9b5aa] hover:text-[#1c1d1f] dark:border-[#343944] dark:bg-[#131519] dark:text-[#9ca0a9] dark:hover:text-white"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden rounded border border-[#e2e0d8] bg-[#faf9f6] px-1 font-mono text-[10px] sm:inline dark:border-[#2a2e38] dark:bg-[#1a1d23]">
                Ctrl+K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() =>
                ws.updateSettings({
                  theme: state.settings.theme === 'dark' ? 'light' : 'dark',
                })
              }
              aria-label={
                state.settings.theme === 'dark'
                  ? 'Switch to light theme'
                  : 'Switch to dark theme'
              }
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#d6d3c9] bg-white text-[#44464b] hover:bg-[#f0eee8] dark:border-[#343944] dark:bg-[#131519] dark:text-[#c7cad1] dark:hover:bg-[#252931]"
            >
              {state.settings.theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="rupy-btn-primary inline-flex h-8 items-center gap-1 rounded-lg px-3 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </div>
        </header>

        {/* Center Work Area (cutting-mat grid) + Right Inspector Drawer */}
        <div className="flex min-w-0 flex-1">
          <main className="workbench-mat min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[1160px]">
              {section === 'dashboard' && (
                <DashboardView
                  state={state}
                  onNavigate={navigate}
                  onOpenProject={openProject}
                  onSnoozeReminder={ws.snoozeReminder}
                  onDismissReminder={ws.toggleReminder}
                  onAddReminder={() => {
                    setRemProjectId(state.projects[0]?.id ?? '');
                    setReminderModalOpen(true);
                  }}
                  onDismissFirstRun={ws.dismissFirstRun}
                />
              )}

              {section === 'inventory' && (
                <InventoryView
                  state={state}
                  onAdd={(item) => ws.addComponent(item, 'user')}
                  onUpdate={ws.updateComponent}
                  onDelete={(id) => {
                    ws.deleteComponent(id);
                    if (inspector?.kind === 'part' && inspector.id === id) setInspector(null);
                  }}
                  onImportCsv={ws.importComponents}
                  onInspectPart={(id) => setInspector({ kind: 'part', id })}
                />
              )}

              {section === 'projects' && !activeProject && (
                <ProjectsView
                  state={state}
                  onSelectProject={openProject}
                  onCreateProject={(input) => ws.addProject(input, 'user')}
                />
              )}

              {section === 'projects' && activeProject && (
                <ProjectDetailView
                  project={activeProject}
                  state={state}
                  onBack={() => setSelectedProjectId(null)}
                  onUpdateProject={ws.updateProject}
                  onAllocate={ws.allocatePart}
                  onReleaseAllocation={ws.releaseAllocation}
                  onAddMilestone={ws.addMilestone}
                  onCycleMilestone={ws.cycleMilestoneStatus}
                  onAddBom={ws.addBomItem}
                  onUpdateBom={ws.updateBomItem}
                  onDeleteBom={ws.deleteBomItem}
                  onAddExpense={ws.addExpense}
                  onLogProgress={(entry) => ws.addProgressLog(entry, 'user')}
                  onCreateMissingFolders={ws.createMissingWorkspaceFolders}
                  onBumpVersion={ws.bumpProjectVersion}
                  onAddFirmwareTemplate={ws.addFirmwareTemplate}
                />
              )}

              {section === 'scheduler' && (
                <SchedulerView
                  state={state}
                  onAddTask={ws.addScheduleTask}
                  onToggleTaskDone={ws.toggleScheduleTaskDone}
                  onFailPrintJob={ws.failPrintJobAndReschedule}
                />
              )}

              {section === 'orders' && (
                <OrdersView
                  state={state}
                  onConfirmInvoice={ws.confirmAndSaveInvoice}
                  onAddOrder={ws.addOrder}
                  onAdvanceOrder={ws.advanceOrderStatus}
                />
              )}

              {section === 'lessons' && (
                <LessonsView
                  state={state}
                  onAddIssue={ws.addIssue}
                  onAdvanceIssueStage={ws.advanceIssueStage}
                  onApplyParametricRevision={ws.applyParametricRevision}
                  onAddLesson={ws.addLesson}
                />
              )}

              {section === 'coach' && (
                <CoachView
                  state={state}
                  onUpdateRating={ws.updateSkillRating}
                  onTogglePrivate={ws.toggleCoachPrivate}
                />
              )}

              {section === 'roadmap' && (
                <RoadmapView
                  state={state}
                  onUpdateAllowance={(paise) =>
                    ws.updateSettings({ defaultMonthlyAllowancePaise: paise })
                  }
                  onToggleBuyCheaper={(val) =>
                    ws.updateSettings({ buyCheaperFirst: val })
                  }
                  onSetMonthFunding={ws.setMonthFundingStatus}
                  onAddContribution={ws.addFundingContribution}
                  onSaveVersion={ws.saveBudgetVersion}
                />
              )}

              {section === 'assistant' && (
                <AssistantView
                  state={state}
                  onSaveIdea={ws.saveIdea}
                  onConvertIdeaToProject={(idea) => {
                    const proj = ws.convertIdeaToProject(idea);
                    openProject(proj.id);
                  }}
                  onApproveAction={handleApproveAiAction}
                />
              )}

              {section === 'library' && (
                <LibraryView
                  state={state}
                  onAddDocument={ws.addDocument}
                  onDeleteDocument={ws.deleteDocument}
                />
              )}

              {section === 'plugins' && (
                <PluginsView
                  state={state}
                  onTogglePlugin={ws.togglePlugin}
                  onTogglePermission={ws.togglePluginPermission}
                  onToggleSkill={ws.toggleSkill}
                  onInstallPlugin={ws.installPlugin}
                  onRemovePlugin={(id) => {
                    ws.removePlugin(id);
                    if (inspector?.kind === 'plugin' && inspector.id === id) setInspector(null);
                  }}
                  onCheckHealth={ws.checkPluginHealth}
                  onInspectPlugin={(id) => setInspector({ kind: 'plugin', id })}
                />
              )}

              {section === 'profile' && (
                <ProfileView
                  state={state}
                  onUpdateProfile={ws.updateProfile}
                  onUpdateSettings={ws.updateSettings}
                  onResolveSharedProjects={ws.resolveSharedProjectsBeforeDelete}
                  onDeleteAllLocalData={ws.deleteAllData}
                />
              )}

              {section === 'settings' && (
                <SettingsView
                  state={state}
                  onUpdateSettings={ws.updateSettings}
                  onResetDemo={ws.resetDemoData}
                  onDeleteAll={ws.deleteAllData}
                />
              )}
            </div>
          </main>

          <InspectorDrawer
            target={inspector}
            state={state}
            onClose={() => setInspector(null)}
            onOpenProject={openProject}
            onDeletePart={(id) => {
              ws.deleteComponent(id);
              setInspector(null);
            }}
            onCheckPluginHealth={ws.checkPluginHealth}
          />
        </div>

        <StatusStrip
          undoLabel={ws.undoEntry?.label}
          onUndo={ws.undoLast}
          onDismissUndo={ws.dismissUndo}
          authModeLabel="Offline guest"
        />
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        state={state}
        onNavigate={navigate}
        onInspectPart={(id) => {
          setSection('inventory');
          setInspector({ kind: 'part', id });
        }}
        onOpenProject={openProject}
      />

      <Modal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        title="Quick add"
        description="Jump straight to what you want to record."
        maxWidth="md"
      >
        <div className="grid gap-2">
          <button
            type="button"
            onClick={() => {
              setQuickAddOpen(false);
              navigate('inventory');
            }}
            className="rounded-lg border border-[#dfddd5] bg-[#faf9f6] px-4 py-3 text-left text-sm font-medium text-[#1c1d1f] hover:border-[#a34923] dark:border-[#2a2e38] dark:bg-[#131519] dark:text-white"
          >
            Add a part to your drawers
          </button>
          <button
            type="button"
            onClick={() => {
              setQuickAddOpen(false);
              navigate('projects');
            }}
            className="rounded-lg border border-[#dfddd5] bg-[#faf9f6] px-4 py-3 text-left text-sm font-medium text-[#1c1d1f] hover:border-[#a34923] dark:border-[#2a2e38] dark:bg-[#131519] dark:text-white"
          >
            Start a project job card
          </button>
          <button
            type="button"
            onClick={() => {
              setQuickAddOpen(false);
              setRemProjectId(state.projects[0]?.id ?? '');
              setReminderModalOpen(true);
            }}
            className="rounded-lg border border-[#dfddd5] bg-[#faf9f6] px-4 py-3 text-left text-sm font-medium text-[#1c1d1f] hover:border-[#a34923] dark:border-[#2a2e38] dark:bg-[#131519] dark:text-white"
          >
            Set a project reminder
          </button>
          <button
            type="button"
            onClick={() => {
              setQuickAddOpen(false);
              navigate('plugins');
            }}
            className="rounded-lg border border-[#dfddd5] bg-[#faf9f6] px-4 py-3 text-left text-sm font-medium text-[#1c1d1f] hover:border-[#a34923] dark:border-[#2a2e38] dark:bg-[#131519] dark:text-white"
          >
            Install an external plugin
          </button>
        </div>
      </Modal>

      <Modal
        open={reminderModalOpen}
        onClose={() => setReminderModalOpen(false)}
        title="Add project reminder"
        description="Get nudged to check LiPo storage voltage, paused builds, or pending quotes."
        maxWidth="md"
      >
        <form onSubmit={handleReminderSubmit} className="space-y-4">
          <div>
            <label htmlFor="rem-title" className="block text-xs font-medium text-[#44464b] dark:text-[#b4b7bf]">
              Reminder title
            </label>
            <input
              id="rem-title"
              type="text"
              required
              value={remTitle}
              onChange={(e) => setRemTitle(e.target.value)}
              placeholder="Check 3S LiPo storage voltage"
              className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] dark:border-[#343944] dark:bg-[#131519] dark:text-white"
            />
          </div>
          {state.projects.length > 0 && (
            <div>
              <label htmlFor="rem-project" className="block text-xs font-medium text-[#44464b] dark:text-[#b4b7bf]">
                Project
              </label>
              <select
                id="rem-project"
                value={remProjectId}
                onChange={(e) => setRemProjectId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] dark:border-[#343944] dark:bg-[#131519] dark:text-white"
              >
                {state.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="rem-due" className="block text-xs font-medium text-[#44464b] dark:text-[#b4b7bf]">
                Due date
              </label>
              <input
                id="rem-due"
                type="date"
                required
                value={remDue}
                onChange={(e) => setRemDue(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 font-mono text-xs text-[#1c1d1f] dark:border-[#343944] dark:bg-[#131519] dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="rem-int" className="block text-xs font-medium text-[#44464b] dark:text-[#b4b7bf]">
                Repeat (days)
              </label>
              <input
                id="rem-int"
                type="number"
                min="1"
                value={remInterval}
                onChange={(e) => setRemInterval(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 font-mono text-xs tabular-nums text-[#1c1d1f] dark:border-[#343944] dark:bg-[#131519] dark:text-white"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReminderModalOpen(false)}
              className="rounded-lg border border-[#d6d3c9] px-4 py-2 text-xs font-medium text-[#44464b] dark:border-[#343944] dark:text-[#b4b7bf]"
            >
              Cancel
            </button>
            <button type="submit" className="rupy-btn-primary rounded-lg px-4 py-2 text-xs font-semibold">
              Save reminder
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
