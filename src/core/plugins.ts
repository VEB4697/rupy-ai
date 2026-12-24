export interface PluginManifest {
  name: string;
  version: string;
  author: string;
  license: string;
  description: string;
  type: 'skill' | 'mcp';
  command: string;
  permissions: ('read_files' | 'write_files' | 'network')[];
  entryFiles?: string[];
  repository?: string;
}

export interface ManifestValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  manifest?: PluginManifest;
}

const VALID_PERMS = new Set(['read_files', 'write_files', 'network']);
const SHA_REGEX = /^[0-9a-f]{7,40}$/i;
const SEMVER_REGEX = /^\d+\.\d+\.\d+(-[a-zA-Z0-9.-]+)?$/;

/**
 * Blocks path traversal, absolute POSIX/Windows paths, UNC paths, and null bytes.
 */
export function isUnsafePath(rawPath: string): boolean {
  if (!rawPath || typeof rawPath !== 'string') return true;
  if (rawPath.includes('\0')) return true;
  const normalized = rawPath.replace(/\\/g, '/').trim();
  if (!normalized) return true;
  if (normalized.startsWith('/')) return true;
  if (/^[a-zA-Z]:/.test(normalized)) return true; // Windows drive letter e.g. C:\
  if (normalized.startsWith('~')) return true;
  const segments = normalized.split('/');
  return segments.some((seg) => seg === '..');
}

export function isValidCommitSha(sha: string): boolean {
  return SHA_REGEX.test(sha.trim());
}

export function isValidPublicGithubUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.hostname !== 'github.com' && parsed.hostname !== 'www.github.com') {
      return false;
    }
    const parts = parsed.pathname.split('/').filter(Boolean);
    return parts.length >= 2;
  } catch {
    return false;
  }
}

/**
 * Validates external plugin.json strictly according to SPEC-02 Section 3.4.
 * Never executes commands during installation.
 */
export function validatePluginManifest(input: unknown): ManifestValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {
      valid: false,
      errors: ['Manifest must be a valid JSON object.'],
      warnings: [],
    };
  }

  const obj = input as Record<string, unknown>;
  const reqStr = (key: string): string => {
    const val = obj[key];
    if (typeof val !== 'string' || !val.trim()) {
      errors.push(`Missing required string field "${key}".`);
      return '';
    }
    return val.trim();
  };

  const name = reqStr('name');
  const version = reqStr('version');
  const author = reqStr('author');
  const license = reqStr('license');
  const description = reqStr('description');
  const command = reqStr('command');

  if (name && !/^[a-z0-9][a-z0-9._-]{1,62}$/i.test(name)) {
    errors.push('Plugin "name" must be 2–63 letters, numbers, dots, hyphens, or underscores.');
  }
  if (version && !SEMVER_REGEX.test(version)) {
    warnings.push(`Version "${version}" does not follow standard semver (e.g. 1.0.0).`);
  }

  const rawType = obj.type;
  if (rawType !== 'skill' && rawType !== 'mcp') {
    errors.push('Field "type" must be either "skill" or "mcp".');
  }

  const rawPerms = obj.permissions;
  const permissions: PluginManifest['permissions'] = [];
  if (!Array.isArray(rawPerms)) {
    errors.push('Field "permissions" must be an array.');
  } else {
    for (const p of rawPerms) {
      if (typeof p !== 'string' || !VALID_PERMS.has(p)) {
        errors.push(`Unknown permission "${String(p)}". Allowed: read_files, write_files, network.`);
      } else if (!permissions.includes(p as PluginManifest['permissions'][number])) {
        permissions.push(p as PluginManifest['permissions'][number]);
      }
    }
  }

  // Block dangerous shell references or secret-leak commands in command string
  if (command && /\b(GEMINI_API_KEY|SUPABASE_SERVICE_ROLE|RESEND_API_KEY|printenv|env\s*\|)\b/i.test(command)) {
    errors.push('Plugin command references restricted environment secrets and was blocked.');
  }
  if (command && rawType === 'mcp') {
    warnings.push(
      'MCP plugins are external programs that run directly on your PC. A permission list alone is NOT a sandbox.'
    );
  }

  const entryFiles: string[] = [];
  if (obj.entryFiles !== undefined) {
    if (!Array.isArray(obj.entryFiles)) {
      errors.push('Field "entryFiles" must be an array of relative file paths.');
    } else {
      for (const f of obj.entryFiles) {
        if (typeof f !== 'string' || isUnsafePath(f)) {
          errors.push(`Unsafe path rejected in entryFiles: "${String(f)}".`);
        } else {
          entryFiles.push(f.trim());
        }
      }
    }
  }

  const repository =
    typeof obj.repository === 'string' && obj.repository.trim()
      ? obj.repository.trim()
      : undefined;
  if (repository && !isValidPublicGithubUrl(repository)) {
    errors.push('Repository URL must be a valid https://github.com/<owner>/<repo> URL.');
  }

  if (errors.length > 0) {
    return { valid: false, errors, warnings };
  }

  return {
    valid: true,
    errors: [],
    warnings,
    manifest: {
      name,
      version,
      author,
      license,
      description,
      type: rawType as 'skill' | 'mcp',
      command,
      permissions,
      entryFiles,
      repository,
    },
  };
}

export const SAMPLE_PLUGIN_MANIFEST: PluginManifest = {
  name: 'bom-csv-checker',
  version: '1.0.0',
  author: 'Rupy.AI Contributors',
  license: 'AGPL-3.0',
  description: 'Checks exported CSV bills of materials for duplicate SKUs, missing storage bins, and 3.3V/5V logic mismatches.',
  type: 'skill',
  command: 'skill://skills/bom-csv-checker/SKILL.md',
  permissions: ['read_files'],
  entryFiles: ['plugin.json', 'SKILL.md'],
  repository: 'https://github.com/rupy-ai/sample-bom-csv-checker',
};
