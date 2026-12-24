import { useCallback, useEffect, useState } from 'react';
import type {
  AllocationItem,
  BomItem,
  ComponentItem,
  DocumentItem,
  ExpenseEntry,
  FundingEntry,
  MilestoneItem,
  ProgressLog,
  ProjectItem,
  ReminderItem,
  SavedIdea,
  WorkspaceSettings,
  WorkspaceState,
} from '../types/domain';
import { createSeedState } from '../data/seed';
import { canAllocateQuantity } from '../core/inventory';
import { generateId } from '../core/money';

const STORAGE_KEY = 'rupy_ai_workspace_v1';

function loadInitialState(): WorkspaceState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    if (!parsed || !Array.isArray(parsed.components) || !Array.isArray(parsed.projects)) {
      return createSeedState();
    }
    const seed = createSeedState();
    return {
      ...seed,
      ...parsed,
      profile: {
        ...seed.profile,
        ...(parsed.profile ?? {}),
      },
      firstRunDismissed: parsed.firstRunDismissed ?? false,
      settings: {
        ...seed.settings,
        ...(parsed.settings ?? {}),
      },
      projectWorkspaces: Array.isArray(parsed.projectWorkspaces) ? parsed.projectWorkspaces : seed.projectWorkspaces,
      partRevisions: Array.isArray(parsed.partRevisions) ? parsed.partRevisions : seed.partRevisions,
      printers: Array.isArray(parsed.printers) ? parsed.printers : seed.printers,
      scheduleTasks: Array.isArray(parsed.scheduleTasks) ? parsed.scheduleTasks : seed.scheduleTasks,
      printJobs: Array.isArray(parsed.printJobs) ? parsed.printJobs : seed.printJobs,
      orders: Array.isArray(parsed.orders) ? parsed.orders : seed.orders,
      invoices: Array.isArray(parsed.invoices) ? parsed.invoices : seed.invoices,
      issues: Array.isArray(parsed.issues) ? parsed.issues : seed.issues,
      lessons: Array.isArray(parsed.lessons) ? parsed.lessons : seed.lessons,
      skillRatings: Array.isArray(parsed.skillRatings) ? parsed.skillRatings : seed.skillRatings,
      coachPrivate: parsed.coachPrivate ?? true,
    };
  } catch {
    return createSeedState();
  }
}

