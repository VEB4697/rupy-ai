import { ArrowRight, Trash2, X } from 'lucide-react';
import type { InspectorTarget, WorkspaceState } from '../types/domain';
import { computeComponentStock } from '../core/inventory';
import { itemTotalPaise } from '../core/budget';
import { formatPaise, formatRelativeDate } from '../core/money';

interface InspectorDrawerProps {
  target: InspectorTarget;
  state: WorkspaceState;
  onClose: () => void;
  onOpenProject: (id: string) => void;
  onDeletePart: (id: string) => void;
  onCheckPluginHealth: (id: string) => void;
}

export function InspectorDrawer({
  target,
  state,
  onClose,
  onOpenProject,
  onDeletePart,
  onCheckPluginHealth,
}: InspectorDrawerProps) {
  if (!target) return null;

  const part =
    target.kind === 'part'
      ? state.components.find((c) => c.id === target.id)
      : undefined;
  const project =
    target.kind === 'project'
      ? state.projects.find((p) => p.id === target.id)
      : undefined;
  const plugin =
    target.kind === 'plugin'
      ? state.plugins.find((p) => p.id === target.id)
      : undefined;

  if (!part && !project && !plugin) return null;

  return (
    <aside
      aria-label="Item inspector"
      className="hidden w-80 shrink-0 border-l border-[#dfddd5] bg-[#faf9f6] xl:block dark:border-[#252931] dark:bg-[#171a20]"
    >
      <div className="sticky top-0 flex h-[calc(100vh-2rem)] flex-col overflow-y-auto p-4">
        <div className="flex items-center justify-between border-b border-[#e2e0d8] pb-3 dark:border-[#252931]">
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#6c6e75] dark:text-[#8d919a]">
            Inspector · {target.kind}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="rounded-md p-1 text-[#6c6e75] hover:bg-[#eae7df] hover:text-[#1c1d1f] dark:hover:bg-[#252931] dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {part && (() => {
          const stock = computeComponentStock(part, state.allocations);
          const allocs = state.allocations.filter((a) => a.componentId === part.id);
          return (
            <div className="mt-4 space-y-5 text-sm">
              <div>
                <h2 className="font-semibold text-[#1c1d1f] dark:text-white">{part.name}</h2>
                <p className="mt-1 font-mono text-xs text-[#6c6e75] dark:text-[#8d919a]">
                  {part.location} · {part.category}
                </p>
                {part.specs && (
                  <p className="mt-2 text-xs leading-relaxed text-[#4f5259] dark:text-[#b4b7bf]">
                    {part.specs}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 border-y border-[#e2e0d8] py-3 font-mono text-xs tabular-nums dark:border-[#252931]">
                <div>
                  <span className="text-[#6c6e75] dark:text-[#8d919a]">Can use</span>
                  <p className="mt-0.5 text-lg font-semibold text-emerald-700 dark:text-emerald-400">
                    {stock.free}
                  </p>
                </div>
                <div>
                  <span className="text-[#6c6e75] dark:text-[#8d919a]">Unit cost</span>
                  <p className="mt-0.5 text-lg font-semibold text-[#1c1d1f] dark:text-white">
                    {formatPaise(part.unitCostPaise, state.settings.currency)}
                  </p>
                </div>
                <div>
                  <span className="text-[#6c6e75] dark:text-[#8d919a]">Owned</span>
                  <p className="mt-0.5 text-[#1c1d1f] dark:text-white">{stock.owned}</p>
                </div>
                <div>
                  <span className="text-[#6c6e75] dark:text-[#8d919a]">Damaged</span>
                  <p className="mt-0.5 text-[#1c1d1f] dark:text-white">{stock.damaged}</p>
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-[#55575c] dark:text-[#a0a3ab]">
                  Allocated to projects ({stock.allocated})
                </p>
                {allocs.length === 0 ? (
                  <p className="mt-1.5 text-xs text-[#6c6e75] dark:text-[#8d919a]">
                    Not reserved by any project.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {allocs.map((a) => {
                      const prj = state.projects.find((p) => p.id === a.projectId);
                      return (
                        <li
                          key={a.id}
                          className="flex items-center justify-between rounded-md border border-[#e2e0d8] bg-white px-2.5 py-1.5 text-xs dark:border-[#252931] dark:bg-[#1e2128]"
                        >
                          <span className="truncate text-[#1c1d1f] dark:text-white">
                            {prj?.title ?? a.projectId}
                          </span>
                          <span className="font-mono font-medium tabular-nums text-[#6c6e75] dark:text-[#a0a3ab]">
                            ×{a.qty}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  onDeletePart(part.id);
                  onClose();
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete Part (Undo available)</span>
              </button>
            </div>
          );
        })()}

        {project && (() => {
          const bomTotal = state.bomItems
            .filter((b) => b.projectId === project.id)
            .reduce((s, b) => s + itemTotalPaise(b), 0);
          return (
            <div className="mt-4 space-y-4 text-sm">
              <div>
                <h2 className="font-semibold text-[#1c1d1f] dark:text-white">{project.title}</h2>
                <p className="mt-1 font-mono text-xs capitalize text-[#6c6e75] dark:text-[#8d919a]">
                  {project.status} · {formatRelativeDate(project.lastWorkedAt)}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-[#4f5259] dark:text-[#b4b7bf]">
                  {project.goal}
                </p>
              </div>
              <div className="border-y border-[#e2e0d8] py-3 font-mono text-xs tabular-nums dark:border-[#252931]">
                <p className="flex justify-between">
                  <span className="text-[#6c6e75] dark:text-[#8d919a]">BOM estimate</span>
                  <span className="font-semibold text-[#1c1d1f] dark:text-white">
                    {formatPaise(bomTotal, state.settings.currency)}
                  </span>
                </p>
                <p className="mt-1.5 flex justify-between">
                  <span className="text-[#6c6e75] dark:text-[#8d919a]">Shared team</span>
                  <span className="text-[#1c1d1f] dark:text-white">
                    {project.sharedWith?.length ? `${project.sharedWith.length} member(s)` : 'Solo'}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenProject(project.id)}
                className="rupy-btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold"
              >
                <span>Open full job card</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })()}

        {plugin && (
          <div className="mt-4 space-y-4 text-sm">
            <div>
              <h2 className="font-semibold text-[#1c1d1f] dark:text-white">{plugin.name}</h2>
              <p className="mt-1 font-mono text-xs text-[#6c6e75] dark:text-[#8d919a]">
                v{plugin.version} · SHA {plugin.commitSha ?? 'local'}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#4f5259] dark:text-[#b4b7bf]">
                {plugin.description}
              </p>
            </div>
            <div className="border-y border-[#e2e0d8] py-3 text-xs dark:border-[#252931]">
              <p className="font-medium text-[#55575c] dark:text-[#a0a3ab]">Publisher</p>
              <p className="mt-0.5 text-[#1c1d1f] dark:text-white">
                {plugin.author ?? 'Unknown'} · {plugin.license ?? 'Unlicensed'}
              </p>
              <p className="mt-3 font-medium text-[#55575c] dark:text-[#a0a3ab]">Recent log</p>
              <p className="mt-1 font-mono text-[11px] text-[#6c6e75] dark:text-[#8d919a]">
                {plugin.logs?.[0] ?? 'No logs yet.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onCheckPluginHealth(plugin.id)}
              className="w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-xs font-medium text-[#1c1d1f] hover:bg-[#f0eee8] dark:border-[#343944] dark:bg-[#1e2128] dark:text-white dark:hover:bg-[#252931]"
            >
              Run health check
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
