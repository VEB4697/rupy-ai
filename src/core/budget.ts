import type { BomItem, FundingEntry } from '../types/domain';
import { addMonths, currentYearMonth } from './money';

export interface BudgetPlanInput {
  bomItems: BomItem[];
  fundingEntries: FundingEntry[];
  openingBalancePaise: number;
  defaultMonthlyAllowancePaise: number;
  startMonth?: string;
  buyCheaperFirst?: boolean;
  maxMonths?: number;
}

export interface PlannedPurchase {
  bomItemId: string;
  name: string;
  qty: number;
  costPaise: number;
  priority: 1 | 2 | 3;
  month: string;
  perishableWarning?: string;
}

export interface PlannedMonth {
  month: string; // YYYY-MM
  index: number; // 1-based month number
  openingBalancePaise: number;
  expectedFundingPaise: number;
  receivedFundingPaise: number | null;
  effectiveFundingPaise: number;
  status: 'received' | 'partial' | 'missed' | 'planned';
  contributors: { contributor: string; amountPaise: number }[];
  purchases: PlannedPurchase[];
  spentPaise: number;
  closingBalancePaise: number;
  savingForItemName: string | null;
}

export interface BudgetPlanWarning {
  type: 'perishable' | 'volatile_price' | 'zero_allowance' | 'cycle' | 'horizon';
  bomItemId?: string;
  message: string;
}

export interface BudgetPlanResult {
  ok: boolean;
  error?: string;
  totalCostPaise: number;
  purchasedAlreadyPaise: number;
  remainingCostPaise: number;
  completionMonth: string | null;
  monthsToComplete: number;
  finalBalancePaise: number;
  months: PlannedMonth[];
  unplannedItems: BomItem[];
  warnings: BudgetPlanWarning[];
}

export function itemTotalPaise(item: Pick<BomItem, 'qty' | 'unitPricePaise'>): number {
  return Math.max(0, Math.trunc(item.qty)) * Math.max(0, Math.trunc(item.unitPricePaise));
}

function compareBomItems(a: BomItem, b: BomItem): number {
  if (a.priority !== b.priority) return a.priority - b.priority;
  if (a.manualOrder !== b.manualOrder) return a.manualOrder - b.manualOrder;
  return a.name.localeCompare(b.name);
}

/**
 * Topological sort honoring dependencies first, then priority, then manualOrder.
 * Returns null if a dependency cycle exists.
 */
export function sortBomWithDependencies(items: BomItem[]): {
  sorted: BomItem[];
  cycleDetected: boolean;
  cycleIds: string[];
} {
  const byId = new Map<string, BomItem>(items.map((i) => [i.id, i]));
  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();

  for (const item of items) {
    inDegree.set(item.id, 0);
    dependents.set(item.id, []);
  }

  for (const item of items) {
    const validDeps = (item.dependsOn ?? []).filter(
      (depId) => depId !== item.id && byId.has(depId)
    );
    // Check self-cycle
    if ((item.dependsOn ?? []).includes(item.id)) {
      return { sorted: [], cycleDetected: true, cycleIds: [item.id] };
    }
    inDegree.set(item.id, validDeps.length);
    for (const depId of validDeps) {
      dependents.get(depId)?.push(item.id);
    }
  }

  const ready: BomItem[] = items
    .filter((i) => (inDegree.get(i.id) ?? 0) === 0)
    .sort(compareBomItems);
  const sorted: BomItem[] = [];

  while (ready.length > 0) {
    ready.sort(compareBomItems);
    const current = ready.shift()!;
    sorted.push(current);

    for (const depChildId of dependents.get(current.id) ?? []) {
      const next = (inDegree.get(depChildId) ?? 1) - 1;
      inDegree.set(depChildId, next);
      if (next === 0) {
        const child = byId.get(depChildId);
        if (child) ready.push(child);
      }
    }
  }

  if (sorted.length !== items.length) {
    const sortedIds = new Set(sorted.map((s) => s.id));
    const cycleIds = items.filter((i) => !sortedIds.has(i.id)).map((i) => i.id);
    return { sorted: [], cycleDetected: true, cycleIds };
  }

  return { sorted, cycleDetected: false, cycleIds: [] };
}

/**
 * Deterministic Budget Roadmap Engine (Spec Section 5.2).
 * All arithmetic uses integer paise — never floating point or LLM calculations.
 */
