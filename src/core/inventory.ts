import type {
  AllocationItem,
  ComponentCategory,
  ComponentItem,
  SavedIdea,
} from '../types/domain';
import { generateId, rupeesToPaise } from './money';

export interface ComponentStockSummary {
  owned: number;
  damaged: number;
  allocated: number;
  free: number;
  valid: boolean;
}

/**
 * Spec Section 4 Invariant:
 * free = qty_owned - qty_damaged - sum(active allocations), and free >= 0.
 */
export function computeComponentStock(
  component: Pick<ComponentItem, 'id' | 'qtyOwned' | 'qtyDamaged'>,
  allocations: AllocationItem[]
): ComponentStockSummary {
  const owned = Math.max(0, Math.trunc(component.qtyOwned));
  const damaged = Math.max(0, Math.trunc(component.qtyDamaged));
  const allocated = allocations
    .filter((a) => a.componentId === component.id && a.qty > 0)
    .reduce((sum, a) => sum + Math.trunc(a.qty), 0);
  const rawFree = owned - damaged - allocated;
  return {
    owned,
    damaged,
    allocated,
    free: Math.max(0, rawFree),
    valid: rawFree >= 0 && damaged <= owned,
  };
}

export function canAllocateQuantity(
  component: Pick<ComponentItem, 'id' | 'qtyOwned' | 'qtyDamaged'>,
  allocations: AllocationItem[],
  requestedQty: number
): { ok: boolean; reason?: string; free: number } {
  const stock = computeComponentStock(component, allocations);
  const qty = Math.trunc(requestedQty);
  if (qty <= 0) {
    return { ok: false, reason: 'Quantity must be at least 1.', free: stock.free };
  }
  if (qty > stock.free) {
    return {
      ok: false,
      reason: `Only ${stock.free} free unit(s) available (${stock.owned} owned, ${stock.damaged} damaged, ${stock.allocated} allocated).`,
      free: stock.free,
    };
  }
  return { ok: true, free: stock.free };
}