export function useWorkspace() {
  const [state, setState] = useState<WorkspaceState>(loadInitialState);
  const [undoEntry, setUndoEntry] = useState<{ label: string; snapshot: WorkspaceState } | null>(null);

  const pushUndo = useCallback((label: string, snapshot: WorkspaceState) => {
    setUndoEntry({ label, snapshot });
  }, []);

  const undoLast = useCallback(() => {
    if (!undoEntry) return;
    setState(undoEntry.snapshot);
    setUndoEntry(null);
  }, [undoEntry]);

  const dismissUndo = useCallback(() => setUndoEntry(null), []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors silently in constrained contexts
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.settings.theme]);

  const appendAudit = useCallback(
    (
      prev: WorkspaceState,
      actor: 'user' | 'ai',
      action: string,
      target: string,
      summary: string
    ) => [
      {
        id: generateId('aud'),
        actor,
        action,
        target,
        summary,
        createdAt: new Date().toISOString(),
      },
      ...prev.auditLog.slice(0, 79),
    ],
    []
  );

  const updateSettings = useCallback((patch: Partial<WorkspaceSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const addComponent = useCallback(
    (
      input: Omit<ComponentItem, 'id' | 'createdAt' | 'updatedAt'>,
      actor: 'user' | 'ai' = 'user'
    ) => {
      const now = new Date().toISOString();
      const item: ComponentItem = {
        ...input,
        id: generateId('cmp'),
        qtyOwned: Math.max(0, Math.trunc(input.qtyOwned)),
        qtyDamaged: Math.min(
          Math.max(0, Math.trunc(input.qtyOwned)),
          Math.max(0, Math.trunc(input.qtyDamaged))
        ),
        unitCostPaise: Math.max(0, Math.trunc(input.unitCostPaise)),
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        components: [item, ...prev.components],
        auditLog: appendAudit(
          prev,
          actor,
          'add_component',
          item.name,
          `Added ${item.qtyOwned} unit(s) to ${item.location}`
        ),
      }));
      return item;
    },
    [appendAudit]
  );

  const updateComponent = useCallback(
    (id: string, patch: Partial<Omit<ComponentItem, 'id' | 'createdAt'>>) => {
      setState((prev) => {
        const allocated = prev.allocations
          .filter((a) => a.componentId === id)
          .reduce((sum, a) => sum + a.qty, 0);
        return {
          ...prev,
          components: prev.components.map((c) => {
            if (c.id !== id) return c;
            const nextOwned =
              patch.qtyOwned !== undefined ? Math.max(0, Math.trunc(patch.qtyOwned)) : c.qtyOwned;
            const safeOwned = Math.max(nextOwned, allocated);
            const nextDamaged =
              patch.qtyDamaged !== undefined
                ? Math.max(0, Math.trunc(patch.qtyDamaged))
                : c.qtyDamaged;
            const safeDamaged = Math.min(nextDamaged, Math.max(0, safeOwned - allocated));
            return {
              ...c,
              ...patch,
              qtyOwned: safeOwned,
              qtyDamaged: safeDamaged,
              updatedAt: new Date().toISOString(),
            };
          }),
          auditLog: appendAudit(prev, 'user', 'edit_component', id, 'Updated inventory entry'),
        };
      });
    },
    [appendAudit]
  );

  const deleteComponent = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.components.find((c) => c.id === id);
        pushUndo(`Deleted "${target?.name ?? 'component'}"`, prev);
        return {
          ...prev,
          components: prev.components.filter((c) => c.id !== id),
          allocations: prev.allocations.filter((a) => a.componentId !== id),
          auditLog: appendAudit(
            prev,
            'user',
            'delete_component',
            target?.name ?? id,
            'Removed component and released allocations'
          ),
        };
      });
    },
    [appendAudit, pushUndo]
  );

  const importComponents = useCallback(
    (items: ComponentItem[]) => {
      setState((prev) => ({
        ...prev,
        components: [...items, ...prev.components],
        auditLog: appendAudit(
          prev,
          'user',
          'import_csv',
          'Inventory',
          `Imported ${items.length} component(s) from CSV`
        ),
      }));
    },
    [appendAudit]
  );

  const addProject = useCallback(
    (
      input: Pick<ProjectItem, 'title' | 'goal' | 'status'> & { repoUrl?: string },
      actor: 'user' | 'ai' = 'user'
    ) => {
      const now = new Date().toISOString();
      const proj: ProjectItem = {
        id: generateId('prj'),
        title: input.title.trim(),
        goal: input.goal.trim(),
        status: input.status,
        repoUrl: input.repoUrl?.trim() || undefined,
        lastWorkedAt: now,
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        projects: [proj, ...prev.projects],
        auditLog: appendAudit(
          prev,
          actor,
          'create_project',
          proj.title,
          `Created project with status "${proj.status}"`
        ),
      }));
      return proj;
    },
    [appendAudit]
  );

  const updateProject = useCallback(
    (id: string, patch: Partial<Omit<ProjectItem, 'id' | 'createdAt'>>) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === id
            ? { ...p, ...patch, updatedAt: new Date().toISOString() }
            : p
        ),
      }));
    },
    []
  );

  const allocatePart = useCallback(
    (projectId: string, componentId: string, qty: number): { ok: boolean; reason?: string } => {
      const comp = state.components.find((c) => c.id === componentId);
      if (!comp) return { ok: false, reason: 'Component not found.' };
      const check = canAllocateQuantity(comp, state.allocations, qty);
      if (!check.ok) return { ok: false, reason: check.reason };

      const existing = state.allocations.find(
        (a) => a.projectId === projectId && a.componentId === componentId
      );
      setState((prev) => ({
        ...prev,
        allocations: existing
          ? prev.allocations.map((a) =>
              a.id === existing.id ? { ...a, qty: a.qty + Math.trunc(qty) } : a
            )
          : [
              ...prev.allocations,
              {
                id: generateId('alc'),
                projectId,
                componentId,
                qty: Math.trunc(qty),
                createdAt: new Date().toISOString(),
              },
            ],
        projects: prev.projects.map((p) =>
          p.id === projectId ? { ...p, lastWorkedAt: new Date().toISOString() } : p
        ),
        auditLog: appendAudit(
          prev,
          'user',
          'allocate_part',
          comp.name,
          `Allocated ${Math.trunc(qty)} unit(s) to project`
        ),
      }));
      return { ok: true };
    },
    [state.components, state.allocations, appendAudit]
  );

  const releaseAllocation = useCallback(
    (allocationId: string) => {
      setState((prev) => {
        const target = prev.allocations.find((a) => a.id === allocationId);
        const comp = prev.components.find((c) => c.id === target?.componentId);
        return {
          ...prev,
          allocations: prev.allocations.filter((a) => a.id !== allocationId),
          auditLog: appendAudit(
            prev,
            'user',
            'release_part',
            comp?.name ?? allocationId,
            `Released ${target?.qty ?? 0} unit(s) back to free stock`
          ),
        };
      });
    },
    [appendAudit]
  );

  const addMilestone = useCallback((projectId: string, title: string, targetMonth: string) => {
    setState((prev) => {
      const order =
        prev.milestones.filter((m) => m.projectId === projectId).length + 1;
      const ms: MilestoneItem = {
        id: generateId('ms'),
        projectId,
        title: title.trim(),
        order,
        status: 'todo',
        targetMonth,
      };
      return {
        ...prev,
        milestones: [...prev.milestones, ms],
      };
    });
  }, []);

  const cycleMilestoneStatus = useCallback((id: string) => {
    const nextMap: Record<MilestoneItem['status'], MilestoneItem['status']> = {
      todo: 'in_progress',
      in_progress: 'done',
      done: 'todo',
    };
    setState((prev) => ({
      ...prev,
      milestones: prev.milestones.map((m) =>
        m.id === id ? { ...m, status: nextMap[m.status] } : m
      ),
    }));
  }, []);

  const addBomItem = useCallback((item: Omit<BomItem, 'id' | 'manualOrder'>) => {
    setState((prev) => {
      const count = prev.bomItems.filter((b) => b.projectId === item.projectId).length;
      const newItem: BomItem = {
        ...item,
        id: generateId('bom'),
        manualOrder: count + 1,
      };
      return {
        ...prev,
        bomItems: [...prev.bomItems, newItem],
      };
    });
  }, []);

  const updateBomItem = useCallback((id: string, patch: Partial<Omit<BomItem, 'id'>>) => {
    setState((prev) => ({
      ...prev,
      bomItems: prev.bomItems.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  }, []);

  const deleteBomItem = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      bomItems: prev.bomItems
        .filter((b) => b.id !== id)
        .map((b) => ({
          ...b,
          dependsOn: b.dependsOn.filter((dep) => dep !== id),
        })),
    }));
  }, []);

  const setMonthFundingStatus = useCallback(
    (
      projectId: string,
      month: string,
      expectedPaise: number,
      receivedPaise: number | null,
      contributor = 'Monthly budget'
    ) => {
      setState((prev) => {
        const existingIdx = prev.fundingEntries.findIndex(
          (f) => f.projectId === projectId && f.month === month && f.contributor === contributor
        );
        const nextEntries = [...prev.fundingEntries];
        if (existingIdx >= 0) {
          nextEntries[existingIdx] = {
            ...nextEntries[existingIdx],
            expectedPaise,
            receivedPaise,
          };
        } else {
          nextEntries.push({
            id: generateId('fnd'),
            projectId,
            month,
            expectedPaise,
            receivedPaise,
            contributor,
          });
        }
        return {
          ...prev,
          fundingEntries: nextEntries,
          auditLog: appendAudit(
            prev,
            'user',
            'update_funding',
            month,
            receivedPaise === 0
              ? 'Marked month as missed (replanned roadmap)'
              : receivedPaise === null
                ? 'Reset month to planned expected allowance'
                : `Recorded received funding for ${month}`
          ),
        };
      });
    },
    [appendAudit]
  );

  const addFundingContribution = useCallback((entry: Omit<FundingEntry, 'id'>) => {
    setState((prev) => ({
      ...prev,
      fundingEntries: [...prev.fundingEntries, { ...entry, id: generateId('fnd') }],
    }));
  }, []);

  const saveBudgetVersion = useCallback(
    (
      projectId: string,
      label: string,
      totalCostPaise: number,
      completionMonth: string | null,
      monthsCount: number
    ) => {
      setState((prev) => ({
        ...prev,
        budgetVersions: [
          {
            id: generateId('bver'),
            projectId,
            label,
            totalCostPaise,
            completionMonth,
            monthsCount,
            createdAt: new Date().toISOString(),
          },
          ...prev.budgetVersions.slice(0, 19),
        ],
      }));
    },
    []
  );

  const addExpense = useCallback((entry: Omit<ExpenseEntry, 'id'>) => {
    setState((prev) => ({
      ...prev,
      expenses: [{ ...entry, id: generateId('exp') }, ...prev.expenses],
      auditLog: appendAudit(
        prev,
        'user',
        'log_expense',
        entry.description,
        'Recorded project expense'
      ),
    }));
  }, [appendAudit]);

  const addProgressLog = useCallback(
    (
      entry: Omit<ProgressLog, 'id' | 'createdAt'>,
      actor: 'user' | 'ai' = 'user'
    ) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        progressLogs: [
          { ...entry, id: generateId('log'), createdAt: now },
          ...prev.progressLogs,
        ],
        projects: prev.projects.map((p) =>
          p.id === entry.projectId ? { ...p, lastWorkedAt: now, updatedAt: now } : p
        ),
        auditLog: appendAudit(
          prev,
          actor,
          'log_progress',
          entry.projectId,
          `Logged progress: ${entry.nextStep.slice(0, 60)}`
        ),
      }));
    },
    [appendAudit]
  );

  const addDocument = useCallback((doc: Omit<DocumentItem, 'id' | 'updatedAt'>) => {
    const newDoc: DocumentItem = {
      ...doc,
      id: generateId('doc'),
      updatedAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      documents: [newDoc, ...prev.documents],
      auditLog: appendAudit(prev, 'user', 'add_document', newDoc.title, 'Indexed document into library'),
    }));
    return newDoc;
  }, [appendAudit]);

  const deleteDocument = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.id !== id),
    }));
  }, []);

  const addReminder = useCallback(
    (
      input: Omit<ReminderItem, 'id'>,
      actor: 'user' | 'ai' = 'user'
    ) => {
      setState((prev) => ({
        ...prev,
        reminders: [{ ...input, id: generateId('rem') }, ...prev.reminders],
        auditLog: appendAudit(prev, actor, 'set_reminder', input.title, `Due ${input.dueAt}`),
      }));
    },
    [appendAudit]
  );

  const snoozeReminder = useCallback((id: string, days = 7) => {
    const nextDate = new Date(Date.now() + days * 86400_000).toISOString().slice(0, 10);
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) =>
        r.id === id ? { ...r, dueAt: nextDate, snoozedUntil: nextDate } : r
      ),
    }));
  }, []);

  const toggleReminder = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) =>
        r.id === id ? { ...r, enabled: !r.enabled } : r
      ),
    }));
  }, []);

  const deleteReminder = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.filter((r) => r.id !== id),
    }));
  }, []);

  const saveIdea = useCallback((idea: SavedIdea) => {
    setState((prev) => ({
      ...prev,
      savedIdeas: [idea, ...prev.savedIdeas],
      auditLog: appendAudit(prev, idea.source, 'save_idea', idea.title, 'Saved project idea'),
    }));
  }, [appendAudit]);

  const convertIdeaToProject = useCallback((idea: SavedIdea) => {
    const now = new Date().toISOString();
    const project: ProjectItem = {
      id: generateId('prj'),
      title: idea.title,
      goal: idea.pitch,
      status: 'idea',
      lastWorkedAt: now,
      createdAt: now,
      updatedAt: now,
    };
    const newBom: BomItem[] = idea.partsMissing.map((m, idx) => ({
      id: generateId('bom'),
      projectId: project.id,
      name: m.name,
      qty: m.qty,
      unitPricePaise: m.estimatedPaise ?? 0,
      priority: 1,
      manualOrder: idx + 1,
      dependsOn: [],
    }));
    const newMs: MilestoneItem[] = idea.firstSteps.map((s, idx) => ({
      id: generateId('ms'),
      projectId: project.id,
      title: s,
      order: idx + 1,
      status: 'todo',
      targetMonth: now.slice(0, 7),
    }));
    setState((prev) => ({
      ...prev,
      projects: [project, ...prev.projects],
      bomItems: [...prev.bomItems, ...newBom],
      milestones: [...prev.milestones, ...newMs],
      auditLog: appendAudit(prev, 'user', 'promote_idea', idea.title, 'Converted saved idea into project'),
    }));
    return project;
  }, [appendAudit]);

  const togglePlugin = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      plugins: prev.plugins.map((pl) =>
        pl.id === id ? { ...pl, enabled: !pl.enabled } : pl
      ),
    }));
  }, []);

  const togglePluginPermission = useCallback(
    (pluginId: string, permissionId: 'read_files' | 'write_files' | 'network') => {
      setState((prev) => ({
        ...prev,
        plugins: prev.plugins.map((pl) =>
          pl.id === pluginId
            ? {
                ...pl,
                permissions: pl.permissions.map((pm) =>
                  pm.id === permissionId ? { ...pm, approved: !pm.approved } : pm
                ),
              }
            : pl
        ),
      }));
    },
    []
  );

  const toggleSkill = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      skills: prev.skills.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)),
    }));
  }, []);

  const installPlugin = useCallback(
    (plugin: Omit<WorkspaceState['plugins'][number], 'id'>) => {
      const created = {
        ...plugin,
        id: generateId('plg'),
        enabled: false, // Always install disabled per SPEC-02 §3.4
      };
      setState((prev) => ({
        ...prev,
        plugins: [created, ...prev.plugins],
        auditLog: appendAudit(
          prev,
          'user',
          'install_plugin',
          created.name,
          `Installed v${created.version} disabled (SHA ${created.commitSha ?? 'local'})`
        ),
      }));
      return created;
    },
    [appendAudit]
  );

  const removePlugin = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.plugins.find((p) => p.id === id);
        if (!target) return prev;
        pushUndo(`Removed plugin "${target.name}"`, prev);
        return {
          ...prev,
          plugins: prev.plugins.filter((p) => p.id !== id),
          auditLog: appendAudit(prev, 'user', 'remove_plugin', target.name, 'Removed plugin from workbench'),
        };
      });
    },
    [appendAudit, pushUndo]
  );

  const checkPluginHealth = useCallback((id: string) => {
    const ts = new Date().toLocaleTimeString('en-IN', { hour12: false });
    setState((prev) => ({
      ...prev,
      plugins: prev.plugins.map((pl) => {
        if (pl.id !== id) return pl;
        const ok = pl.permissions.some((p) => p.approved) || pl.type === 'skill';
        return {
          ...pl,
          healthStatus: ok ? 'ok' : 'warning',
          logs: [
            `[${ts}] Health check: ${ok ? 'manifest valid, ready' : 'no permissions approved yet'}`,
            ...(pl.logs ?? []).slice(0, 11),
          ],
        };
      }),
    }));
  }, []);

  const updateProfile = useCallback(
    (patch: Partial<WorkspaceState['profile']>) => {
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...patch },
        settings:
          patch.displayName !== undefined
            ? { ...prev.settings, ownerName: patch.displayName }
            : prev.settings,
        auditLog: appendAudit(prev, 'user', 'update_profile', 'Profile', 'Updated profile details'),
      }));
    },
    [appendAudit]
  );

  const dismissFirstRun = useCallback(() => {
    setState((prev) => ({ ...prev, firstRunDismissed: true }));
  }, []);

  const resolveSharedProjectsBeforeDelete = useCallback(
    (action: 'transfer' | 'delete_all') => {
      setState((prev) => ({
        ...prev,
        projects:
          action === 'delete_all'
            ? prev.projects.filter((p) => !(p.sharedWith && p.sharedWith.length > 0))
            : prev.projects.map((p) =>
                p.sharedWith && p.sharedWith.length > 0
                  ? { ...p, sharedWith: [] }
                  : p
              ),
      }));
    },
    []
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedState();
    setState((prev) => ({
      ...fresh,
      settings: { ...fresh.settings, theme: prev.settings.theme },
    }));
    setUndoEntry(null);
  }, []);

  const deleteAllData = useCallback(() => {
    setState((prev) => ({
      ...prev,
      components: [],
      projects: [],
      allocations: [],
      bomItems: [],
      fundingEntries: [],
      expenses: [],
      milestones: [],
      progressLogs: [],
      documents: [],
      reminders: [],
      auditLog: [],
      savedIdeas: [],
      budgetVersions: [],
      profile: {
        displayName: 'Guest Maker',
        username: 'guest_maker',
        bio: '',
        organization: '',
        skills: [],
        interests: [],
        location: '',
        email: 'guest@local.workbench',
        githubConnected: false,
      },
    }));
    setUndoEntry(null);
  }, []);

  // --- Prompt 03: Hardware Workspace, Revisions, Scheduler, Procurement, Lessons, Coach ---
  const createMissingWorkspaceFolders = useCallback(
    (projectId: string, pathsToCreate: string[]) => {
      setState((prev) => ({
        ...prev,
        projectWorkspaces: prev.projectWorkspaces.map((ws) =>
          ws.projectId === projectId
            ? {
                ...ws,
                existingPaths: Array.from(
                  new Set([
                    ...ws.existingPaths,
                    ...pathsToCreate.map((p) => p.replace(/\/+$/, '')),
                  ]),
                ),
              }
            : ws,
        ),
        auditLog: appendAudit(
          prev,
          'user',
          'init_workspace',
          projectId,
          `Created ${pathsToCreate.length} missing workspace folder/file entry(ies)`,
        ),
      }));
    },
    [appendAudit],
  );

  const bumpProjectVersion = useCallback(
    (projectId: string, nextVersion: string, summary: string) => {
      const date = new Date().toISOString().slice(0, 10);
      setState((prev) => ({
        ...prev,
        projectWorkspaces: prev.projectWorkspaces.map((ws) =>
          ws.projectId === projectId
            ? {
                ...ws,
                version: nextVersion,
                versionTags: [
                  { version: nextVersion, date, summary, author: prev.profile.displayName },
                  ...ws.versionTags,
                ],
              }
            : ws,
        ),
        auditLog: appendAudit(prev, 'user', 'tag_version', nextVersion, summary),
      }));
    },
    [appendAudit],
  );

  const addFirmwareTemplate = useCallback(
    (projectId: string, framework: 'platformio' | 'arduino') => {
      const files =
        framework === 'platformio'
          ? ['firmware/platformio.ini', 'firmware/src/main.cpp']
          : ['firmware/sketch/sketch.ino'];
      setState((prev) => ({
        ...prev,
        projectWorkspaces: prev.projectWorkspaces.map((ws) =>
          ws.projectId === projectId
            ? { ...ws, firmwareFiles: Array.from(new Set([...ws.firmwareFiles, ...files])) }
            : ws,
        ),
        auditLog: appendAudit(prev, 'user', 'add_firmware_template', framework, 'Added starter firmware template (non-destructive)'),
      }));
    },
    [appendAudit],
  );

  const applyParametricRevision = useCallback(
    (input: {
      projectId: string;
      issueId?: string;
      partName: string;
      newRevisionLabel: string;
      newSource: string;
      newBoreDiameterMm: number;
      reason: string;
      queueReprint: boolean;
    }) => {
      const now = new Date().toISOString();
      const jobId = generateId('job');
      const taskId = generateId('tsk');
      setState((prev) => {
        const revId = generateId('rev');
        const newRev = {
          id: revId,
          projectId: input.projectId,
          partName: input.partName,
          revisionLabel: input.newRevisionLabel,
          files: [
            { name: `${input.partName.toLowerCase().replace(/\s+/g, '_')}_${input.newRevisionLabel.toLowerCase().replace(/\s+/g, '')}.scad`, hash: Math.random().toString(16).slice(2, 14), sizeBytes: input.newSource.length },
          ],
          boreDiameterMm: input.newBoreDiameterMm,
          reason: input.reason,
          author: prev.profile.displayName,
          date: now.slice(0, 10),
          linkedIssueId: input.issueId,
          printResult: 'unprinted' as const,
          masterCadFile: 'mechanical/cad/motor_bracket.scad',
        };
        const nextJobs = input.queueReprint
          ? [
              {
                id: jobId,
                projectId: input.projectId,
                partName: input.partName,
                revisionLabel: input.newRevisionLabel,
                printerId: prev.printers[0]?.id ?? 'prn-mk4',
                material: 'PETG',
                estimatedHours: 2.5,
                estimatedGrams: 38,
                status: 'queued' as const,
                notes: 'Print 18×18 mm test coupon first before full part.',
                createdAt: now,
              },
              ...prev.printJobs,
            ]
          : prev.printJobs;
        const nextTasks = input.queueReprint
          ? [
              ...prev.scheduleTasks,
              {
                id: taskId,
                projectId: input.projectId,
                title: `Print ${input.partName} (${input.newRevisionLabel}) + bore coupon`,
                resource: 'printer' as const,
                durationHours: 2.5,
                dependsOn: [],
                status: 'todo' as const,
                priority: 1 as const,
                unattended: true,
                linkedRevisionLabel: input.newRevisionLabel,
                linkedPrintJobId: jobId,
              },
            ]
          : prev.scheduleTasks;
        return {
          ...prev,
          partRevisions: [...prev.partRevisions, newRev],
          projectWorkspaces: prev.projectWorkspaces.map((ws) =>
            ws.projectId === input.projectId ? { ...ws, parametricSource: input.newSource } : ws,
          ),
          printJobs: nextJobs,
          scheduleTasks: nextTasks,
          issues: input.issueId
            ? prev.issues.map((iss) =>
                iss.id === input.issueId
                  ? {
                      ...iss,
                      stage: input.queueReprint ? ('reprinting' as const) : ('new_revision' as const),
                      linkedNewRevision: input.newRevisionLabel,
                      linkedPrintJobId: input.queueReprint ? jobId : iss.linkedPrintJobId,
                      updatedAt: now,
                    }
                  : iss,
              )
            : prev.issues,
          auditLog: appendAudit(
            prev,
            'user',
            'approve_revision',
            `${input.partName} ${input.newRevisionLabel}`,
            input.queueReprint ? 'Approved parametric CAD diff and queued reprint job' : 'Approved new part revision',
          ),
        };
      });
    },
    [appendAudit],
  );

  const addScheduleTask = useCallback(
    (task: Omit<WorkspaceState['scheduleTasks'][number], 'id'>) => {
      setState((prev) => ({
        ...prev,
        scheduleTasks: [...prev.scheduleTasks, { ...task, id: generateId('tsk') }],
      }));
    },
    [],
  );

  const toggleScheduleTaskDone = useCallback((taskId: string) => {
    setState((prev) => ({
      ...prev,
      scheduleTasks: prev.scheduleTasks.map((t) =>
        t.id === taskId
          ? { ...t, status: t.status === 'done' ? 'todo' : 'done' }
          : t,
      ),
    }));
  }, []);

  const failPrintJobAndReschedule = useCallback(
    (jobId: string) => {
      setState((prev) => {
        const failed = prev.printJobs.find((j) => j.id === jobId);
        if (!failed) return prev;
        const now = new Date().toISOString();
        const reprintJobId = generateId('job');
        const reprintTaskId = generateId('tsk');
        const updatedJobs = prev.printJobs.map((j) =>
          j.id === jobId ? { ...j, status: 'failed' as const } : j,
        );
        const origTask = prev.scheduleTasks.find((t) => t.linkedPrintJobId === jobId);
        const reprintJob = {
          ...failed,
          id: reprintJobId,
          status: 'queued' as const,
          reprintOfJobId: jobId,
          notes: `Auto-queued reprint after ${failed.revisionLabel} failed`,
          createdAt: now,
        };
        const reprintTask = {
          id: reprintTaskId,
          projectId: failed.projectId,
          title: `Reprint ${failed.partName} (${failed.revisionLabel})`,
          resource: 'printer' as const,
          durationHours: failed.estimatedHours,
          dependsOn: origTask ? [...origTask.dependsOn] : [],
          status: 'todo' as const,
          priority: 1 as const,
          unattended: true,
          linkedRevisionLabel: failed.revisionLabel,
          linkedPrintJobId: reprintJobId,
        };
        const updatedTasks = prev.scheduleTasks.map((t) => {
          if (origTask && t.id === origTask.id) return { ...t, status: 'blocked' as const };
          if (origTask && t.dependsOn.includes(origTask.id)) {
            return {
              ...t,
              dependsOn: Array.from(new Set([...t.dependsOn.filter((d) => d !== origTask.id), reprintTaskId])),
            };
          }
          return t;
        });
        return {
          ...prev,
          printJobs: [reprintJob, ...updatedJobs],
          scheduleTasks: [...updatedTasks, reprintTask],
          auditLog: appendAudit(prev, 'user', 'reprint_job', `${failed.partName} ${failed.revisionLabel}`, 'Marked print failed & rescheduled reprint'),
        };
      });
    },
    [appendAudit],
  );

  const confirmAndSaveInvoice = useCallback(
    (invoice: Omit<WorkspaceState['invoices'][number], 'id' | 'confirmedByUser' | 'localOnly'>) => {
      setState((prev) => ({
        ...prev,
        invoices: [
          { ...invoice, id: generateId('inv'), confirmedByUser: true, localOnly: true },
          ...prev.invoices,
        ],
        expenses: [
          {
            id: generateId('exp'),
            projectId: invoice.projectId,
            description: `${invoice.vendor} (${invoice.invoiceNumber || 'Invoice'}) — ${invoice.itemsSummary}`,
            amountPaise: invoice.totalPaise,
            date: invoice.invoiceDate,
          },
          ...prev.expenses,
        ],
        auditLog: appendAudit(prev, 'user', 'confirm_invoice', invoice.vendor, 'User-confirmed local invoice saved to expenses (excluded from Git)'),
      }));
    },
    [appendAudit],
  );

  const addOrder = useCallback(
    (order: Omit<WorkspaceState['orders'][number], 'id'>) => {
      setState((prev) => ({
        ...prev,
        orders: [{ ...order, id: generateId('ord') }, ...prev.orders],
        auditLog: appendAudit(prev, 'user', 'add_order', order.title, `Added order (${order.vendor})`),
      }));
    },
    [appendAudit],
  );

  const advanceOrderStatus = useCallback(
    (orderId: string, nextStatus: WorkspaceState['orders'][number]['status']) => {
      setState((prev) => {
        const order = prev.orders.find((o) => o.id === orderId);
        if (!order) return prev;
        const orders = prev.orders.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o));
        let components = prev.components;
        let scheduleTasks = prev.scheduleTasks;
        if (nextStatus === 'checked') {
          // Add checked delivery straight into inventory and unblock dependent tasks
          const now = new Date().toISOString();
          components = [
            {
              id: generateId('cmp'),
              name: order.inventoryComponentName || order.title,
              category: 'Actuator',
              specs: `Checked from order ${order.orderNumber || order.vendor}`,
              qtyOwned: order.qty,
              qtyDamaged: 0,
              unitCostPaise: order.unitPricePaise,
              location: 'Receiving Tray · Checked',
              createdAt: now,
              updatedAt: now,
            },
            ...prev.components,
          ];
          scheduleTasks = prev.scheduleTasks.map((t) => {
            if (order.unblocksTaskIds.includes(t.id)) {
              return { ...t, status: t.resource === 'delivery' ? ('done' as const) : ('todo' as const) };
            }
            return t;
          });
        }
        return {
          ...prev,
          orders,
          components,
          scheduleTasks,
          auditLog: appendAudit(
            prev,
            'user',
            'order_status',
            order.title,
            nextStatus === 'checked'
              ? 'Checked delivered parcel, added to inventory & unblocked tasks'
              : `Updated order status to ${nextStatus}`,
          ),
        };
      });
    },
    [appendAudit],
  );

  const addIssue = useCallback(
    (issue: Omit<WorkspaceState['issues'][number], 'id' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const created = { ...issue, id: generateId('iss'), createdAt: now, updatedAt: now };
      setState((prev) => ({
        ...prev,
        issues: [created, ...prev.issues],
        auditLog: appendAudit(prev, 'user', 'report_issue', `${issue.partName} (${issue.revisionLabel})`, issue.symptom),
      }));
      return created;
    },
    [appendAudit],
  );

  const advanceIssueStage = useCallback(
    (issueId: string, stage: WorkspaceState['issues'][number]['stage']) => {
      setState((prev) => ({
        ...prev,
        issues: prev.issues.map((i) =>
          i.id === issueId ? { ...i, stage, updatedAt: new Date().toISOString() } : i,
        ),
      }));
    },
    [],
  );

  const addLesson = useCallback(
    (lesson: Omit<WorkspaceState['lessons'][number], 'id' | 'createdAt'>) => {
      setState((prev) => ({
        ...prev,
        lessons: [
          { ...lesson, id: generateId('les'), createdAt: new Date().toISOString().slice(0, 10) },
          ...prev.lessons,
        ],
        auditLog: appendAudit(prev, 'user', 'save_lesson', lesson.title, 'Saved verified engineering lesson'),
      }));
    },
    [appendAudit],
  );

  const updateSkillRating = useCallback(
    (skill: string, rating: 'learning' | 'comfortable' | 'confident', hidden?: boolean) => {
      setState((prev) => {
        const exists = prev.skillRatings.some((r) => r.skill.toLowerCase() === skill.toLowerCase());
        return {
          ...prev,
          skillRatings: exists
            ? prev.skillRatings.map((r) =>
                r.skill.toLowerCase() === skill.toLowerCase()
                  ? { ...r, rating, hidden: hidden ?? r.hidden }
                  : r,
              )
            : [...prev.skillRatings, { skill, rating, hidden: hidden ?? false }],
        };
      });
    },
    [],
  );

  const toggleCoachPrivate = useCallback(() => {
    setState((prev) => ({ ...prev, coachPrivate: !prev.coachPrivate }));
  }, []);

  return {
    state,
    undoEntry,
    undoLast,
    dismissUndo,
    updateSettings,
    addComponent,
    updateComponent,
    deleteComponent,
    importComponents,
    addProject,
    updateProject,
    allocatePart,
    releaseAllocation,
    addMilestone,
    cycleMilestoneStatus,
    addBomItem,
    updateBomItem,
    deleteBomItem,
    setMonthFundingStatus,
    addFundingContribution,
    saveBudgetVersion,
    addExpense,
    addProgressLog,
    addDocument,
    deleteDocument,
    addReminder,
    snoozeReminder,
    toggleReminder,
    deleteReminder,
    saveIdea,
    convertIdeaToProject,
    togglePlugin,
    togglePluginPermission,
    toggleSkill,
    installPlugin,
    removePlugin,
    checkPluginHealth,
    updateProfile,
    dismissFirstRun,
    resolveSharedProjectsBeforeDelete,
    resetDemoData,
    deleteAllData,
    createMissingWorkspaceFolders,
    bumpProjectVersion,
    addFirmwareTemplate,
    applyParametricRevision,
    addScheduleTask,
    toggleScheduleTaskDone,
    failPrintJobAndReschedule,
    confirmAndSaveInvoice,
    addOrder,
    advanceOrderStatus,
    addIssue,
    advanceIssueStage,
    addLesson,
    updateSkillRating,
    toggleCoachPrivate,
  };
}
