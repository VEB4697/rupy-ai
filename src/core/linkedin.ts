export type LinkedInPostStyle = 'short' | 'story' | 'technical';

export interface LinkedInDraftInput {
  projectTitle: string;
  goal: string;
  repoUrl?: string;
  stack: string[];
  latestMilestoneDone?: string;
  mistakeAndFix?: { part: string; issue: string; fix: string };
  teamCredits?: string[];
  photos: { id: string; label: string; url: string }[];
  includeRepoLink: boolean;
  includeTeamCredits: boolean;
  style: LinkedInPostStyle;
}

export interface LinkedInDraftOutput {
  text: string;
  selectedPhotos: { id: string; label: string; url: string }[];
  omittedSafetyNotice: string;
  characterCount: number;
}

export interface LinkedInConnectionState {
  configured: boolean;
  connected: boolean;
  expiresAtIso?: string;
}

const MAX_PHOTOS = 5;

export function composeLinkedInPost(input: LinkedInDraftInput): LinkedInDraftOutput {
  const selectedPhotos = input.photos.slice(0, MAX_PHOTOS);
  const stackText = input.stack.slice(0, 6).join(' · ') || 'Embedded hardware';
  const creditsLine =
    input.includeTeamCredits && input.teamCredits && input.teamCredits.length > 0
      ? `Built with ${input.teamCredits.join(', ')}.`
      : '';
  const repoLine =
    input.includeRepoLink && input.repoUrl ? `Repo: ${input.repoUrl}` : '';

  const mistake = input.mistakeAndFix
    ? {
        part: input.mistakeAndFix.part.trim(),
        issue: input.mistakeAndFix.issue.trim().replace(/\.+$/, ''),
        fix: input.mistakeAndFix.fix.trim().replace(/\.+$/, ''),
      }
    : undefined;
  let body = '';

  if (input.style === 'short') {
    body = [
      `Building ${input.projectTitle}: ${input.goal}`,
      '',
      `Stack: ${stackText}`,
      mistake ? `Lesson learned: ${mistake.part} — ${mistake.issue}. Fix: ${mistake.fix}.` : '',
      input.latestMilestoneDone ? `Latest result: ${input.latestMilestoneDone}` : '',
      creditsLine,
      repoLine,
      '',
      '#Hardware #Engineering #Robotics #OpenSource',
    ]
      .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
      .join('\n')
      .trim();
  } else if (input.style === 'story') {
    body = [
      `Here is what I learned building ${input.projectTitle}.`,
      '',
      `The goal was straightforward: ${input.goal}`,
      '',
      input.latestMilestoneDone
        ? `What is working right now: ${input.latestMilestoneDone}`
        : 'Progress is tracked revision by revision inside a structured hardware repo.',
      '',
      mistake
        ? `One real setback along the way: on ${mistake.part}, ${mistake.issue.toLowerCase()}. Instead of guessing, I updated the parametric source, kept the revision history intact, and applied this fix: ${mistake.fix}.`
        : 'Testing small calibration parts early saved hours of rework.',
      '',
      `Tools and stack: ${stackText}.`,
      creditsLine,
      repoLine,
      '',
      'Always happy to swap build notes with other makers.',
      '#BuildInPublic #Maker #HardwareEngineering',
    ]
      .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
      .join('\n')
      .trim();
  } else {
    body = [
      `${input.projectTitle} — Engineering Build Note`,
      '',
      `Objective: ${input.goal}`,
      `Stack: ${stackText}`,
      '',
      'Build & verification:',
      input.latestMilestoneDone ? `- Result: ${input.latestMilestoneDone}` : '- Hardware and firmware kept in one structured repo with LFS tracking.',
      mistake ? `- Issue/Fix (${mistake.part}): ${mistake.issue} → ${mistake.fix}` : '- Master parametric CAD separated from exported STL/STEP revisions.',
      '- Raw slicer G-code and private local files kept out of Git via .gitignore.',
      '',
      creditsLine,
      repoLine,
      '',
      '#Robotics #EmbeddedSystems #CAD #PlatformIO #OpenHardware',
    ]
      .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
      .join('\n')
      .trim();
  }

  return {
    text: body,
    selectedPhotos,
    omittedSafetyNotice:
      'Costs, invoices, shipping addresses, and private bench notes are automatically excluded from this draft.',
    characterCount: body.length,
  };
}

export function checkLinkedInPublishReadiness(
  conn: LinkedInConnectionState,
  nowMs = Date.now(),
): { canAutoPublish: boolean; reason: string } {
  if (!conn.configured) {
    return {
      canAutoPublish: false,
      reason: 'LinkedIn OAuth (openid profile w_member_social) is not configured yet. Use Copy Post + Download Images fallback.',
    };
  }
  if (!conn.connected) {
    return {
      canAutoPublish: false,
      reason: 'Connect your LinkedIn account first. Tokens expire every 60 days and require manual reconnect.',
    };
  }
  if (conn.expiresAtIso) {
    const exp = Date.parse(conn.expiresAtIso);
    if (!Number.isNaN(exp) && exp <= nowMs) {
      return {
        canAutoPublish: false,
        reason: 'LinkedIn access token expired (60-day limit). Reconnect before publishing.',
      };
    }
  }
  return {
    canAutoPublish: true,
    reason: 'Ready to publish manually after you review and confirm this exact post.',
  };
}
