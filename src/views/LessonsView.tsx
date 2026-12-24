import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Code2,
  GitBranch,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import type { WorkspaceState } from '../types/domain';
import {
  getNextIssueStage,
  proposeBoreClearanceDiff,
  validateParametricSource,
  type IssueSeverity,
  type IssueStage,
} from '../core/lessons';
import { Modal } from '../components/Modal';

interface LessonsViewProps {
  state: WorkspaceState;
  onAddIssue: (issue: Omit<WorkspaceState['issues'][number], 'id' | 'createdAt' | 'updatedAt'>) => void;
  onAdvanceIssueStage: (issueId: string, stage: IssueStage) => void;
  onApplyParametricRevision: (input: {
    projectId: string;
    issueId?: string;
    partName: string;
    newRevisionLabel: string;
    newSource: string;
    newBoreDiameterMm: number;
    reason: string;
    queueReprint: boolean;
  }) => void;
  onAddLesson: (lesson: Omit<WorkspaceState['lessons'][number], 'id' | 'createdAt'>) => void;
}

export function LessonsView({
  state,
  onAddIssue,
  onAdvanceIssueStage,
  onApplyParametricRevision,
  onAddLesson,
}: LessonsViewProps) {
  const [reportOpen, setReportOpen] = useState(false);
  const [diffOpen, setDiffOpen] = useState(false);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [targetFilename, setTargetFilename] = useState('motor_bracket.scad');
  const [newBoreMm, setNewBoreMm] = useState('6.0');
  const [queueReprint, setQueueReprint] = useState(true);
  const [lessonOpen, setLessonOpen] = useState(false);

  // New issue fields
  const [partName, setPartName] = useState('Motor Bracket');
  const [revLabel, setRevLabel] = useState('Rev A');
  const [designed, setDesigned] = useState('5.0 mm bore');
  const [measured, setMeasured] = useState('4.1 mm bore');
  const [symptom, setSymptom] = useState('');
  const [rootCause, setRootCause] = useState('');
  const [severity, setSeverity] = useState<IssueSeverity>('medium');

  // New lesson fields
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonRule, setLessonRule] = useState('');
  const [lessonTags, setLessonTags] = useState('PETG, bracket');

  const roverWs = state.projectWorkspaces.find((w) => w.projectId === 'prj-rover');
  const paramCheck = useMemo(() => validateParametricSource(targetFilename), [targetFilename]);
  const proposal = useMemo(
    () =>
      proposeBoreClearanceDiff(
        roverWs?.parametricSource ?? 'shaft_bore_mm = 5.0;',
        5.0,
        Number(newBoreMm) || 6.0,
      ),
    [roverWs?.parametricSource, newBoreMm],
  );

  const handleReportIssue = () => {
    if (!symptom.trim()) return;
    onAddIssue({
      projectId: 'prj-rover',
      partName: partName.trim(),
      revisionLabel: revLabel.trim(),
      designedValue: designed.trim(),
      measuredValue: measured.trim(),
      symptom: symptom.trim(),
      rootCause: rootCause.trim() || 'Pending measurement verification',
      fix: 'Propose parametric CAD revision',
      severity,
      stage: 'reported',
      material: 'PETG',
      printer: 'Prusa MK4',
      partType: 'bracket',
    });
    setSymptom('');
    setRootCause('');
    setReportOpen(false);
  };

  const handleApproveDiff = () => {
    if (!paramCheck.allowed) return;
    const iss = state.issues.find((i) => i.id === selectedIssueId);
    onApplyParametricRevision({
      projectId: 'prj-rover',
      issueId: iss?.id,
      partName: iss?.partName ?? 'Motor Bracket',
      newRevisionLabel: 'Rev B',
      newSource: proposal.proposedSource,
      newBoreDiameterMm: Number(newBoreMm) || 6.0,
      reason: `Enlarged bore to ${Number(newBoreMm).toFixed(1)} mm after ${iss?.revisionLabel ?? 'Rev A'} fit test`,
      queueReprint,
    });
    setDiffOpen(false);
  };

  const handleAddLesson = () => {
    if (!lessonTitle.trim() || !lessonRule.trim()) return;
    onAddLesson({
      title: lessonTitle.trim(),
      rule: lessonRule.trim(),
      tags: lessonTags.split(',').map((t) => t.trim()).filter(Boolean),
    });
    setLessonTitle('');
    setLessonRule('');
    setLessonOpen(false);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Errors &amp; Lessons</h1>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            Track physical fit failures from report to reprint verification. AI edits parametric source diffs only — never binary STL/STEP files.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setLessonOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-black/15 px-3 py-2 text-xs font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Add lesson
          </button>
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#a34923] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#8c3d1d]"
          >
            <Plus className="h-3.5 w-3.5" />
            Report issue
          </button>
        </div>
      </div>

      {/* Issues List */}
      <div className="space-y-3">
        {state.issues.map((issue) => {
          const nextStage = getNextIssueStage(issue.stage);
          return (
            <div
              key={issue.id}
              className="rounded-xl border border-black/10 bg-[var(--wb-surface)] p-4 dark:border-white/10"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-[#a34923]" />
                    <span className="font-semibold">
                      {issue.partName} <span className="font-mono text-xs text-neutral-500">({issue.revisionLabel})</span>
                    </span>
                    <span className="font-mono text-[11px] uppercase tracking-wider text-neutral-500">
                      stage: {issue.stage.replace('_', ' ')} · severity: {issue.severity}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-neutral-700 dark:text-neutral-300">{issue.symptom}</p>
                  <div className="mt-2 grid grid-cols-1 gap-1 font-mono text-[11px] text-neutral-500 sm:grid-cols-2">
                    <div>Designed: {issue.designedValue} → Measured: {issue.measuredValue}</div>
                    <div>Root cause: {issue.rootCause}</div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedIssueId(issue.id);
                      setDiffOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#a34923] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#8c3d1d]"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    Propose Rev B diff
                  </button>
                  {nextStage && (
                    <button
                      type="button"
                      onClick={() => onAdvanceIssueStage(issue.id, nextStage)}
                      className="inline-flex items-center gap-1 rounded-lg border border-black/15 px-3 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Move to {nextStage.replace('_', ' ')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Confirmed Lessons Library */}
      <div className="overflow-hidden rounded-xl border border-black/10 bg-[var(--wb-surface)] dark:border-white/10">
        <div className="border-b border-black/10 px-4 py-3 dark:border-white/10">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <ShieldAlert className="h-4 w-4 text-[#a34923]" />
            Reusable Lessons Library (triggers pre-print warnings by tag)
          </h2>
        </div>
        <div className="divide-y divide-black/5 dark:divide-white/5">
          {state.lessons.map((lesson) => (
            <div key={lesson.id} className="p-4">
              <div className="font-medium text-sm">{lesson.title}</div>
              <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">{lesson.rule}</p>
              <div className="mt-2 font-mono text-[11px] text-[#a34923] dark:text-[#e08a5a]">
                Tags: {lesson.tags.join(' · ')}
                {lesson.sourceIssueId ? ` · Source: ${lesson.sourceIssueId}` : ''}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Parametric Diff Approval Modal */}
      <Modal open={diffOpen} onClose={() => setDiffOpen(false)} title="Propose Parametric CAD Revision (Rev B)" maxWidth="xl">
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-medium">Target CAD file</label>
              <select
                value={targetFilename}
                onChange={(e) => setTargetFilename(e.target.value)}
                className="mt-1 w-full rounded-lg border border-black/15 bg-[var(--wb-surface)] px-2.5 py-1.5 font-mono dark:border-white/15"
              >
                <option value="motor_bracket.scad">mechanical/cad/motor_bracket.scad (OpenSCAD)</option>
                <option value="motor_bracket_revA.stl">mechanical/stl/motor_bracket_revA.stl (Binary mesh)</option>
                <option value="rover_assembly.step">mechanical/step/rover_assembly.step (STEP export)</option>
              </select>
            </div>
            <div>
              <label className="font-medium">Proposed shaft bore (mm)</label>
              <input
                type="number"
                step="0.2"
                value={newBoreMm}
                onChange={(e) => setNewBoreMm(e.target.value)}
                className="mt-1 w-full rounded-lg border border-black/15 bg-transparent px-2.5 py-1.5 font-mono dark:border-white/15"
              />
            </div>
          </div>

          {!paramCheck.allowed ? (
            <div className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              {paramCheck.message}
            </div>
          ) : (
            <>
              <div className="rounded-lg border border-[#a34923]/30 bg-[#a34923]/5 p-2.5">
                <GitBranch className="mr-1.5 inline h-3.5 w-3.5 text-[#a34923]" />
                <strong>Test coupon first:</strong> {proposal.testCouponAdvice}
              </div>
              <div className="max-h-56 overflow-auto rounded-lg border border-black/10 bg-neutral-950 p-3 font-mono text-[11px] leading-relaxed text-neutral-200">
                {proposal.diff.map((line, i) => (
                  <div
                    key={i}
                    className={
                      line.kind === 'added'
                        ? 'bg-emerald-900/50 text-emerald-200'
                        : line.kind === 'removed'
                          ? 'bg-red-900/50 text-red-200'
                          : 'text-neutral-400'
                    }
                  >
                    {line.kind === 'added' ? '+ ' : line.kind === 'removed' ? '- ' : '  '}
                    {line.text}
                  </div>
                ))}
              </div>
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-black/10 p-2.5 dark:border-white/10">
                <input type="checkbox" checked={queueReprint} onChange={(e) => setQueueReprint(e.target.checked)} />
                <span>Queue Rev B reprint + calibration coupon in the Scheduler automatically</span>
              </label>
            </>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setDiffOpen(false)} className="rounded-lg border border-black/15 px-3 py-1.5 dark:border-white/15">
              Cancel
            </button>
            <button
              type="button"
              disabled={!paramCheck.allowed}
              onClick={handleApproveDiff}
              className="rounded-lg bg-[#a34923] px-3 py-1.5 font-medium text-white disabled:opacity-40"
            >
              Approve Rev B &amp; queue print
            </button>
          </div>
        </div>
      </Modal>

      {/* Report Issue Modal */}
      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title="Report Physical Issue">
        <div className="space-y-2.5 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <input value={partName} onChange={(e) => setPartName(e.target.value)} placeholder="Part name" className="rounded-lg border border-black/15 bg-transparent px-2.5 py-1.5 dark:border-white/15" />
            <input value={revLabel} onChange={(e) => setRevLabel(e.target.value)} placeholder="Revision (e.g. Rev A)" className="rounded-lg border border-black/15 bg-transparent px-2.5 py-1.5 font-mono dark:border-white/15" />
            <input value={designed} onChange={(e) => setDesigned(e.target.value)} placeholder="Designed value" className="rounded-lg border border-black/15 bg-transparent px-2.5 py-1.5 font-mono dark:border-white/15" />
            <input value={measured} onChange={(e) => setMeasured(e.target.value)} placeholder="Measured value" className="rounded-lg border border-black/15 bg-transparent px-2.5 py-1.5 font-mono dark:border-white/15" />
          </div>
          <textarea rows={2} value={symptom} onChange={(e) => setSymptom(e.target.value)} placeholder="Symptom observed during assembly or test..." className="w-full rounded-lg border border-black/15 bg-transparent p-2 dark:border-white/15" />
          <input value={rootCause} onChange={(e) => setRootCause(e.target.value)} placeholder="Suspected root cause" className="w-full rounded-lg border border-black/15 bg-transparent px-2.5 py-1.5 dark:border-white/15" />
          <select value={severity} onChange={(e) => setSeverity(e.target.value as IssueSeverity)} className="w-full rounded-lg border border-black/15 bg-[var(--wb-surface)] px-2.5 py-1.5 dark:border-white/15">
            <option value="low">Low severity</option>
            <option value="medium">Medium severity</option>
            <option value="high">High severity</option>
            <option value="critical">Critical severity</option>
          </select>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setReportOpen(false)} className="rounded-lg border border-black/15 px-3 py-1.5 dark:border-white/15">Cancel</button>
            <button type="button" onClick={handleReportIssue} className="rounded-lg bg-[#a34923] px-3 py-1.5 font-medium text-white">Save issue</button>
          </div>
        </div>
      </Modal>

      {/* Add Lesson Modal */}
      <Modal open={lessonOpen} onClose={() => setLessonOpen(false)} title="Save Engineering Lesson">
        <div className="space-y-2.5 text-xs">
          <input value={lessonTitle} onChange={(e) => setLessonTitle(e.target.value)} placeholder="Lesson title" className="w-full rounded-lg border border-black/15 bg-transparent px-2.5 py-1.5 dark:border-white/15" />
          <textarea rows={3} value={lessonRule} onChange={(e) => setLessonRule(e.target.value)} placeholder="Actionable rule to prevent repeating this mistake..." className="w-full rounded-lg border border-black/15 bg-transparent p-2 dark:border-white/15" />
          <input value={lessonTags} onChange={(e) => setLessonTags(e.target.value)} placeholder="Comma-separated tags (PETG, Prusa MK4, bracket)" className="w-full rounded-lg border border-black/15 bg-transparent px-2.5 py-1.5 font-mono dark:border-white/15" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setLessonOpen(false)} className="rounded-lg border border-black/15 px-3 py-1.5 dark:border-white/15">Cancel</button>
            <button type="button" onClick={handleAddLesson} className="rounded-lg bg-[#a34923] px-3 py-1.5 font-medium text-white">Save lesson</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
