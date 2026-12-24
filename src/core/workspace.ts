export const WORKSPACE_FOLDERS = [
  'mechanical/cad',
  'mechanical/step',
  'mechanical/stl',
  'mechanical/dxf',
  'mechanical/drawings',
  'mechanical/print',
  'electronics/schematic',
  'electronics/pcb',
  'electronics/gerber',
  'electronics/wiring',
  'electronics/bom',
  'firmware',
  'software',
  'docs/datasheets',
  'docs/images',
  'docs/invoices',
  'tests',
] as const;

export const WORKSPACE_ROOT_FILES = [
  'rupy.json',
  'CHANGELOG.md',
  '.gitignore',
  '.gitattributes',
] as const;

export const GITHUB_FREE_LFS_BYTES = 10 * 1024 * 1024 * 1024; // 10 GiB

export interface RepoPreviewItem {
  path: string;
  kind: 'folder' | 'file';
  exists: boolean;
  action: 'keep' | 'create';
  note?: string;
}

export interface LfsSizeReport {
  totalBytes: number;
  limitBytes: number;
  percentOfLimit: number;
  level: 'ok' | 'warning' | 'critical';
  message: string;
}

export type SemverBump = 'patch' | 'minor' | 'major';

export type FirmwareFramework = 'platformio' | 'arduino' | 'unknown';

export interface FirmwareDetection {
  framework: FirmwareFramework;
  configFile: string | null;
  entryFile: string | null;
  suggestedBoard: string;
  buildCommand: string;
  uploadCommand: string;
  installSteps: string[];
}

export function previewMissingWorkspaceItems(existingPaths: string[]): RepoPreviewItem[] {
  const existingSet = new Set(existingPaths.map((p) => p.replace(/\/+$/, '')));
  const items: RepoPreviewItem[] = [];

  for (const file of WORKSPACE_ROOT_FILES) {
    const exists = existingSet.has(file);
    items.push({
      path: file,
      kind: 'file',
      exists,
      action: exists ? 'keep' : 'create',
      note:
        file === '.gitignore'
          ? 'Ignores *.gcode and docs/invoices/ by default'
          : file === '.gitattributes'
            ? 'Tracks CAD, STL, STEP, PDF, and images via Git LFS'
            : file === 'rupy.json'
              ? 'Hardware project manifest & revision registry'
              : 'Semantic version & revision changelog',
    });
  }

  for (const folder of WORKSPACE_FOLDERS) {
    const exists = existingSet.has(folder);
    items.push({
      path: `${folder}/`,
      kind: 'folder',
      exists,
      action: exists ? 'keep' : 'create',
      note:
        folder === 'docs/invoices'
          ? 'Local-only — never committed to Git'
          : folder === 'mechanical/cad'
            ? 'Master parametric source files (exports go to stl/step)'
            : folder === 'mechanical/print'
              ? 'Slicer profiles (G-code ignored by default)'
              : undefined,
    });
  }

  return items;
}

export function buildRupyManifest(input: {
  projectId: string;
  title: string;
  version: string;
  repoUrl?: string;
  firmwareFramework: FirmwareFramework;
  parts: { id: string; name: string; latestRevision: string; masterCad?: string }[];
}): string {
  const manifest = {
    schema: 'rupy.project/v1',
    id: input.projectId,
    name: input.title,
    version: input.version,
    repository: input.repoUrl ?? null,
    firmware: input.firmwareFramework,
    lfsEnabled: true,
    privacy: {
      ignoreInvoices: true,
      ignoreAddresses: true,
      ignoreGcodeByDefault: true,
    },
    sourceOfTruth: 'mechanical/cad/',
    parts: input.parts,
    updatedAt: new Date().toISOString().slice(0, 10),
  };
  return JSON.stringify(manifest, null, 2);
}

