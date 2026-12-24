export const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB
export const PROFILE_PHOTO_SIZE_PX = 512;

export function validateUsername(raw: string): { ok: boolean; normalized: string; error?: string } {
  const normalized = raw.trim().toLowerCase();
  if (normalized.length < 3 || normalized.length > 24) {
    return {
      ok: false,
      normalized,
      error: 'Username must be between 3 and 24 characters.',
    };
  }
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(normalized)) {
    return {
      ok: false,
      normalized,
      error: 'Username can only use lowercase letters, numbers, hyphens, and underscores.',
    };
  }
  return { ok: true, normalized };
}

export function validatePhotoFileMeta(file: {
  type: string;
  size: number;
  name?: string;
}): { ok: boolean; error?: string } {
  if (!(ALLOWED_PHOTO_TYPES as readonly string[]).includes(file.type)) {
    return {
      ok: false,
      error: 'Unsupported file type. Upload a JPG, PNG, or WebP image.',
    };
  }
  if (file.size <= 0) {
    return { ok: false, error: 'Selected image file is empty.' };
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return {
      ok: false,
      error: 'Image exceeds the 2 MB limit. Choose a smaller photo.',
    };
  }
  return { ok: true };
}

/**
 * Resizes and center-crops an image to 512x512 on an HTML canvas.
 * Re-encoding through canvas automatically strips all EXIF metadata (including GPS location).
 */
export async function cropResizeAndStripExif(
  file: File,
  targetSize = PROFILE_PHOTO_SIZE_PX
): Promise<string> {
  const metaCheck = validatePhotoFileMeta(file);
  if (!metaCheck.ok) {
    throw new Error(metaCheck.error ?? 'Invalid photo.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = bitmapUrl;
    });

    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = Math.max(0, Math.floor((img.naturalWidth - side) / 2));
    const sy = Math.max(0, Math.floor((img.naturalHeight - side) / 2));

    const canvas = document.createElement('canvas');
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser canvas unavailable for image processing.');
    }
    ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);

    // Output clean WebP (fallback to JPEG if unsupported) — zero EXIF segments preserved.
    const webp = canvas.toDataURL('image/webp', 0.88);
    if (webp.startsWith('data:image/webp')) return webp;
    return canvas.toDataURL('image/jpeg', 0.88);
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function canConfirmAccountDeletion(params: {
  typedConfirmation: string;
  hasUnresolvedSharedProjects: boolean;
  sharedProjectAction?: 'transfer' | 'delete_all';
}): { ok: boolean; error?: string } {
  if (params.hasUnresolvedSharedProjects && !params.sharedProjectAction) {
    return {
      ok: false,
      error: 'Choose whether to transfer or delete shared projects before removing your account.',
    };
  }
  if (params.typedConfirmation.trim() !== 'DELETE') {
    return {
      ok: false,
      error: 'Type DELETE in capital letters to confirm.',
    };
  }
  return { ok: true };
}

export const FREE_TIER_LIMITS = [
  { need: 'Backend (Auth, DB, Storage)', service: 'Supabase free', limit: '500 MB database · pauses after 7 days low activity' },
  { need: 'OTP email delivery', service: 'Resend free', limit: '100 emails/day · 3,000 emails/month' },
  { need: 'DNS, TLS, bot protection', service: 'Cloudflare free + Turnstile', limit: 'Free plan · requires a domain' },
  { need: 'Web hosting', service: 'Cloudflare Pages', limit: 'Free tier' },
  { need: 'Domain', service: 'GitHub Student Developer Pack', limit: 'Free first year only, then renewal fee' },
  { need: 'Local AI model', service: 'User PC (llama.cpp)', limit: 'Zero cloud cost' },
];
