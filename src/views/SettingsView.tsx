import { useState } from 'react';
import { Download, Moon, RotateCcw, Sun, Trash2 } from 'lucide-react';
import type { WorkspaceSettings, WorkspaceState } from '../types/domain';
import { paiseToRupeesInput, rupeesToPaise } from '../core/money';
import { Modal } from '../components/Modal';

interface SettingsViewProps {
  state: WorkspaceState;
  onUpdateSettings: (patch: Partial<WorkspaceSettings>) => void;
  onResetDemo: () => void;
  onDeleteAll: () => void;
}

export function SettingsView({
  state,
  onUpdateSettings,
  onResetDemo,
  onDeleteAll,
}: SettingsViewProps) {
  const [allowance, setAllowance] = useState(
    paiseToRupeesInput(state.settings.defaultMonthlyAllowancePaise)
  );
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [notice, setNotice] = useState('');

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rupy-ai-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setNotice('Exported full workspace backup JSON.');
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1c1d1f] dark:text-white">
          Settings
        </h1>
        <p className="mt-1 text-xs text-[#55575c] dark:text-[#a0a3ab]">
          Preferences, currency display, local data export, and privacy controls.
        </p>
      </div>

      {notice && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          {notice}
        </p>
      )}

      {/* Appearance & Defaults */}
      <section className="space-y-4 rounded-xl border border-[#dfddd5] bg-white p-6 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
        <h2 className="text-base font-semibold text-[#1c1d1f] dark:text-white">
          Appearance & defaults
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#eceae2] pb-4 dark:border-[#252931]">
          <div>
            <p className="text-sm font-medium text-[#1c1d1f] dark:text-white">Theme</p>
            <p className="text-xs text-[#55575c] dark:text-[#a0a3ab]">
              Switch between light and dark workbench surfaces.
            </p>
          </div>
          <div className="flex items-center gap-0.5 rounded-lg border border-[#dfddd5] bg-[#eae7df]/70 p-0.5 dark:border-[#2a2e38] dark:bg-[#121417]">
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'light' })}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                state.settings.theme === 'light'
                  ? 'bg-white text-[#1c1d1f] shadow-xs'
                  : 'text-[#6c6e75] dark:text-[#8d919a]'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'dark' })}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                state.settings.theme === 'dark'
                  ? 'bg-[#252931] text-white shadow-xs'
                  : 'text-[#6c6e75] dark:text-[#8d919a]'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>Dark</span>
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="set-currency" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
              Display currency
            </label>
            <select
              id="set-currency"
              value={state.settings.currency}
              onChange={(e) =>
                onUpdateSettings({
                  currency: e.target.value as WorkspaceSettings['currency'],
                })
              }
              className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
            >
              <option value="INR">INR (₹ · Indian numbering)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
            </select>
          </div>

          <div>
            <label htmlFor="set-allowance" className="block text-xs font-medium text-[#3b3d42] dark:text-[#c7cad1]">
              Default monthly allowance
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="set-allowance"
                type="number"
                min="0"
                step="100"
                value={allowance}
                onChange={(e) => setAllowance(e.target.value)}
                className="w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#1c1d1f] focus:border-[#a34923] focus:outline-none dark:border-[#2d323c] dark:bg-[#121417] dark:text-white"
              />
              <button
                type="button"
                onClick={() => {
                  onUpdateSettings({
                    defaultMonthlyAllowancePaise: Math.max(0, rupeesToPaise(allowance)),
                  });
                  setNotice('Saved default monthly allowance.');
                }}
                className="rounded-lg border border-[#d6d3c9] px-3.5 text-xs font-medium text-[#3b3d42] hover:bg-[#f0eee8] dark:border-[#2d323c] dark:text-[#d0d2d7] dark:hover:bg-[#252931]"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Zero-Cost Free-Tier Limits (SPEC-02 §2 / docs/COSTS.md) */}
      <section className="rounded-xl border border-[#dfddd5] bg-white p-6 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
        <h2 className="text-base font-semibold text-[#1c1d1f] dark:text-white">
          Zero-cost service limits
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[#55575c] dark:text-[#a0a3ab]">
          Rupy.AI runs offline with no account or card required. Optional cloud features stay within
          free-tier limits below.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#eceae2] font-medium text-[#6c6e75] dark:border-[#252931] dark:text-[#8d919a]">
              <tr>
                <th className="py-2 pr-4">Need</th>
                <th className="py-2 pr-4">Service</th>
                <th className="py-2">Free limit / catch</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eceae2] text-[#44464b] dark:divide-[#252931] dark:text-[#b4b7bf]">
              <tr><td className="py-2 pr-4 font-medium text-[#1c1d1f] dark:text-white">Backend</td><td className="py-2 pr-4 font-mono">Supabase free</td><td className="py-2">500 MB database · may pause when inactive</td></tr>
              <tr><td className="py-2 pr-4 font-medium text-[#1c1d1f] dark:text-white">OTP email</td><td className="py-2 pr-4 font-mono">Resend free</td><td className="py-2">100 emails/day · 3,000/month</td></tr>
              <tr><td className="py-2 pr-4 font-medium text-[#1c1d1f] dark:text-white">DNS & bot check</td><td className="py-2 pr-4 font-mono">Cloudflare + Turnstile</td><td className="py-2">Free tier · needs a domain</td></tr>
              <tr><td className="py-2 pr-4 font-medium text-[#1c1d1f] dark:text-white">Web hosting</td><td className="py-2 pr-4 font-mono">Cloudflare Pages</td><td className="py-2">Free tier</td></tr>
              <tr><td className="py-2 pr-4 font-medium text-[#1c1d1f] dark:text-white">Domain</td><td className="py-2 pr-4 font-mono">GitHub Student Pack</td><td className="py-2">Free first year only, then renewal fee</td></tr>
              <tr><td className="py-2 pr-4 font-medium text-[#1c1d1f] dark:text-white">Local AI</td><td className="py-2 pr-4 font-mono">llama.cpp sidecar</td><td className="py-2">Runs on user PC (no cloud cost)</td></tr>
            </tbody>
          </table>
        </div>
        <p className="mt-3 font-mono text-[11px] text-[#6c6e75] dark:text-[#8d919a]">
          License: AGPL-3.0 · Plain deterministic math for money, stock, and dates.
        </p>
      </section>

      {/* Data Ownership Controls */}
      <section className="rounded-xl border border-[#dfddd5] bg-white p-6 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
        <h2 className="text-base font-semibold text-[#1c1d1f] dark:text-white">
          Export & delete my data
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[#55575c] dark:text-[#a0a3ab]">
          Download a complete JSON backup of your local workspace, restore the sample maker data, or clear everything stored in this browser.
        </p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 rounded-lg border border-[#d6d3c9] px-3.5 py-2 text-xs font-medium text-[#3b3d42] hover:bg-[#f0eee8] dark:border-[#2d323c] dark:text-[#d0d2d7] dark:hover:bg-[#252931]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export JSON backup</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onResetDemo();
              setNotice('Restored sample maker workspace.');
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-[#d6d3c9] px-3.5 py-2 text-xs font-medium text-[#3b3d42] hover:bg-[#f0eee8] dark:border-[#2d323c] dark:text-[#d0d2d7] dark:hover:bg-[#252931]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restore sample data</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete my data</span>
          </button>
        </div>
      </section>

      <Modal
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        title="Delete all local workspace data?"
        description="This clears all parts, projects, shopping list items, progress notes, reminders, and library notes from this browser."
        maxWidth="md"
      >
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(false)}
            className="rounded-lg border border-[#d6d3c9] px-4 py-2 text-xs font-medium text-[#3b3d42] hover:bg-[#f0eee8] dark:border-[#2d323c] dark:text-[#d0d2d7] dark:hover:bg-[#252931]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onDeleteAll();
              setConfirmDeleteOpen(false);
              setNotice('All local workspace data deleted.');
            }}
            className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
          >
            Yes, delete everything
          </button>
        </div>
      </Modal>
    </div>
  );
}
