import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Cpu,
  Download,
  FolderGit2,
  GitBranch,
  HardDrive,
  Share2,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import type { ProjectItem, WorkspaceState } from '../types/domain';
import {
  buildGitattributes,
  buildGitignore,
  buildRupyManifest,
  bumpSemver,
  calculateLfsSizeWarning,
  detectFirmwareProject,
  formatBytes,
  formatChangelogMarkdown,
  generateArduinoSketch,
  generatePlatformIoIni,
  previewMissingWorkspaceItems,
} from '../core/workspace';
import {
  checkLinkedInPublishReadiness,
  composeLinkedInPost,
  type LinkedInPostStyle,
} from '../core/linkedin';
import { StlViewer } from './StlViewer';

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

interface HardwareTabsProps {
  tab: 'workspace' | 'revisions' | 'showcase';
  project: ProjectItem;
  state: WorkspaceState;
  onCreateMissingFolders: (projectId: string, paths: string[]) => void;
  onBumpVersion: (projectId: string, nextVersion: string, summary: string) => void;
  onAddFirmwareTemplate: (projectId: string, framework: 'platformio' | 'arduino') => void;
}

export function ProjectHardwareTabs({
  tab,
  project,
  state,
  onCreateMissingFolders,
  onBumpVersion,
  onAddFirmwareTemplate,
}: HardwareTabsProps) {
  const ws = state.projectWorkspaces.find((w) => w.projectId === project.id) ?? {
    projectId: project.id,
    version: 'v0.1.0',
    existingPaths: [],
    firmwareFiles: [],
    parametricFile: 'mechanical/cad/part.scad',
    parametricSource: '',
    versionTags: [],
    externalCadFiles: [],
  };
  const projectRevs = state.partRevisions.filter((r) => r.projectId === project.id);
  const projectIssues = state.issues.filter((i) => i.projectId === project.id);
  const projectMilestones = state.milestones.filter((m) => m.projectId === project.id && m.status === 'done');

  const previewItems = useMemo(() => previewMissingWorkspaceItems(ws.existingPaths), [ws.existingPaths]);
  const missingItems = previewItems.filter((i) => i.action === 'create');
  const fw = useMemo(() => detectFirmwareProject(ws.firmwareFiles), [ws.firmwareFiles]);

  const lfsBytes = useMemo(() => {
    const revBytes = projectRevs.flatMap((r) => r.files.map((f) => f.sizeBytes));
    const cadBytes = ws.externalCadFiles.map((f) => f.sizeBytes);
    return calculateLfsSizeWarning([...revBytes, ...cadBytes], Math.max(1, projectRevs.length));
  }, [projectRevs, ws.externalCadFiles]);

  const [tagSummary, setTagSummary] = useState('Verified mechanical fit and updated BOM');
  const [boardConfirmed, setBoardConfirmed] = useState(false);
  const [selectedPort, setSelectedPort] = useState('/dev/ttyACM0');

  // LinkedIn showcase state
  const [postStyle, setPostStyle] = useState<LinkedInPostStyle>('story');
  const [includeRepoLink, setIncludeRepoLink] = useState(true);
  const [includeTeamCredits, setIncludeTeamCredits] = useState(true);
  const [copied, setCopied] = useState(false);
  const [publishMessage, setPublishMessage] = useState('');

  const draft = useMemo(() => {
    const firstIssue = projectIssues[0];
    return composeLinkedInPost({
      projectTitle: project.title,
      goal: project.goal,
      repoUrl: project.repoUrl,
      stack: [
        fw.framework === 'platformio' ? 'PlatformIO' : fw.framework === 'arduino' ? 'Arduino' : 'Embedded',
        'ESP32-S3',
        'OpenSCAD',
        'PETG',
      ],
      latestMilestoneDone: projectMilestones[projectMilestones.length - 1]?.title,
      mistakeAndFix: firstIssue
        ? { part: `${firstIssue.partName} (${firstIssue.revisionLabel})`, issue: firstIssue.symptom, fix: firstIssue.fix }
        : undefined,
      teamCredits: project.sharedWith && project.sharedWith.length > 0 ? project.sharedWith : [],
      photos: project.coverImage ? [{ id: 'cover', label: `${project.title} cover`, url: project.coverImage }] : [],
      includeRepoLink,
      includeTeamCredits,
      style: postStyle,
    });
  }, [project, fw.framework, projectMilestones, projectIssues, includeRepoLink, includeTeamCredits, postStyle]);

  const [editablePost, setEditablePost] = useState<string | null>(null);
  const activePostText = editablePost ?? draft.text;
  const publishCheck = checkLinkedInPublishReadiness({ configured: false, connected: false });

  if (tab === 'workspace') {
    const manifestJson = buildRupyManifest({
      projectId: project.id,
      title: project.title,
      version: ws.version,
      repoUrl: project.repoUrl,
      firmwareFramework: fw.framework,
      parts: projectRevs.map((r) => ({
        id: r.id,
        name: r.partName,
        latestRevision: r.revisionLabel,
        masterCad: r.masterCadFile,
      })),
    });

    return (
      <div className="space-y-5">
        {/* Repo Folder Preview */}
        <section className="rounded-xl border border-[#dfddd5] bg-white p-5 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <FolderGit2 className="h-4 w-4 text-[#a34923]" />
                Hardware Repository Scaffold
              </h2>
              <p className="mt-1 text-xs text-neutral-500">
                Preview missing folders before creating them. Master CAD stays in <span className="font-mono">mechanical/cad/</span>; <span className="font-mono">docs/invoices/</span> and <span className="font-mono">*.gcode</span> are gitignored.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => downloadTextFile('rupy.json', manifestJson)}
                className="inline-flex items-center gap-1 rounded-lg border border-black/15 px-2.5 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/15"
              >
                <Download className="h-3.5 w-3.5" /> rupy.json
              </button>
              <button
                type="button"
                onClick={() => downloadTextFile('.gitignore', buildGitignore())}
                className="inline-flex items-center gap-1 rounded-lg border border-black/15 px-2.5 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/15"
              >
                <Download className="h-3.5 w-3.5" /> .gitignore
              </button>
              <button
                type="button"
                onClick={() => downloadTextFile('.gitattributes', buildGitattributes())}
                className="inline-flex items-center gap-1 rounded-lg border border-black/15 px-2.5 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/15"
              >
                <Download className="h-3.5 w-3.5" /> LFS rules
              </button>
              {missingItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => onCreateMissingFolders(project.id, missingItems.map((m) => m.path))}
                  className="rupy-btn-primary rounded-lg px-3 py-1.5 text-xs font-semibold"
                >
                  Create {missingItems.length} missing
                </button>
              )}
            </div>
          </div>

          {/* Git LFS Warning */}
          <div className={`mt-4 flex items-center gap-2 rounded-lg border p-3 text-xs ${
            lfsBytes.level === 'critical'
              ? 'border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200'
              : 'border-[#a34923]/30 bg-[#a34923]/5 text-neutral-700 dark:text-neutral-300'
          }`}>
            <HardDrive className="h-4 w-4 shrink-0 text-[#a34923]" />
            <span>{lfsBytes.message}</span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {previewItems.map((item) => (
              <div
                key={item.path}
                className="flex items-center justify-between gap-2 rounded-lg border border-black/5 px-3 py-2 text-xs dark:border-white/5"
              >
                <span className="truncate font-mono text-[11px]">{item.path}</span>
                <span
                  className={`shrink-0 font-mono text-[10px] uppercase ${
                    item.action === 'keep' ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#a34923] dark:text-[#e08a5a]'
                  }`}
                >
                  {item.action === 'keep' ? 'exists' : 'create'}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Semantic Project Version Tags & Changelog */}
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-[#dfddd5] bg-white p-5 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Tag className="h-4 w-4 text-[#a34923]" />
                Semantic Version: <span className="font-mono">{ws.version}</span>
              </h3>
              <button
                type="button"
                onClick={() => downloadTextFile('CHANGELOG.md', formatChangelogMarkdown(project.title, ws.versionTags))}
                className="text-xs font-medium text-[#a34923] hover:underline dark:text-[#e08a5a]"
              >
                Download CHANGELOG.md
              </button>
            </div>
            <div className="mt-3 flex gap-2">
              <input
                value={tagSummary}
                onChange={(e) => setTagSummary(e.target.value)}
                placeholder="Release summary..."
                className="flex-1 rounded-lg border border-black/15 bg-transparent px-3 py-1.5 text-xs dark:border-white/15"
              />
              <button
                type="button"
                onClick={() => onBumpVersion(project.id, bumpSemver(ws.version, 'minor'), tagSummary)}
                className="rounded-lg border border-black/15 px-2.5 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/15"
              >
                Tag minor
              </button>
            </div>
            <ul className="mt-3 divide-y divide-black/5 text-xs dark:divide-white/5">
              {ws.versionTags.map((t) => (
                <li key={t.version} className="py-2">
                  <span className="font-mono font-semibold text-[#a34923] dark:text-[#e08a5a]">{t.version}</span>
                  <span className="ml-2 text-neutral-500">{t.date}</span>
                  <p className="mt-0.5 text-neutral-700 dark:text-neutral-300">{t.summary}</p>
                </li>
              ))}
            </ul>
          </div>

          {/* Firmware & IDE Link */}
          <div className="rounded-xl border border-[#dfddd5] bg-white p-5 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Cpu className="h-4 w-4 text-[#a34923]" />
              Firmware &amp; IDE Link ({fw.framework})
            </h3>
            <p className="mt-1 text-xs text-neutral-500">
              Web mode generates real starter configs and CLI commands. Run locally with PlatformIO Core or Arduino CLI.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onAddFirmwareTemplate(project.id, 'platformio');
                  downloadTextFile('platformio.ini', generatePlatformIoIni(fw.suggestedBoard));
                }}
                className="rounded-lg border border-black/15 px-2.5 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/15"
              >
                PlatformIO template
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddFirmwareTemplate(project.id, 'arduino');
                  downloadTextFile('sketch.ino', generateArduinoSketch(project.title));
                }}
                className="rounded-lg border border-black/15 px-2.5 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/15"
              >
                Arduino .ino sketch
              </button>
            </div>
            <div className="mt-3 space-y-1.5 rounded-lg bg-neutral-950 p-3 font-mono text-[11px] text-neutral-200">
              <div># Build</div>
              <div className="text-emerald-300">{fw.buildCommand}</div>
              <div className="pt-1"># Upload (confirm board &amp; port first)</div>
              <div className="text-amber-300">{fw.uploadCommand.replace('<PORT>', selectedPort)}</div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
              <input
                value={selectedPort}
                onChange={(e) => setSelectedPort(e.target.value)}
                aria-label="Serial upload port"
                className="w-36 rounded-lg border border-black/15 bg-transparent px-2.5 py-1 font-mono text-[11px] dark:border-white/15"
              />
              <label className="flex items-center gap-1.5 text-neutral-600 dark:text-neutral-400">
                <input type="checkbox" checked={boardConfirmed} onChange={(e) => setBoardConfirmed(e.target.checked)} />
                Confirmed {fw.suggestedBoard} on {selectedPort}
              </label>
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (tab === 'revisions') {
    const revA = projectRevs.find((r) => r.revisionLabel === 'Rev A');
    const revB = projectRevs.find((r) => r.revisionLabel === 'Rev B');
    return (
      <div className="space-y-5">
        <StlViewer
          revABoreMm={revA?.boreDiameterMm ?? 5.0}
          revBBoreMm={revB?.boreDiameterMm ?? 6.0}
          dark={state.settings.theme === 'dark'}
        />

        <div className="overflow-hidden rounded-xl border border-[#dfddd5] bg-white dark:border-[#2a2e38] dark:bg-[#1a1d23]">
          <div className="border-b border-black/10 px-4 py-3 dark:border-white/10">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <GitBranch className="h-4 w-4 text-[#a34923]" />
              Part Revision History (Source CAD is master; exports never overwrite)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-black/10 text-[11px] uppercase tracking-wider text-neutral-500 dark:border-white/10">
                <tr>
                  <th className="px-4 py-2.5">Part / Rev</th>
                  <th className="px-4 py-2.5">Files &amp; Hash</th>
                  <th className="px-4 py-2.5">Reason</th>
                  <th className="px-4 py-2.5">Print Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/5">
                {projectRevs.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-medium">
                      {r.partName} <span className="font-mono text-[#a34923] dark:text-[#e08a5a]">{r.revisionLabel}</span>
                      <div className="font-mono text-[10px] text-neutral-500">{r.date} · {r.author}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      {r.files.map((f) => (
                        <div key={f.hash}>{f.name} ({f.hash.slice(0, 8)})</div>
                      ))}
                    </td>
                    <td className="px-4 py-3 text-neutral-600 dark:text-neutral-300">{r.reason}</td>
                    <td className="px-4 py-3 font-mono capitalize">{r.printResult}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-[#dfddd5] bg-white p-4 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
          <h3 className="text-sm font-semibold">STEP, DXF &amp; Master CAD Files</h3>
          <div className="mt-2 divide-y divide-black/5 text-xs dark:divide-white/5">
            {ws.externalCadFiles.map((f) => (
              <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-mono font-medium">{f.name}</span>
                  <span className="ml-2 text-neutral-500">{f.format} · {f.revisionLabel} · {formatBytes(f.sizeBytes)}</span>
                  <p className="text-[11px] text-neutral-500">{f.note}</p>
                </div>
                <span className="text-[11px] text-neutral-400">Open in FreeCAD / LibreCAD</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // LinkedIn Showcase tab
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#dfddd5] bg-white p-5 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Share2 className="h-4 w-4 text-[#a34923]" />
              LinkedIn Showcase Draft
            </h2>
            <p className="mt-1 text-xs text-neutral-500">
              Grounded strictly in real project data. Never auto-posts or invents metrics.
            </p>
          </div>
          <div className="flex gap-1.5">
            {(['short', 'story', 'technical'] as LinkedInPostStyle[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setPostStyle(s);
                  setEditablePost(null);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize ${
                  postStyle === s ? 'bg-[#a34923] text-white' : 'border border-black/10 dark:border-white/15'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>{draft.omittedSafetyNotice}</span>
        </div>

        <div className="mt-3 flex flex-wrap gap-4 text-xs">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={includeRepoLink} onChange={(e) => { setIncludeRepoLink(e.target.checked); setEditablePost(null); }} />
            Include repo link
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={includeTeamCredits} onChange={(e) => { setIncludeTeamCredits(e.target.checked); setEditablePost(null); }} />
            Include team credits
          </label>
          <span className="font-mono text-neutral-500">Photos: {draft.selectedPhotos.length}/5 max</span>
        </div>

        <textarea
          rows={11}
          value={activePostText}
          onChange={(e) => setEditablePost(e.target.value)}
          className="mt-3 w-full rounded-lg border border-black/15 bg-transparent p-3 text-sm leading-relaxed dark:border-white/15"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-[11px] text-neutral-500">{activePostText.length} characters</span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(activePostText);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                } catch {
                  downloadTextFile(`${project.id}_linkedin_post.txt`, activePostText);
                }
              }}
              className="rupy-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy post'}
            </button>
            <button
              type="button"
              onClick={() => downloadTextFile(`${project.id}_linkedin_post.txt`, activePostText)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-black/15 px-3 py-2 text-xs font-medium hover:bg-black/5 dark:border-white/15"
            >
              <Download className="h-3.5 w-3.5" />
              Download .txt
            </button>
            <button
              type="button"
              onClick={() => setPublishMessage(publishCheck.reason)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-black/15 px-3 py-2 text-xs font-medium text-neutral-600 hover:bg-black/5 dark:border-white/15 dark:text-neutral-300"
            >
              LinkedIn OAuth (setup required)
            </button>
          </div>
        </div>

        {publishMessage && (
          <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
            {publishMessage}
          </p>
        )}
      </div>
    </div>
  );
}
