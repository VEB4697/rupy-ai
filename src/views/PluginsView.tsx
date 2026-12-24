import { useState, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  FolderCode,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { PluginItem, WorkspaceState } from '../types/domain';
import {
  isValidCommitSha,
  isValidPublicGithubUrl,
  SAMPLE_PLUGIN_MANIFEST,
  validatePluginManifest,
  type PluginManifest,
} from '../core/plugins';
import { Modal } from '../components/Modal';

interface PluginsViewProps {
  state: WorkspaceState;
  onTogglePlugin: (id: string) => void;
  onTogglePermission: (
    pluginId: string,
    permissionId: 'read_files' | 'write_files' | 'network'
  ) => void;
  onToggleSkill: (id: string) => void;
  onInstallPlugin: (plugin: Omit<PluginItem, 'id'>) => void;
  onRemovePlugin: (id: string) => void;
  onCheckHealth: (id: string) => void;
  onInspectPlugin: (id: string) => void;
}

const PERM_LABELS: Record<'read_files' | 'write_files' | 'network', string> = {
  read_files: 'Read selected files',
  write_files: 'Write local files',
  network: 'External network access',
};

export function PluginsView({
  state,
  onTogglePlugin,
  onTogglePermission,
  onToggleSkill,
  onInstallPlugin,
  onRemovePlugin,
  onCheckHealth,
  onInspectPlugin,
}: PluginsViewProps) {
  const [expandedSkillId, setExpandedSkillId] = useState<string | null>(
    state.skills[0]?.id ?? null
  );
  const [installOpen, setInstallOpen] = useState(false);
  const [sourceMode, setSourceMode] = useState<'manifest' | 'github'>('manifest');
  const [manifestText, setManifestText] = useState(
    JSON.stringify(SAMPLE_PLUGIN_MANIFEST, null, 2)
  );
  const [repoUrl, setRepoUrl] = useState('https://github.com/rupy-ai/sample-bom-csv-checker');
  const [commitSha, setCommitSha] = useState('a4f92c1');
  const [valErrors, setValErrors] = useState<string[]>([]);
  const [valWarnings, setValWarnings] = useState<string[]>([]);
  const [pendingManifest, setPendingManifest] = useState<PluginManifest | null>(null);

  const handleValidate = (e: FormEvent) => {
    e.preventDefault();
    setValErrors([]);
    setValWarnings([]);
    setPendingManifest(null);

    if (sourceMode === 'github') {
      if (!isValidPublicGithubUrl(repoUrl)) {
        setValErrors(['Enter a valid public https://github.com/<owner>/<repo> URL.']);
        return;
      }
      if (!isValidCommitSha(commitSha)) {
        setValErrors(['Pin installs to a 7–40 character hexadecimal commit SHA.']);
        return;
      }
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(manifestText);
    } catch {
      setValErrors(['plugin.json is not valid JSON.']);
      return;
    }

    const res = validatePluginManifest(parsed);
    setValWarnings(res.warnings);
    if (!res.valid || !res.manifest) {
      setValErrors(res.errors);
      return;
    }
    setPendingManifest(res.manifest);
  };

  const handleConfirmInstall = () => {
    if (!pendingManifest) return;
    onInstallPlugin({
      name: pendingManifest.name,
      version: pendingManifest.version,
      author: pendingManifest.author,
      license: pendingManifest.license,
      type: pendingManifest.type,
      command: pendingManifest.command,
      commitSha: commitSha.trim() || 'local',
      repository: sourceMode === 'github' ? repoUrl.trim() : pendingManifest.repository,
      description: pendingManifest.description,
      transport: pendingManifest.type === 'mcp' ? 'stdio' : 'local',
      bundled: false,
      enabled: false,
      healthStatus: 'idle',
      logs: [`Installed disabled at ${new Date().toLocaleTimeString('en-IN', { hour12: false })} (nothing executed).`],
      permissions: pendingManifest.permissions.map((id) => ({
        id,
        label: PERM_LABELS[id],
        approved: false,
      })),
    });
    setPendingManifest(null);
    setInstallOpen(false);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1c1d1f] dark:text-white">
            Plugins & Skills
          </h1>
          <p className="mt-1 text-sm text-[#55575c] dark:text-[#a0a3ab]">
            External plugins install disabled, pin to a commit SHA, and run nothing during install.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setValErrors([]);
            setValWarnings([]);
            setPendingManifest(null);
            setInstallOpen(true);
          }}
          className="rupy-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Install plugin</span>
        </button>
      </div>

      {/* Prominent non-sandbox warning (SPEC-02 §3.4) */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-300/80 bg-amber-50/70 p-4 text-xs leading-relaxed text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
        <p>
          <strong className="font-semibold">Security note:</strong> On the desktop app, MCP plugins
          are external programs that run directly on your PC. A permission list alone is{' '}
          <strong>not a sandbox</strong>. On the web build, local plugins are never executed.
        </p>
      </div>

      {/* Plugin Manager */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#a34923] dark:text-[#e08a5a]" />
          <h2 className="text-lg font-semibold text-[#1c1d1f] dark:text-white">
            Installed plugins ({state.plugins.length})
          </h2>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {state.plugins.map((plugin) => (
            <article
              key={plugin.id}
              onClick={() => onInspectPlugin(plugin.id)}
              className="cursor-pointer rounded-xl border border-[#dfddd5] bg-white p-5 transition-colors hover:border-[#b9b5aa] dark:border-[#2a2e38] dark:bg-[#1a1d23] dark:hover:border-[#424754]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-[#1c1d1f] dark:text-white">
                      {plugin.name}
                    </h3>
                    <span className="font-mono text-[11px] text-[#6c6e75] dark:text-[#8d919a]">
                      v{plugin.version}
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-[#6c6e75] dark:text-[#8d919a]">
                    {plugin.type ?? 'mcp'} · {plugin.author ?? 'Unknown'} · SHA{' '}
                    {plugin.commitSha ?? 'local'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => onTogglePlugin(plugin.id)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      plugin.enabled
                        ? 'border-[#1c1d1f] bg-[#1c1d1f] text-white dark:border-white dark:bg-white dark:text-[#121417]'
                        : 'border-[#d6d3c9] text-[#44464b] hover:bg-[#f0eee8] dark:border-[#343944] dark:text-[#b4b7bf] dark:hover:bg-[#252931]'
                    }`}
                  >
                    {plugin.enabled ? 'Enabled' : 'Disabled'}
                  </button>
                  {!plugin.bundled && (
                    <button
                      type="button"
                      onClick={() => onRemovePlugin(plugin.id)}
                      aria-label={`Remove ${plugin.name}`}
                      className="rounded-md p-1.5 text-[#6c6e75] hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-[#55575c] dark:text-[#a0a3ab]">
                {plugin.description}
              </p>

              <div
                className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#eceae2] pt-3 text-[11px] dark:border-[#252931]"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="inline-flex items-center gap-1.5 font-mono text-[#55575c] dark:text-[#9ca0a9]">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      plugin.healthStatus === 'ok'
                        ? 'bg-emerald-600'
                        : plugin.healthStatus === 'warning'
                          ? 'bg-amber-500'
                          : 'bg-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{plugin.healthStatus === 'ok' ? 'Healthy' : plugin.healthStatus === 'warning' ? 'Review perms' : 'Idle'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onCheckHealth(plugin.id)}
                  className="inline-flex items-center gap-1 font-medium text-[#a34923] hover:underline dark:text-[#e08a5a]"
                >
                  <Activity className="h-3 w-3" />
                  <span>Health check</span>
                </button>
              </div>

              <div className="mt-3 space-y-1.5" onClick={(e) => e.stopPropagation()}>
                {plugin.permissions.map((perm) => (
                  <label
                    key={perm.id}
                    className="flex cursor-pointer items-center justify-between gap-3 text-xs text-[#44464b] dark:text-[#b4b7bf]"
                  >
                    <span>{perm.label}</span>
                    <input
                      type="checkbox"
                      checked={perm.approved}
                      onChange={() => onTogglePermission(plugin.id, perm.id)}
                      className="h-3.5 w-3.5 rounded border-[#d6d3c9]"
                    />
                  </label>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Skill Folders */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <FolderCode className="h-4 w-4 text-[#a34923] dark:text-[#e08a5a]" />
          <h2 className="text-lg font-semibold text-[#1c1d1f] dark:text-white">
            Skill folders (SKILL.md)
          </h2>
        </div>

        <div className="space-y-3">
          {state.skills.map((skill) => {
            const expanded = expandedSkillId === skill.id;
            return (
              <article
                key={skill.id}
                className="rounded-xl border border-[#dfddd5] bg-white p-5 dark:border-[#2a2e38] dark:bg-[#1a1d23]"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-[#1c1d1f] dark:text-white">
                      {skill.name}
                    </h3>
                    <p className="mt-0.5 font-mono text-[11px] text-[#6c6e75] dark:text-[#8d919a]">
                      {skill.folder}
                    </p>
                    <p className="mt-1.5 max-w-2xl text-xs text-[#55575c] dark:text-[#a0a3ab]">
                      {skill.summary}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedSkillId(expanded ? null : skill.id)}
                      className="rounded-md border border-[#d6d3c9] px-3 py-1.5 text-xs font-medium text-[#44464b] hover:bg-[#f0eee8] dark:border-[#343944] dark:text-[#b4b7bf] dark:hover:bg-[#252931]"
                    >
                      {expanded ? 'Hide SKILL.md' : 'Inspect SKILL.md'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSkill(skill.id)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                        skill.enabled
                          ? 'border-[#1c1d1f] bg-[#1c1d1f] text-white dark:border-white dark:bg-white dark:text-[#121417]'
                          : 'border-[#d6d3c9] text-[#55575c] dark:border-[#343944] dark:text-[#8d919a]'
                      }`}
                    >
                      {skill.enabled ? 'Active' : 'Off'}
                    </button>
                  </div>
                </div>
                {expanded && (
                  <pre className="mt-3 overflow-x-auto rounded-lg border border-[#e2e0d8] bg-[#faf9f6] p-3.5 font-mono text-[11px] leading-relaxed text-[#2c2e33] dark:border-[#2a2e38] dark:bg-[#131519] dark:text-[#c7cad1]">
                    {skill.content}
                  </pre>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <Modal
        open={installOpen}
        onClose={() => setInstallOpen(false)}
        title="Install external plugin"
        description="Paste a plugin.json manifest or pin a public GitHub repo to a commit SHA. Nothing runs during install."
        maxWidth="xl"
      >
        <div className="space-y-4">
          <div className="flex gap-1 rounded-lg border border-[#dfddd5] bg-[#f0eee8] p-1 w-fit dark:border-[#2a2e38] dark:bg-[#131519]">
            <button
              type="button"
              onClick={() => setSourceMode('manifest')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                sourceMode === 'manifest'
                  ? 'bg-white text-[#1c1d1f] shadow-xs dark:bg-[#252931] dark:text-white'
                  : 'text-[#55575c] dark:text-[#8d919a]'
              }`}
            >
              plugin.json / MCP config
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('github')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                sourceMode === 'github'
                  ? 'bg-white text-[#1c1d1f] shadow-xs dark:bg-[#252931] dark:text-white'
                  : 'text-[#55575c] dark:text-[#8d919a]'
              }`}
            >
              Public GitHub repo
            </button>
          </div>

          <form onSubmit={handleValidate} className="space-y-3">
            {sourceMode === 'github' && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="plg-repo" className="block text-xs font-medium text-[#44464b] dark:text-[#b4b7bf]">
                    GitHub URL
                  </label>
                  <input
                    id="plg-repo"
                    type="url"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-[#faf9f6] px-3 py-2 font-mono text-xs dark:border-[#343944] dark:bg-[#131519] dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="plg-sha" className="block text-xs font-medium text-[#44464b] dark:text-[#b4b7bf]">
                    Pinned commit SHA
                  </label>
                  <input
                    id="plg-sha"
                    type="text"
                    value={commitSha}
                    onChange={(e) => setCommitSha(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-[#faf9f6] px-3 py-2 font-mono text-xs dark:border-[#343944] dark:bg-[#131519] dark:text-white"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="plg-json" className="block text-xs font-medium text-[#44464b] dark:text-[#b4b7bf]">
                plugin.json manifest
              </label>
              <textarea
                id="plg-json"
                rows={9}
                value={manifestText}
                onChange={(e) => setManifestText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-[#faf9f6] p-3 font-mono text-xs text-[#1c1d1f] dark:border-[#343944] dark:bg-[#131519] dark:text-white"
              />
            </div>

            {valErrors.length > 0 && (
              <ul className="space-y-1 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                {valErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            )}

            {valWarnings.length > 0 && (
              <ul className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                {valWarnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            )}

            {pendingManifest && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-[#1c1d1f] dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100">
                <p className="font-semibold">Manifest valid — review before installing disabled:</p>
                <p className="mt-1 font-mono">
                  {pendingManifest.name}@{pendingManifest.version} · {pendingManifest.author} · {pendingManifest.license}
                </p>
                <p className="mt-1 font-mono">Command: {pendingManifest.command}</p>
                <p className="mt-1">
                  Permissions requested: {pendingManifest.permissions.join(', ') || 'None'}
                </p>
                <button
                  type="button"
                  onClick={handleConfirmInstall}
                  className="rupy-btn-primary mt-3 rounded-lg px-4 py-2 text-xs font-semibold"
                >
                  Confirm & Install Disabled
                </button>
              </div>
            )}

            {!pendingManifest && (
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setInstallOpen(false)}
                  className="rounded-lg border border-[#d6d3c9] px-4 py-2 text-xs font-medium text-[#44464b] dark:border-[#343944] dark:text-[#b4b7bf]"
                >
                  Cancel
                </button>
                <button type="submit" className="rupy-btn-primary rounded-lg px-4 py-2 text-xs font-semibold">
                  Validate manifest
                </button>
              </div>
            )}
          </form>
        </div>
      </Modal>
    </div>
  );
}