export function buildGitignore(): string {
  return [
    '# Rupy.AI safe hardware defaults',
    '# Never commit G-code, invoices, shipping addresses, or secrets',
    '*.gcode',
    '*.gco',
    '*.bgcode',
    'mechanical/print/*.gcode',
    '',
    '# Private procurement records (local only)',
    'docs/invoices/',
    'docs/invoices/**',
    '*invoice*.pdf',
    '*receipt*.pdf',
    '*shipping-address*',
    '',
    '# Environment & IDE caches',
    '.env',
    '.env.local',
    '.pio/',
    'build/',
    'node_modules/',
    '.DS_Store',
    'Thumbs.db',
  ].join('\n');
}

export function buildGitattributes(): string {
  return [
    '# Git LFS tracking for large hardware binaries',
    '# Note: GitHub Free includes 10 GiB storage & 10 GiB/mo bandwidth.',
    '# Each modified binary revision is stored in full.',
    '*.stl filter=lfs diff=lfs merge=lfs -text',
    '*.step filter=lfs diff=lfs merge=lfs -text',
    '*.stp filter=lfs diff=lfs merge=lfs -text',
    '*.f3d filter=lfs diff=lfs merge=lfs -text',
    '*.fcstd filter=lfs diff=lfs merge=lfs -text',
    '*.blend filter=lfs diff=lfs merge=lfs -text',
    '*.pdf filter=lfs diff=lfs merge=lfs -text',
    '*.png filter=lfs diff=lfs merge=lfs -text',
    '*.jpg filter=lfs diff=lfs merge=lfs -text',
    '*.jpeg filter=lfs diff=lfs merge=lfs -text',
    '*.zip filter=lfs diff=lfs merge=lfs -text',
  ].join('\n');
}

