import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Camera,
  Download,
  LogOut,
  ShieldAlert,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type { UserProfile, WorkspaceSettings, WorkspaceState } from '../types/domain';
import {
  canConfirmAccountDeletion,
  cropResizeAndStripExif,
  validateUsername,
} from '../core/profile';
import { paiseToRupeesInput, rupeesToPaise } from '../core/money';
import { Modal } from '../components/Modal';

interface ProfileViewProps {
  state: WorkspaceState;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onUpdateSettings: (patch: Partial<WorkspaceSettings>) => void;
  onResolveSharedProjects: (action: 'transfer' | 'delete_all') => void;
  onDeleteAllLocalData: () => void;
}

export function ProfileView({
  state,
  onUpdateProfile,
  onUpdateSettings,
  onResolveSharedProjects,
  onDeleteAllLocalData,
}: ProfileViewProps) {
  const { profile } = state;
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio);
  const [organization, setOrganization] = useState(profile.organization);
  const [skillsText, setSkillsText] = useState(profile.skills.join(', '));
  const [interestsText, setInterestsText] = useState(profile.interests.join(', '));
  const [location, setLocation] = useState(profile.location);
  const [allowanceInput, setAllowanceInput] = useState(
    paiseToRupeesInput(state.settings.defaultMonthlyAllowancePaise)
  );
  const [formMsg, setFormMsg] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [photoNotice, setPhotoNotice] = useState('');
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Account deletion modal
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [sharedChoice, setSharedChoice] = useState<'transfer' | 'delete_all' | undefined>(
    undefined
  );
  const [deleteText, setDeleteText] = useState('');
  const [eraseLocal, setEraseLocal] = useState(true);
  const [deleteError, setDeleteError] = useState('');
  const [deleteDone, setDeleteDone] = useState('');

  const sharedProjects = state.projects.filter(
    (p) => p.sharedWith && p.sharedWith.length > 0
  );

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    const uCheck = validateUsername(username);
    if (!uCheck.ok) {
      setFormMsg(uCheck.error ?? 'Invalid username.');
      return;
    }
    onUpdateProfile({
      displayName: displayName.trim() || 'Maker',
      username: uCheck.normalized,
      bio: bio.trim(),
      organization: organization.trim(),
      skills: skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      interests: interestsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      location: location.trim(),
    });
    onUpdateSettings({
      defaultMonthlyAllowancePaise: Math.max(0, rupeesToPaise(allowanceInput)),
    });
    setUsername(uCheck.normalized);
    setFormMsg('Profile saved locally.');
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setPhotoError('');
    setPhotoNotice('');
    if (!file) return;
    try {
      const cleanDataUrl = await cropResizeAndStripExif(file, 512);
      onUpdateProfile({ photoDataUrl: cleanDataUrl });
      setPhotoNotice('Photo cropped to 512×512 with EXIF metadata stripped.');
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Photo rejected.');
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rupy-account-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleDeleteSubmit = (e: FormEvent) => {
    e.preventDefault();
    const check = canConfirmAccountDeletion({
      typedConfirmation: deleteText,
      hasUnresolvedSharedProjects: sharedProjects.length > 0,
      sharedProjectAction: sharedChoice,
    });
    if (!check.ok) {
      setDeleteError(check.error ?? 'Check confirmation details.');
      return;
    }
    if (sharedProjects.length > 0 && sharedChoice) {
      onResolveSharedProjects(sharedChoice);
    }
    if (eraseLocal) {
      onDeleteAllLocalData();
    }
    setDeleteOpen(false);
    setDeleteText('');
    setSharedChoice(undefined);
    setDeleteError('');
    setDeleteDone(
      eraseLocal
        ? 'Local profile and workspace data erased. Cloud deletion uses the Supabase Edge Function when signed in.'
        : 'Shared project choice recorded. Local workbench data was kept on this device.'
    );
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1c1d1f] dark:text-white">
            Profile & Account
          </h1>
          <p className="mt-1 text-sm text-[#55575c] dark:text-[#a0a3ab]">
            Offline guest mode is active. An account is only needed for cloud sync and sharing.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d3c9] bg-white px-3.5 py-2 text-xs font-medium text-[#1c1d1f] hover:bg-[#f0eee8] dark:border-[#343944] dark:bg-[#1a1d23] dark:text-white dark:hover:bg-[#252931]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export my data</span>
        </button>
      </div>

      {deleteDone && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
          {deleteDone}
        </div>
      )}

      {/* Photo & Identity */}
      <section className="rounded-xl border border-[#dfddd5] bg-white p-6 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
        <div className="flex flex-wrap items-center gap-5 border-b border-[#eceae2] pb-6 dark:border-[#252931]">
          {profile.photoDataUrl ? (
            <img
              src={profile.photoDataUrl}
              alt={profile.displayName}
              className="h-20 w-20 rounded-xl border border-[#dfddd5] object-cover dark:border-[#343944]"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-xl border border-[#dfddd5] bg-[#f0eee8] text-2xl font-bold text-[#1c1d1f] dark:border-[#343944] dark:bg-[#252931] dark:text-white">
              {(profile.displayName || 'M').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="space-y-2">
            <div>
              <h2 className="text-base font-semibold text-[#1c1d1f] dark:text-white">
                Profile photo
              </h2>
              <p className="text-xs text-[#6c6e75] dark:text-[#8d919a]">
                JPG, PNG, or WebP up to 2 MB. Auto-cropped to 512 px with EXIF location removed.
              </p>
            </div>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoUpload}
              className="hidden"
              aria-label="Upload profile photo"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d3c9] bg-[#faf9f6] px-3 py-1.5 text-xs font-medium text-[#1c1d1f] hover:bg-[#eae7df] dark:border-[#343944] dark:bg-[#131519] dark:text-white dark:hover:bg-[#252931]"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Upload photo</span>
              </button>
              {profile.photoDataUrl && (
                <button
                  type="button"
                  onClick={() => onUpdateProfile({ photoDataUrl: undefined })}
                  className="text-xs font-medium text-[#6c6e75] hover:text-[#1c1d1f] dark:hover:text-white"
                >
                  Remove
                </button>
              )}
            </div>
            {photoError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{photoError}</p>
            )}
            {photoNotice && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {photoNotice}
              </p>
            )}
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pf-name" className="block text-xs font-medium text-[#44464b] dark:text-[#b4b7bf]">
                Display name
              </label>
              <input
                id="pf-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-[#faf9f6] px-3 py-2 text-sm text-[#1c1d1f] dark:border-[#343944] dark:bg-[#131519] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="pf-username" className="block text-xs font-medium text-[#44464b] dark:text-[#b4b7bf]">
                Username (unique)
              </label>
              <input
                id="pf-username"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-[#faf9f6] px-3 py-2 font-mono text-sm text-[#1c1d1f] dark:border-[#343944] dark:bg-[#131519] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="pf-org" className="block text-xs font-medium text-[#44464b] dark:text-[#b4b7bf]">
                College or organisation
              </label>
              <input
                id="pf-org"
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-[#faf9f6] px-3 py-2 text-sm text-[#1c1d1f] dark:border-[#343944] dark:bg-[#131519] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="pf-location" className="block text-xs font-medium text-[#44464b] dark:text-[#b4b7bf]">
                Location (optional)
              </label>
              <input
                id="pf-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-[#faf9f6] px-3 py-2 text-sm text-[#1c1d1f] dark:border-[#343944] dark:bg-[#131519] dark:text-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="pf-bio" className="block text-xs font-medium text-[#44464b] dark:text-[#b4b7bf]">
                Bio
              </label>
              <textarea
                id="pf-bio"
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-[#faf9f6] px-3 py-2 text-sm text-[#1c1d1f] dark:border-[#343944] dark:bg-[#131519] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="pf-skills" className="block text-xs font-medium text-[#44464b] dark:text-[#b4b7bf]">
                Skills (comma separated)
              </label>
              <input
                id="pf-skills"
                type="text"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-[#faf9f6] px-3 py-2 text-sm text-[#1c1d1f] dark:border-[#343944] dark:bg-[#131519] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="pf-interests" className="block text-xs font-medium text-[#44464b] dark:text-[#b4b7bf]">
                Interests (comma separated)
              </label>
              <input
                id="pf-interests"
                type="text"
                value={interestsText}
                onChange={(e) => setInterestsText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-[#faf9f6] px-3 py-2 text-sm text-[#1c1d1f] dark:border-[#343944] dark:bg-[#131519] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="pf-allowance" className="block text-xs font-medium text-[#44464b] dark:text-[#b4b7bf]">
                Monthly project allowance ({state.settings.currency}, private)
              </label>
              <input
                id="pf-allowance"
                type="number"
                min="0"
                step="100"
                value={allowanceInput}
                onChange={(e) => setAllowanceInput(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-[#faf9f6] px-3 py-2 font-mono text-sm tabular-nums text-[#1c1d1f] dark:border-[#343944] dark:bg-[#131519] dark:text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {formMsg}
            </span>
            <button type="submit" className="rupy-btn-primary rounded-lg px-4 py-2 text-xs font-semibold">
              Save profile
            </button>
          </div>
        </form>
      </section>

      {/* Sign-in & Sessions (Offline Guest Mode + Supabase OTP Blueprint) */}
      <section className="rounded-xl border border-[#dfddd5] bg-white p-6 dark:border-[#2a2e38] dark:bg-[#1a1d23]">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <UserCheck className="mt-0.5 h-4 w-4 text-[#a34923] dark:text-[#e08a5a]" />
            <div>
              <h2 className="text-base font-semibold text-[#1c1d1f] dark:text-white">
                Accounts & connected sessions
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#55575c] dark:text-[#a0a3ab]">
                Currently running in offline guest mode ({profile.email}). Cloud email OTP
                sign-in uses Supabase Auth with Resend custom SMTP (6-digit code, 10 min expiry,
                60s resend cooldown, 100 emails/day free limit) and Cloudflare Turnstile.
                No secrets are stored in this browser.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#55575c] whitespace-nowrap shrink-0 dark:text-[#a0a3ab]">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
            <span>Guest</span>
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-[#eceae2] pt-4 text-xs dark:border-[#252931]">
          <button
            type="button"
            disabled
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d3c9] px-3 py-1.5 text-[#787a82] opacity-75 dark:border-[#343944] dark:text-[#8d919a]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign in with email OTP (configure Supabase)</span>
          </button>
        </div>
      </section>

      {/* Account Deletion */}
      <section className="rounded-xl border border-red-200 bg-white p-6 dark:border-red-900/50 dark:bg-[#1a1d23]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-4 w-4 text-red-600 dark:text-red-400" />
            <div>
              <h2 className="text-base font-semibold text-[#1c1d1f] dark:text-white">
                Delete account & data
              </h2>
              <p className="mt-1 text-xs text-[#55575c] dark:text-[#a0a3ab]">
                Shows exactly what will be removed, checks shared projects first, offers export,
                and requires typing DELETE.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setDeleteError('');
              setDeleteOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 whitespace-nowrap shrink-0 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete account</span>
          </button>
        </div>
      </section>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete account & workspace data"
        description="Review each item carefully before confirming. Shared teammates' work is never silently removed."
      >
        <form onSubmit={handleDeleteSubmit} className="space-y-4 text-sm">
          <div className="rounded-lg border border-[#e2e0d8] bg-[#faf9f6] p-3.5 text-xs text-[#44464b] dark:border-[#2a2e38] dark:bg-[#131519] dark:text-[#b4b7bf]">
            <p className="font-semibold text-[#1c1d1f] dark:text-white">What will be removed:</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 tabular-nums">
              <li>Profile, photo, and @{profile.username}</li>
              <li>{state.components.length} parts, {state.documents.length} library documents, {state.reminders.length} reminders</li>
              <li>Cloud deletion requires a fresh email OTP on a live Supabase connection</li>
            </ul>
            <button
              type="button"
              onClick={handleExport}
              className="mt-3 inline-flex items-center gap-1.5 font-semibold text-[#a34923] hover:underline dark:text-[#e08a5a]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export backup before deleting</span>
            </button>
          </div>

          {sharedProjects.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">
                    {sharedProjects.length} shared project(s) detected
                  </p>
                  <p className="mt-0.5">
                    {sharedProjects.map((p) => p.title).join(', ')}
                  </p>
                  <div className="mt-2.5 flex flex-col gap-2">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="radio"
                        name="shared-choice"
                        checked={sharedChoice === 'transfer'}
                        onChange={() => setSharedChoice('transfer')}
                      />
                      <span>Transfer ownership to teammate (keep project)</span>
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="radio"
                        name="shared-choice"
                        checked={sharedChoice === 'delete_all'}
                        onChange={() => setSharedChoice('delete_all')}
                      />
                      <span>Delete shared projects as well</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          <label className="flex items-center gap-2 text-xs text-[#44464b] dark:text-[#b4b7bf]">
            <input
              type="checkbox"
              checked={eraseLocal}
              onChange={(e) => setEraseLocal(e.target.checked)}
              className="rounded border-[#d6d3c9]"
            />
            <span>Also erase local data stored in this browser</span>
          </label>

          <div>
            <label htmlFor="del-confirm" className="block text-xs font-medium text-[#1c1d1f] dark:text-white">
              Type <span className="font-mono font-bold">DELETE</span> to confirm
            </label>
            <input
              id="del-confirm"
              type="text"
              value={deleteText}
              onChange={(e) => setDeleteText(e.target.value)}
              placeholder="DELETE"
              className="mt-1.5 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 font-mono text-sm text-[#1c1d1f] dark:border-[#343944] dark:bg-[#131519] dark:text-white"
            />
          </div>

          {deleteError && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">{deleteError}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDeleteOpen(false)}
              className="rounded-lg border border-[#d6d3c9] px-4 py-2 text-xs font-medium text-[#44464b] dark:border-[#343944] dark:text-[#b4b7bf]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
            >
              Confirm Deletion
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