export function computeBudgetRoadmap(input: BudgetPlanInput): BudgetPlanResult {
  const startMonth = input.startMonth ?? currentYearMonth();
  const maxMonths = input.maxMonths ?? 60;
  const buyCheaperFirst = Boolean(input.buyCheaperFirst);
  const defaultAllowance = Math.max(0, Math.trunc(input.defaultMonthlyAllowancePaise));
  const warnings: BudgetPlanWarning[] = [];

  const totalCostPaise = input.bomItems.reduce((sum, i) => sum + itemTotalPaise(i), 0);
  const alreadyPurchased = input.bomItems.filter((i) => Boolean(i.purchasedAt));
  const purchasedAlreadyPaise = alreadyPurchased.reduce(
    (sum, i) => sum + itemTotalPaise(i),
    0
  );
  const pendingItems = input.bomItems.filter((i) => !i.purchasedAt);
  const remainingCostPaise = pendingItems.reduce(
    (sum, i) => sum + itemTotalPaise(i),
    0
  );

  // Dependency check over pending items (already-purchased items count as satisfied deps)
  const purchasedIds = new Set(alreadyPurchased.map((i) => i.id));
  const normalizedPending = pendingItems.map((i) => ({
    ...i,
    dependsOn: (i.dependsOn ?? []).filter((depId) => !purchasedIds.has(depId)),
  }));

  const { sorted, cycleDetected, cycleIds } = sortBomWithDependencies(normalizedPending);
  if (cycleDetected) {
    return {
      ok: false,
      error: `Dependency cycle detected among ${cycleIds.length} BOM item(s). Remove circular dependencies to generate a roadmap.`,
      totalCostPaise,
      purchasedAlreadyPaise,
      remainingCostPaise,
      completionMonth: null,
      monthsToComplete: 0,
      finalBalancePaise: Math.max(0, Math.trunc(input.openingBalancePaise)),
      months: [],
      unplannedItems: pendingItems,
      warnings: [
        {
          type: 'cycle',
          message: `Circular dependency involving IDs: ${cycleIds.join(', ')}`,
        },
      ],
    };
  }

  // Group funding entries by month (supporting multiple team contributors per month)
  const fundingByMonth = new Map<string, FundingEntry[]>();
  for (const entry of input.fundingEntries) {
    const list = fundingByMonth.get(entry.month) ?? [];
    list.push(entry);
    fundingByMonth.set(entry.month, list);
  }

  // Queue of remaining items to buy
  const remainingQueue: BomItem[] = [...sorted];
  const boughtIds = new Set<string>(purchasedIds);
  const months: PlannedMonth[] = [];

  let balancePaise = Math.max(0, Math.trunc(input.openingBalancePaise));
  let completionMonth: string | null = remainingQueue.length === 0 ? startMonth : null;

  const hasAnyFundingEntry = input.fundingEntries.some(
    (f) => f.expectedPaise > 0 || (f.receivedPaise ?? 0) > 0
  );

  if (remainingQueue.length > 0 && defaultAllowance === 0 && !hasAnyFundingEntry) {
    warnings.push({
      type: 'zero_allowance',
      message:
        'Monthly allowance is set to zero with no recorded funding entries. Items beyond your opening balance cannot be scheduled.',
    });
  }

  const maxExplicitMonthOffset = input.fundingEntries.reduce((max, f) => {
    const [sy, sm] = startMonth.split('-').map(Number);
    const [fy, fm] = f.month.split('-').map(Number);
    if (!Number.isFinite(sy) || !Number.isFinite(fy)) return max;
    const diff = (fy - sy) * 12 + (fm - sm);
    return Math.max(max, diff);
  }, -1);

  for (let offset = 0; offset < maxMonths; offset += 1) {
    if (remainingQueue.length === 0 && offset > maxExplicitMonthOffset) {
      break;
    }

    const month = addMonths(startMonth, offset);
    const entries = fundingByMonth.get(month) ?? [];
    const openingBalancePaise = balancePaise;

    let expectedFundingPaise = defaultAllowance;
    let receivedFundingPaise: number | null = null;
    let effectiveFundingPaise = defaultAllowance;
    let status: PlannedMonth['status'] = 'planned';
    const contributors: PlannedMonth['contributors'] = [];

    if (entries.length > 0) {
      expectedFundingPaise = entries.reduce(
        (sum, e) => sum + Math.max(0, Math.trunc(e.expectedPaise)),
        0
      );
      const anyRecorded = entries.some((e) => e.receivedPaise !== null);
      if (anyRecorded) {
        receivedFundingPaise = entries.reduce(
          (sum, e) => sum + Math.max(0, Math.trunc(e.receivedPaise ?? 0)),
          0
        );
        effectiveFundingPaise = receivedFundingPaise;
        if (receivedFundingPaise === 0) {
          status = 'missed';
        } else if (receivedFundingPaise < expectedFundingPaise) {
          status = 'partial';
        } else {
          status = 'received';
        }
      } else {
        effectiveFundingPaise = expectedFundingPaise;
        status = 'planned';
      }

      for (const e of entries) {
        const amt = e.receivedPaise !== null ? e.receivedPaise : e.expectedPaise;
        contributors.push({
          contributor: e.contributor || 'Self',
          amountPaise: Math.max(0, Math.trunc(amt)),
        });
      }
    } else if (defaultAllowance > 0) {
      contributors.push({
        contributor: 'Monthly allowance',
        amountPaise: defaultAllowance,
      });
    }

    balancePaise += effectiveFundingPaise;
    const purchases: PlannedPurchase[] = [];
    let spentPaise = 0;
    let savingForItemName: string | null = null;

    if (remainingQueue.length > 0) {
      const depsMet = (item: BomItem) =>
        (item.dependsOn ?? []).every((depId) => boughtIds.has(depId));

      if (!buyCheaperFirst) {
        // Strict queue order: save up if next item exceeds balance
        while (remainingQueue.length > 0) {
          const next = remainingQueue[0];
          const cost = itemTotalPaise(next);
          if (depsMet(next) && balancePaise >= cost) {
            remainingQueue.shift();
            boughtIds.add(next.id);
            balancePaise -= cost;
            spentPaise += cost;
            const perishableWarning = next.perishable
              ? 'Perishable item (e.g., LiPo pack): consider ordering closer to final assembly.'
              : next.volatilePrice
                ? 'Price-volatile part: double-check vendor pricing before ordering.'
                : undefined;
            purchases.push({
              bomItemId: next.id,
              name: next.name,
              qty: next.qty,
              costPaise: cost,
              priority: next.priority,
              month,
              perishableWarning,
            });
          } else {
            savingForItemName = next.name;
            break;
          }
        }
      } else {
        // Skip ahead: buy affordable ready items while keeping dependency order
        let progressed = true;
        while (progressed && remainingQueue.length > 0) {
          progressed = false;
          for (let idx = 0; idx < remainingQueue.length; idx += 1) {
            const candidate = remainingQueue[idx];
            const cost = itemTotalPaise(candidate);
            if (depsMet(candidate) && balancePaise >= cost) {
              remainingQueue.splice(idx, 1);
              boughtIds.add(candidate.id);
              balancePaise -= cost;
              spentPaise += cost;
              const perishableWarning = candidate.perishable
                ? 'Perishable item (e.g., LiPo pack): consider ordering closer to final assembly.'
                : candidate.volatilePrice
                  ? 'Price-volatile part: double-check vendor pricing before ordering.'
                  : undefined;
              purchases.push({
                bomItemId: candidate.id,
                name: candidate.name,
                qty: candidate.qty,
                costPaise: cost,
                priority: candidate.priority,
                month,
                perishableWarning,
              });
              progressed = true;
              break;
            }
          }
        }
        if (remainingQueue.length > 0) {
          savingForItemName = remainingQueue[0].name;
        }
      }
    }

    months.push({
      month,
      index: offset + 1,
      openingBalancePaise,
      expectedFundingPaise,
      receivedFundingPaise,
      effectiveFundingPaise,
      status,
      contributors,
      purchases,
      spentPaise,
      closingBalancePaise: balancePaise,
      savingForItemName,
    });

    if (remainingQueue.length === 0 && completionMonth === null) {
      completionMonth = month;
    }

    if (remainingQueue.length === 0 && offset >= maxExplicitMonthOffset) {
      break;
    }
    if (defaultAllowance === 0 && !hasAnyFundingEntry && offset >= Math.max(0, maxExplicitMonthOffset)) {
      break;
    }
  }

  // Add early-buy warnings for perishable/price-volatile items scheduled more than 1 month before completion
  if (completionMonth) {
    const completionIdx = months.findIndex((m) => m.month === completionMonth);
    for (let i = 0; i < months.length; i += 1) {
      for (const p of months[i].purchases) {
        const bom = input.bomItems.find((b) => b.id === p.bomItemId);
        if (bom?.perishable && completionIdx - i >= 2) {
          warnings.push({
            type: 'perishable',
            bomItemId: bom.id,
            message: `${bom.name} is scheduled in ${p.month}, ${completionIdx - i} months before final parts arrive. Perishable packs degrade in storage.`,
          });
        }
        if (bom?.volatilePrice && completionIdx - i >= 2) {
          warnings.push({
            type: 'volatile_price',
            bomItemId: bom.id,
            message: `${bom.name} has volatile pricing and is planned early (${p.month}). Keep a small buffer in case market prices shift.`,
          });
        }
      }
    }
  }

  if (remainingQueue.length > 0 && defaultAllowance > 0) {
    warnings.push({
      type: 'horizon',
      message: `${remainingQueue.length} item(s) could not be scheduled within ${maxMonths} months. Increase the monthly allowance or trim BOM scope.`,
    });
  }

  const monthsToComplete = completionMonth
    ? months.findIndex((m) => m.month === completionMonth) + 1
    : 0;

  return {
    ok: true,
    totalCostPaise,
    purchasedAlreadyPaise,
    remainingCostPaise,
    completionMonth,
    monthsToComplete,
    finalBalancePaise: balancePaise,
    months,
    unplannedItems: remainingQueue,
    warnings,
  };
}
