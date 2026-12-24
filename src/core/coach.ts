import type { HardwareIssue } from './lessons';

export interface SkillSelfRating {
  skill: string;
  rating: 'learning' | 'comfortable' | 'confident';
  hidden?: boolean;
}

export interface SkillEvidenceItem {
  skill: string;
  category: 'used' | 'improve';
  evidence: { label: string; sourceType: 'project' | 'task' | 'issue'; sourceId: string }[];
  selfRating: 'learning' | 'comfortable' | 'confident';
  practiceTask: string;
  freeResourceTitle: string;
  freeResourceUrl: string;
  note: string;
}

const FREE_RESOURCES: Record<string, { task: string; title: string; url: string }> = {
  '3D Print Tolerances': {
    task: 'Print a 3-hole test coupon (5.8 / 6.0 / 6.2 mm) in your usual filament and log caliper measurements.',
    title: 'Prusa Design Guide for 3D Printing',
    url: 'https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_1667',
  },
  'OpenSCAD Parametric CAD': {
    task: 'Convert one hard-coded bracket dimension into a top-level variable and export Rev B.',
    title: 'OpenSCAD Official Cheat Sheet',
    url: 'https://openscad.org/cheatsheet/',
  },
  'ESP32-S3 Firmware': {
    task: 'Write a non-blocking millis() blink + serial telemetry test in PlatformIO.',
    title: 'Espressif ESP32-S3 Docs',
    url: 'https://docs.espressif.com/projects/esp-idf/en/latest/esp32s3/',
  },
  'PID Control': {
    task: 'Log encoder RPM step response to CSV and plot overshoot with zero derivative gain first.',
    title: 'Brett Beauregard PID Series',
    url: 'http://brettbeauregard.com/blog/2011/04/improving-the-beginners-pid-introduction/',
  },
  'KiCad': {
    task: 'Run ERC/DRC on your next breakout board and check trace widths for peak motor current.',
    title: 'KiCad Getting Started Docs',
    url: 'https://docs.kicad.org/',
  },
  'LoRa': {
    task: 'Measure RSSI and packet loss at 3 distances while logging deep-sleep current.',
    title: 'Semtech SX1262 Datasheet',
    url: 'https://www.semtech.com/products/wireless-rf/lora-connect/sx1262',
  },
  'Procurement & BOM': {
    task: 'Add vendor links, lead times, and tax totals to your next 3 planned purchases before ordering.',
    title: 'SparkFun BOM Best Practices',
    url: 'https://learn.sparkfun.com/tutorials/how-to-build-a-bill-of-materials',
  },
};

export function buildEvidenceSkillCoach(input: {
  projects: { id: string; title: string; goal: string }[];
  completedTasks: { id: string; title: string; projectId: string }[];
  issues: HardwareIssue[];
  declaredSkills: string[];
  selfRatings: SkillSelfRating[];
}): SkillEvidenceItem[] {
  const ratingMap = new Map(input.selfRatings.map((r) => [r.skill.toLowerCase(), r]));
  const items = new Map<string, SkillEvidenceItem>();

  const ensure = (skill: string, category: 'used' | 'improve') => {
    const key = skill.toLowerCase();
    const existing = items.get(key);
    if (existing) {
      if (category === 'improve') existing.category = 'improve';
      return existing;
    }
    const sr = ratingMap.get(key);
    const res = FREE_RESOURCES[skill] ?? {
      task: `Complete one small 30-minute bench experiment documenting ${skill} results in your project log.`,
      title: 'Hackaday Open Hardware Guides',
      url: 'https://hackaday.io/guides',
    };
    const item: SkillEvidenceItem = {
      skill,
      category,
      evidence: [],
      selfRating: sr?.rating ?? (category === 'improve' ? 'learning' : 'comfortable'),
      practiceTask: res.task,
      freeResourceTitle: res.title,
      freeResourceUrl: res.url,
      note: 'Based on recorded project evidence and your self-rating — not an automated score.',
    };
    items.set(key, item);
    return item;
  };

  for (const s of input.declaredSkills) {
    if (ratingMap.get(s.toLowerCase())?.hidden) continue;
    const item = ensure(s, 'used');
    const matchedProj = input.projects.find((p) =>
      `${p.title} ${p.goal}`.toLowerCase().includes(s.toLowerCase().split(' ')[0]),
    );
    if (matchedProj) {
      item.evidence.push({
        label: `Linked to project: ${matchedProj.title}`,
        sourceType: 'project',
        sourceId: matchedProj.id,
      });
    }
  }

  for (const t of input.completedTasks) {
    const tl = t.title.toLowerCase();
    if (tl.includes('esp32') || tl.includes('firmware') || tl.includes('pwm')) {
      ensure('ESP32-S3 Firmware', 'used').evidence.push({
        label: `Completed task: ${t.title}`,
        sourceType: 'task',
        sourceId: t.id,
      });
    }
    if (tl.includes('pid') || tl.includes('encoder')) {
      ensure('PID Control', 'used').evidence.push({
        label: `Completed task: ${t.title}`,
        sourceType: 'task',
        sourceId: t.id,
      });
    }
  }

  for (const issue of input.issues) {
    const text = `${issue.partName} ${issue.symptom} ${issue.rootCause}`.toLowerCase();
    if (text.includes('bore') || text.includes('hole') || text.includes('shrink') || text.includes('print')) {
      if (!ratingMap.get('3d print tolerances')?.hidden) {
        ensure('3D Print Tolerances', 'improve').evidence.push({
          label: `Issue on ${issue.partName} (${issue.revisionLabel}): ${issue.symptom}`,
          sourceType: 'issue',
          sourceId: issue.id,
        });
      }
      if (!ratingMap.get('openscad parametric cad')?.hidden) {
        ensure('OpenSCAD Parametric CAD', 'improve').evidence.push({
          label: `Revision needed after ${issue.partName} fit check`,
          sourceType: 'issue',
          sourceId: issue.id,
        });
      }
    }
  }

  return Array.from(items.values())
    .filter((item) => !ratingMap.get(item.skill.toLowerCase())?.hidden)
    .filter((item) => item.evidence.length > 0 || input.declaredSkills.includes(item.skill));
}
