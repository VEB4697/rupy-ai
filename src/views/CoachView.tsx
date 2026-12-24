import { useMemo } from 'react';
import { ExternalLink, EyeOff, Lock, Unlock } from 'lucide-react';
import type { WorkspaceState } from '../types/domain';
import { buildEvidenceSkillCoach } from '../core/coach';

interface CoachViewProps {
  state: WorkspaceState;
  onUpdateRating: (skill: string, rating: 'learning' | 'comfortable' | 'confident', hidden?: boolean) => void;
  onTogglePrivate: () => void;
}

export function CoachView({ state, onUpdateRating, onTogglePrivate }: CoachViewProps) {
  const skills = useMemo(
    () =>
      buildEvidenceSkillCoach({
        projects: state.projects.map((p) => ({ id: p.id, title: p.title, goal: p.goal })),
        completedTasks: state.milestones
          .filter((m) => m.status === 'done')
          .map((m) => ({ id: m.id, title: m.title, projectId: m.projectId })),
        issues: state.issues,
        declaredSkills: state.profile.skills,
        selfRatings: state.skillRatings,
      }),
    [state.projects, state.milestones, state.issues, state.profile.skills, state.skillRatings],
  );

  const used = skills.filter((s) => s.category === 'used');
  const improve = skills.filter((s) => s.category === 'improve');

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Skill Coach</h1>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            Evidence-linked suggestions based on your real builds, tasks, and issues — never presented as an automated score.
          </p>
        </div>
        <button
          type="button"
          onClick={onTogglePrivate}
          className="inline-flex items-center gap-1.5 rounded-lg border border-black/15 px-3 py-2 text-xs font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
        >
          {state.coachPrivate ? <Lock className="h-3.5 w-3.5 text-[#a34923]" /> : <Unlock className="h-3.5 w-3.5" />}
          {state.coachPrivate ? 'Private by default (only you)' : 'Visible in profile summary'}
        </button>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-500">Skills to strengthen next</h2>
        {improve.length === 0 ? (
          <p className="text-xs text-neutral-500">No open issue-linked skill suggestions right now.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {improve.map((item) => (
              <div key={item.skill} className="rounded-xl border border-[#a34923]/30 bg-[var(--wb-surface)] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold">{item.skill}</div>
                    <div className="mt-0.5 text-[11px] text-neutral-500">{item.note}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateRating(item.skill, item.selfRating, true)}
                    className="rounded-md p-1 text-neutral-400 hover:bg-black/5 hover:text-neutral-700 dark:hover:bg-white/10"
                    title="Hide this skill"
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-3 space-y-1 text-xs">
                  <div className="font-medium text-neutral-600 dark:text-neutral-400">Why suggested (evidence):</div>
                  {item.evidence.map((ev, i) => (
                    <div key={i} className="font-mono text-[11px] text-neutral-500">
                      • {ev.label}
                    </div>
                  ))}
                </div>

                <div className="mt-3 rounded-lg border border-black/10 p-2.5 text-xs dark:border-white/10">
                  <div className="font-medium">One small practice task</div>
                  <p className="mt-0.5 text-neutral-600 dark:text-neutral-400">{item.practiceTask}</p>
                  <a
                    href={item.freeResourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1 font-medium text-[#a34923] hover:underline dark:text-[#e08a5a]"
                  >
                    Free resource: {item.freeResourceTitle}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <div className="mt-3 flex items-center gap-2 text-xs">
                  <span className="text-neutral-500">Self-rating:</span>
                  {(['learning', 'comfortable', 'confident'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => onUpdateRating(item.skill, r)}
                      className={`rounded-md px-2 py-0.5 capitalize ${
                        item.selfRating === r
                          ? 'bg-[#a34923] text-white'
                          : 'border border-black/10 text-neutral-600 dark:border-white/15 dark:text-neutral-300'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-500">Skills actively used</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {used.map((item) => (
            <div key={item.skill} className="rounded-xl border border-black/10 bg-[var(--wb-surface)] p-4 dark:border-white/10">
              <div className="flex items-start justify-between">
                <div className="font-semibold text-sm">{item.skill}</div>
                <button
                  type="button"
                  onClick={() => onUpdateRating(item.skill, item.selfRating, true)}
                  className="rounded-md p-1 text-neutral-400 hover:bg-black/5 dark:hover:bg-white/10"
                  title="Hide skill"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-2 space-y-1 font-mono text-[11px] text-neutral-500">
                {item.evidence.length > 0 ? item.evidence.map((ev, i) => <div key={i}>• {ev.label}</div>) : <div>• Declared on profile</div>}
              </div>
              <div className="mt-3 flex items-center gap-1.5 text-[11px]">
                {(['learning', 'comfortable', 'confident'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => onUpdateRating(item.skill, r)}
                    className={`rounded-md px-2 py-0.5 capitalize ${
                      item.selfRating === r
                        ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                        : 'border border-black/10 text-neutral-500 dark:border-white/15'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
