import { useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, FolderKanban, Plus } from 'lucide-react';
import type { ProjectItem, ProjectStatus, WorkspaceState } from '../types/domain';
import { itemTotalPaise } from '../core/budget';
import { formatPaise, formatRelativeDate } from '../core/money';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';

interface ProjectsViewProps {
  state: WorkspaceState;
  onSelectProject: (id: string) => void;
  onCreateProject: (input: { title: string; goal: string; status: ProjectStatus; repoUrl?: string }) => ProjectItem;
}

const STATUS_OPTIONS: ('all' | ProjectStatus)[] = [
  'all',
  'active',
  'planned',
  'paused',
  'idea',
  'completed',
  'archived',
];

export function ProjectsView({ state, onSelectProject, onCreateProject }: ProjectsViewProps) {
  const [filter, setFilter] = useState<'all' | ProjectStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [goal, setGoal] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('planned');
  const [repoUrl, setRepoUrl] = useState('');

  const filtered = useMemo(
    () =>
      state.projects.filter((p) => (filter === 'all' ? true : p.status === filter)),
    [state.projects, filter]
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const created = onCreateProject({ title, goal, status, repoUrl });
    setModalOpen(false);
    setTitle('');
    setGoal('');
    setRepoUrl('');
    onSelectProject(created.id);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1c1d1f] dark:text-white">
            Projects
          </h1>
          <p className="mt-1 font-mono text-xs text-[#55575c] tabular-nums dark:text-[#a0a3ab]">
            {state.projects.length} job card(s) · Allocate parts, track milestones, and keep resume notes
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="rupy-btn-primary inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New project</span>
        </button>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex w-fit max-w-full items-center gap-0.5 overflow-x-auto rounded-lg border border-[#dfddd5] bg-[#eae7df]/70 p-0.5 dark:border-[#2a2e38] dark:bg-[#171a20]">
        {STATUS_OPTIONS.map((st) => {
          const active = filter === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`rounded-md px-3 py-1 text-[11px] font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-[#1c1d1f] shadow-xs dark:bg-[#252931] dark:text-white'
                  : 'text-[#55575c] hover:text-[#1c1d1f] dark:text-[#8d919a] dark:hover:text-white'
              }`}
            >
              {st}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No projects in this view"
          description="Create a project to reserve usable parts, organize milestones, and plan your shopping list."
          dark={state.settings.theme === 'dark'}
          action={
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="rupy-btn-primary rounded-lg px-4 py-2 text-xs font-semibold"
            >
              Create first project
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project) => {
            const allocCount = state.allocations
              .filter((a) => a.projectId === project.id)
              .reduce((s, a) => s + a.qty, 0);
            const ms = state.milestones.filter((m) => m.projectId === project.id);
            const msDone = ms.filter((m) => m.status === 'done').length;
            const bomTotal = state.bomItems
              .filter((b) => b.projectId === project.id)
              .reduce((s, b) => s + itemTotalPaise(b), 0);

            const ledColor =
              project.status === 'active'
                ? 'bg-[#a34923] dark:bg-[#e08a5a]'
                : project.status === 'completed'
                  ? 'bg-emerald-600'
                  : project.status === 'paused'
                    ? 'bg-amber-500'
                    : 'bg-[#9a9ca4] dark:bg-[#5e626c]';

            return (
              <article
                key={project.id}
                onClick={() => onSelectProject(project.id)}
                className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-[#dfddd5] bg-white transition-colors hover:border-[#a34923] dark:border-[#2a2e38] dark:bg-[#1a1d23] dark:hover:border-[#e08a5a]"
              >
                <div className="aspect-[16/9] w-full overflow-hidden border-b border-[#eceae2] bg-[#eae7df] dark:border-[#252931] dark:bg-[#121417]">
                  {project.coverImage ? (
                    <img
                      src={project.coverImage}
                      alt={project.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
                      <FolderKanban className="h-7 w-7 text-[#8d9098] dark:text-[#555a66]" />
                      <span className="mt-2 font-mono text-[11px] text-[#6c6e75] dark:text-[#8d919a]">
                        {project.title}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#6c6e75] dark:text-[#8d919a]">
                      <span className="inline-flex items-center gap-1.5 capitalize font-medium text-[#1c1d1f] dark:text-[#e4e6eb]">
                        <span className={`h-1.5 w-1.5 rounded-full ${ledColor}`} aria-hidden="true" />
                        {project.status}
                      </span>
                      <span>{formatRelativeDate(project.lastWorkedAt)}</span>
                    </div>
                    <h2 className="mt-2 text-base font-semibold tracking-tight text-[#1c1d1f] dark:text-white">
                      {project.title}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#55575c] dark:text-[#a0a3ab]">
                      {project.goal || 'No project goal specified yet.'}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#eceae2] pt-3 dark:border-[#252931]">
                    <div className="font-mono text-[11px] text-[#6c6e75] tabular-nums dark:text-[#8d919a]">
                      {allocCount} parts · {msDone}/{ms.length} done ·{' '}
                      {formatPaise(bomTotal, state.settings.currency)}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectProject(project.id);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#a34923] hover:underline whitespace-nowrap shrink-0 dark:text-[#e08a5a]"
                    >
                      <span>Open</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create project"
        description="Start tracking parts, milestones, shopping list items, and progress notes."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="prj-title" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
              Project title
            </label>
            <input
              id="prj-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Solar Balcony Hydroponics Controller"
              className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="prj-goal" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
              Goal
            </label>
            <textarea
              id="prj-goal"
              rows={3}
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="What are you building and how will you know v1 is working?"
              className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
            />
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="prj-status" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
                Initial status
              </label>
              <select
                id="prj-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm capitalize text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              >
                {STATUS_OPTIONS.filter((s) => s !== 'all').map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="prj-repo" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
                GitHub repository URL (optional)
              </label>
              <input
                id="prj-repo"
                type="url"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-[#d6d3c9] px-4 py-2 text-xs font-medium text-[#3b3d42] hover:bg-[#f0eee8] dark:border-[#2d323c] dark:text-[#d0d2d7] dark:hover:bg-[#252931]"
            >
              Cancel
            </button>
            <button type="submit" className="rupy-btn-primary rounded-lg px-4 py-2 text-xs font-semibold">
              Create project
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
