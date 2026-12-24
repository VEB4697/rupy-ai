export type IssueStage =
  | 'reported'
  | 'diagnosed'
  | 'new_revision'
  | 'reprinting'
  | 'verified'
  | 'closed';

export type IssueSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface HardwareIssue {
  id: string;
  projectId: string;
  partName: string;
  revisionLabel: string;
  designedValue: string;
  measuredValue: string;
  symptom: string;
  rootCause: string;
  fix: string;
  severity: IssueSeverity;
  stage: IssueStage;
  photoDataUrl?: string;
  linkedNewRevision?: string;
  linkedPrintJobId?: string;
  material?: string;
  printer?: string;
  partType?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LessonEntry {
  id: string;
  sourceIssueId?: string;
  title: string;
  rule: string;
  tags: string[]; // material, printer, part type, component
  createdAt: string;
}

export interface ParametricEditCheck {
  allowed: boolean;
  format: 'openscad' | 'cadquery' | 'freecad' | 'binary_mesh' | 'unsupported';
  message: string;
}

export interface UnifiedDiffLine {
  kind: 'context' | 'removed' | 'added';
  lineNumberOld?: number;
  lineNumberNew?: number;
  text: string;
}

const STAGE_ORDER: IssueStage[] = [
  'reported',
  'diagnosed',
  'new_revision',
  'reprinting',
  'verified',
  'closed',
];

export function getNextIssueStage(current: IssueStage): IssueStage | null {
  const idx = STAGE_ORDER.indexOf(current);
  if (idx < 0 || idx >= STAGE_ORDER.length - 1) return null;
  return STAGE_ORDER[idx + 1];
}

export function validateParametricSource(filename: string): ParametricEditCheck {
  const lower = filename.trim().toLowerCase();
  if (lower.endsWith('.scad')) {
    return {
      allowed: true,
      format: 'openscad',
      message: 'OpenSCAD source file — safe for proposed parameter diff review (never auto-overwrites).',
    };
  }
  if (lower.endsWith('.py') && (lower.includes('cad') || lower.includes('bracket') || lower.includes('freecad') || lower.includes('cq'))) {
    return {
      allowed: true,
      format: 'cadquery',
      message: 'Parametric Python CAD script — safe for proposed diff review.',
    };
  }
  if (lower.endsWith('.fcmacro')) {
    return {
      allowed: true,
      format: 'freecad',
      message: 'FreeCAD macro source — safe for proposed diff review.',
    };
  }
  if (lower.endsWith('.stl') || lower.endsWith('.step') || lower.endsWith('.stp') || lower.endsWith('.3mf') || lower.endsWith('.obj')) {
    return {
      allowed: false,
      format: 'binary_mesh',
      message: 'Binary/export mesh (.stl/.step) cannot be safely edited by AI. Edit the master parametric CAD source instead or create a manual CAD task.',
    };
  }
  return {
    allowed: false,
    format: 'unsupported',
    message: 'Only parametric source files (.scad, CadQuery .py, .fcmacro) accept AI diff proposals. Create a manual CAD task for other formats.',
  };
}

export function computeUnifiedDiff(oldSource: string, newSource: string): UnifiedDiffLine[] {
  const oldLines = oldSource.split(/\r?\n/);
  const newLines = newSource.split(/\r?\n/);
  const result: UnifiedDiffLine[] = [];
  const maxLen = Math.max(oldLines.length, newLines.length);

  for (let i = 0; i < maxLen; i++) {
    const a = oldLines[i];
    const b = newLines[i];
    if (a === b) {
      if (a !== undefined) {
        result.push({ kind: 'context', lineNumberOld: i + 1, lineNumberNew: i + 1, text: a });
      }
    } else {
      if (a !== undefined) {
        result.push({ kind: 'removed', lineNumberOld: i + 1, text: a });
      }
      if (b !== undefined) {
        result.push({ kind: 'added', lineNumberNew: i + 1, text: b });
      }
    }
  }
  return result;
}

export function proposeBoreClearanceDiff(
  source: string,
  oldDiameterMm: number,
  newDiameterMm: number,
): { proposedSource: string; diff: UnifiedDiffLine[]; testCouponAdvice: string } {
  const escapedOld = oldDiameterMm.toFixed(1).replace('.', '\\.');
  const re = new RegExp(`(shaft_bore_mm\\s*=\\s*)(?:${escapedOld}|${Math.round(oldDiameterMm)})\\b`);
  let proposedSource = source;
  if (re.test(source)) {
    proposedSource = source.replace(re, `$1${newDiameterMm.toFixed(1)}`);
  } else {
    proposedSource = source.replace(
      /(bore[A-Za-z_]*\s*=\s*)(\d+(?:\.\d+)?)/i,
      `$1${newDiameterMm.toFixed(1)}`,
    );
  }
  return {
    proposedSource,
    diff: computeUnifiedDiff(source, proposedSource),
    testCouponAdvice: `Print the 18×18×4 mm tolerance test coupon (${newDiameterMm.toFixed(1)} mm bore, ~10 min, 2g) first to verify fit before committing a full bracket print.`,
  };
}

export function matchLessonsForContext(
  lessons: LessonEntry[],
  contextTags: string[],
): LessonEntry[] {
  const normalizedContext = contextTags.map((t) => t.trim().toLowerCase()).filter(Boolean);
  if (normalizedContext.length === 0) return [];
  return lessons.filter((lesson) =>
    lesson.tags.some((tag) => {
      const lt = tag.trim().toLowerCase();
      return normalizedContext.some((ct) => ct === lt || ct.includes(lt) || lt.includes(ct));
    }),
  );
}