export const COMPONENT_CATEGORIES: ComponentCategory[] = [
  'Microcontroller',
  'Sensor',
  'Actuator',
  'Power & Battery',
  'Display',
  'Mechanical',
  'RF & Comms',
  'Fastener & Wiring',
  'Other',
];

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportInventoryToCsv(
  components: ComponentItem[],
  allocations: AllocationItem[]
): string {
  const headers = [
    'name',
    'category',
    'specs',
    'qty_owned',
    'qty_damaged',
    'qty_allocated',
    'qty_free',
    'unit_cost_rupees',
    'location',
    'datasheet_url',
  ];
  const rows = components.map((c) => {
    const stock = computeComponentStock(c, allocations);
    return [
      c.name,
      c.category,
      c.specs,
      stock.owned,
      stock.damaged,
      stock.allocated,
      stock.free,
      (c.unitCostPaise / 100).toFixed(2),
      c.location,
      c.datasheetUrl ?? '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });
  return [headers.join(','), ...rows].join('\n');
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      cells.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current);
  return cells.map((s) => s.trim());
}

export interface CsvImportResult {
  items: ComponentItem[];
  skipped: number;
  errors: string[];
}

export function parseInventoryCsv(csvText: string): CsvImportResult {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);
  if (lines.length === 0) {
    return { items: [], skipped: 0, errors: ['CSV file is empty.'] };
  }

  const headerCells = parseCsvLine(lines[0]).map((h) =>
    h.toLowerCase().replace(/\s+/g, '_')
  );
  const idx = (names: string[]) =>
    headerCells.findIndex((h) => names.includes(h));

  const nameIdx = idx(['name', 'part', 'component', 'item']);
  if (nameIdx === -1) {
    return {
      items: [],
      skipped: lines.length - 1,
      errors: ['Missing required "name" column header.'],
    };
  }

  const catIdx = idx(['category', 'type', 'group']);
  const specsIdx = idx(['specs', 'description', 'specs_json', 'notes']);
  const ownedIdx = idx(['qty_owned', 'owned', 'qty', 'quantity']);
  const damagedIdx = idx(['qty_damaged', 'damaged']);
  const costIdx = idx(['unit_cost_rupees', 'unit_cost', 'cost', 'price']);
  const locIdx = idx(['location', 'bin', 'box', 'storage']);
  const dsIdx = idx(['datasheet_url', 'datasheet', 'url']);

  const now = new Date().toISOString();
  const items: ComponentItem[] = [];
  const errors: string[] = [];
  let skipped = 0;

  for (let r = 1; r < lines.length; r += 1) {
    const cells = parseCsvLine(lines[r]);
    const name = (cells[nameIdx] ?? '').trim();
    if (!name) {
      skipped += 1;
      errors.push(`Row ${r + 1}: missing component name.`);
      continue;
    }

    const rawCat = (catIdx >= 0 ? cells[catIdx] : '')?.trim() ?? '';
    const matchedCat =
      COMPONENT_CATEGORIES.find(
        (c) => c.toLowerCase() === rawCat.toLowerCase()
      ) ?? 'Other';

    const qtyOwned = Math.max(
      0,
      Number.parseInt((ownedIdx >= 0 ? cells[ownedIdx] : '1') || '1', 10) || 0
    );
    const qtyDamagedRaw = Math.max(
      0,
      Number.parseInt((damagedIdx >= 0 ? cells[damagedIdx] : '0') || '0', 10) || 0
    );
    const qtyDamaged = Math.min(qtyOwned, qtyDamagedRaw);
    const unitCostPaise = Math.max(
      0,
      costIdx >= 0 ? rupeesToPaise(cells[costIdx] ?? '0') : 0
    );

    const rawUrl = dsIdx >= 0 ? (cells[dsIdx] ?? '').trim() : '';
    const safeUrl =
      rawUrl && /^https?:\/\//i.test(rawUrl) ? rawUrl : undefined;

    items.push({
      id: generateId('cmp'),
      name,
      category: matchedCat,
      specs: specsIdx >= 0 ? cells[specsIdx] ?? '' : '',
      qtyOwned,
      qtyDamaged,
      unitCostPaise,
      location: locIdx >= 0 ? cells[locIdx] || 'Unassigned' : 'Unassigned',
      datasheetUrl: safeUrl,
      createdAt: now,
      updatedAt: now,
    });
  }

  return { items, skipped, errors };
}

export interface RawProposedIdea {
  title: string;
  pitch: string;
  partsUsed: { name: string; qty: number }[];
  partsMissing: { name: string; qty: number; estimatedRupees?: number }[];
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  estimatedHours: number;
  skills: string[];
  firstSteps: string[];
  safetyNotes?: string[];
}

export interface IdeaValidationResult {
  valid: boolean;
  errors: string[];
  idea?: SavedIdea;
}

const SAFETY_TRIGGERS: { regex: RegExp; note: string }[] = [
  {
    regex: /\b(li[- ]?po|lithium polymer|3s|4s|6s|18650)\b/i,
    note: 'Battery safety: Charge LiPo/Li-ion packs with a balance charger inside a fire-resistant bag and never discharge below 3.0V per cell.',
  },
  {
    regex: /\b(mains|230v|220v|120v|ac relay|high voltage)\b/i,
    note: 'Mains voltage hazard: Isolate high-voltage AC wiring in an enclosed junction box and use a fused relay or opto-isolated SSR.',
  },
  {
    regex: /\b(prop|propeller|drone|quadcopter|rotor)\b/i,
    note: 'Spinning propeller hazard: Remove propellers during firmware bench testing and keep clear of the rotor arc when arming.',
  },
  {
    regex: /\b(high[- ]?current|brushless|esc|stall current|30a|40a|servo bank)\b/i,
    note: 'High-current warning: Size wires and fuses for stall current, avoid breadboard power rails, and verify thermal dissipation.',
  },
];

/**
 * Spec Section 5.1:
 * Code strictly validates every "owned" part exists with enough free quantity,
 * and appends mandatory safety notes for LiPo, mains voltage, props, and high-current motors.
 */
export function validateProposedIdea(
  raw: RawProposedIdea,
  components: ComponentItem[],
  allocations: AllocationItem[]
): IdeaValidationResult {
  const errors: string[] = [];

  if (!raw.title?.trim()) {
    errors.push('Idea title is missing.');
  }
  if (!Array.isArray(raw.partsUsed)) {
    errors.push('partsUsed must be a list.');
  }

  const matchedPartsUsed: SavedIdea['partsUsed'] = [];

  for (const part of raw.partsUsed ?? []) {
    const targetName = (part.name ?? '').trim().toLowerCase();
    const qty = Math.trunc(Number(part.qty) || 0);
    if (!targetName || qty <= 0) {
      errors.push(`Invalid owned part entry: "${part.name}".`);
      continue;
    }

    const match = components.find(
      (c) => c.name.trim().toLowerCase() === targetName
    );
    if (!match) {
      errors.push(`Invented/unowned part rejected: "${part.name}" is not in inventory.`);
      continue;
    }

    const stock = computeComponentStock(match, allocations);
    if (stock.free < qty) {
      errors.push(
        `Insufficient free stock for "${match.name}": requested ${qty}, only ${stock.free} free.`
      );
      continue;
    }

    matchedPartsUsed.push({
      componentId: match.id,
      name: match.name,
      qty,
    });
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const combinedText = [
    raw.title,
    raw.pitch,
    ...(raw.partsUsed ?? []).map((p) => p.name),
    ...(raw.partsMissing ?? []).map((p) => p.name),
    ...(raw.firstSteps ?? []),
  ].join(' ');

  const safetyNotes = [...(raw.safetyNotes ?? []).filter(Boolean)];
  for (const trigger of SAFETY_TRIGGERS) {
    if (
      trigger.regex.test(combinedText) &&
      !safetyNotes.some((n) => n.toLowerCase().includes(trigger.note.slice(0, 16).toLowerCase()))
    ) {
      safetyNotes.push(trigger.note);
    }
  }

  return {
    valid: true,
    errors: [],
    idea: {
      id: generateId('idea'),
      title: raw.title.trim(),
      pitch: (raw.pitch ?? '').trim(),
      source: 'ai',
      partsUsed: matchedPartsUsed,
      partsMissing: (raw.partsMissing ?? []).map((m) => ({
        name: m.name.trim(),
        qty: Math.max(1, Math.trunc(Number(m.qty) || 1)),
        estimatedPaise:
          m.estimatedRupees !== undefined
            ? Math.max(0, rupeesToPaise(m.estimatedRupees))
            : undefined,
      })),
      difficulty:
        raw.difficulty === 'Beginner' ||
        raw.difficulty === 'Intermediate' ||
        raw.difficulty === 'Advanced'
          ? raw.difficulty
          : 'Intermediate',
      estimatedHours: Math.max(1, Math.round(Number(raw.estimatedHours) || 6)),
      skills: (raw.skills ?? []).filter(Boolean).slice(0, 8),
      firstSteps: (raw.firstSteps ?? []).filter(Boolean).slice(0, 3),
      safetyNotes,
      createdAt: new Date().toISOString(),
    },
  };
}