export function calculateLfsSizeWarning(
  fileSizesBytes: number[],
  revisionsPerBinary = 1,
): LfsSizeReport {
  const baseBytes = fileSizesBytes.reduce((sum, n) => sum + Math.max(0, Math.round(n)), 0);
  const multiplier = Math.max(1, Math.round(revisionsPerBinary));
  const totalBytes = baseBytes * multiplier;
  const percentOfLimit = Number(((totalBytes / GITHUB_FREE_LFS_BYTES) * 100).toFixed(2));

  if (percentOfLimit >= 80) {
    return {
      totalBytes,
      limitBytes: GITHUB_FREE_LFS_BYTES,
      percentOfLimit,
      level: 'critical',
      message: `Estimated LFS usage is ${formatBytes(totalBytes)} (${percentOfLimit}% of GitHub Free 10 GiB limit). Each changed binary is stored again in full — prune exports or store archives locally.`,
    };
  }
  if (percentOfLimit >= 20) {
    return {
      totalBytes,
      limitBytes: GITHUB_FREE_LFS_BYTES,
      percentOfLimit,
      level: 'warning',
      message: `Estimated LFS usage is ${formatBytes(totalBytes)} (${percentOfLimit}% of GitHub Free 10 GiB quota). Keep master CAD files lean; binary revisions are stored in full.`,
    };
  }
  return {
    totalBytes,
    limitBytes: GITHUB_FREE_LFS_BYTES,
    percentOfLimit,
    level: 'ok',
    message: `Estimated LFS usage is ${formatBytes(totalBytes)} (${percentOfLimit}% of GitHub Free 10 GiB storage/bandwidth).`,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GiB`;
}

export function bumpSemver(current: string, bump: SemverBump): string {
  const cleaned = current.trim().replace(/^v/i, '');
  const match = cleaned.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!match) return '0.1.0';
  let major = Number(match[1]);
  let minor = Number(match[2]);
  let patch = Number(match[3]);
  if (bump === 'major') {
    major += 1;
    minor = 0;
    patch = 0;
  } else if (bump === 'minor') {
    minor += 1;
    patch = 0;
  } else {
    patch += 1;
  }
  return `v${major}.${minor}.${patch}`;
}

export function formatChangelogMarkdown(
  title: string,
  entries: { version: string; date: string; summary: string; author: string }[],
): string {
  const lines = [`# Changelog — ${title}`, ''];
  for (const e of entries) {
    lines.push(`## ${e.version} — ${e.date}`, `- ${e.summary} (${e.author})`, '');
  }
  return lines.join('\n').trim() + '\n';
}

export function detectFirmwareProject(files: string[]): FirmwareDetection {
  const lower = files.map((f) => f.replace(/\\/g, '/').toLowerCase());
  const pioFile = files.find((f) => f.toLowerCase().endsWith('platformio.ini'));
  if (pioFile) {
    return {
      framework: 'platformio',
      configFile: pioFile,
      entryFile: files.find((f) => /src\/main\.(cpp|c|ino)$/i.test(f)) ?? 'firmware/src/main.cpp',
      suggestedBoard: 'esp32-s3-devkitc-1',
      buildCommand: 'pio run -d firmware',
      uploadCommand: 'pio run -d firmware -t upload --upload-port <PORT>',
      installSteps: [
        'Install Python 3.11+ and PlatformIO Core: pip install platformio',
        'Verify installation: pio --version',
        'Open firmware/ in VS Code with the PlatformIO IDE extension.',
        'List connected boards & ports: pio device list',
      ],
    };
  }

  const inoFile = files.find((f, idx) => lower[idx].endsWith('.ino'));
  if (inoFile) {
    return {
      framework: 'arduino',
      configFile: null,
      entryFile: inoFile,
      suggestedBoard: 'esp32:esp32:esp32s3',
      buildCommand: `arduino-cli compile --fqbn esp32:esp32:esp32s3 ${inoFile}`,
      uploadCommand: `arduino-cli upload -p <PORT> --fqbn esp32:esp32:esp32s3 ${inoFile}`,
      installSteps: [
        'Install Arduino CLI or Arduino IDE 2.x from arduino.cc.',
        'Add ESP32 board index and run: arduino-cli core install esp32:esp32',
        'List connected boards: arduino-cli board list',
      ],
    };
  }

  return {
    framework: 'unknown',
    configFile: null,
    entryFile: null,
    suggestedBoard: 'esp32-s3-devkitc-1',
    buildCommand: 'pio run -d firmware',
    uploadCommand: 'pio run -d firmware -t upload --upload-port <PORT>',
    installSteps: [
      'Choose a starter template (PlatformIO or Arduino sketch) below.',
      'Install PlatformIO Core or Arduino CLI locally to compile and flash.',
    ],
  };
}

export function generatePlatformIoIni(board = 'esp32-s3-devkitc-1'): string {
  return `[env:${board}]
platform = espressif32
board = ${board}
framework = arduino
monitor_speed = 115200
build_flags =
  -DARDUINO_USB_CDC_ON_BOOT=1
lib_deps =
  adafruit/Adafruit BME280 Library@^2.2.4
`;
}

export function generateArduinoSketch(projectTitle: string): string {
  return `// ${projectTitle} — Starter Firmware Sketch (non-destructive template)
#include <Arduino.h>

constexpr int STATUS_LED_PIN = 2;

void setup() {
  Serial.begin(115200);
  pinMode(STATUS_LED_PIN, OUTPUT);
  delay(200);
  Serial.println("Boot OK: ${projectTitle.replace(/"/g, "'")}");
}

void loop() {
  digitalWrite(STATUS_LED_PIN, HIGH);
  delay(250);
  digitalWrite(STATUS_LED_PIN, LOW);
  delay(750);
}
`;
}

export function computeSimpleHash(content: string): string {
  // Deterministic non-cryptographic fingerprint for local revision tracking (UI display/diffing)
  let h1 = 0xdeadbeef ^ content.length;
  let h2 = 0x41c6ce57 ^ content.length;
  for (let i = 0; i < content.length; i++) {
    const ch = content.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return ((h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0')).slice(0, 12);
}
