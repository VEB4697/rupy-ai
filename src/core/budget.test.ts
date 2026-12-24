import test from 'node:test';
import assert from 'node:assert/strict';
import { computeBudgetRoadmap } from './budget';
import { rupeesToPaise, formatPaise } from './money';
import type { BomItem, FundingEntry } from '../types/domain';

function mkBom(overrides: Partial<BomItem> & { id: string; name: string; unitPricePaise: number }): BomItem {
  return {
    projectId: 'p1',
    qty: 1,
    priority: 1,
    manualOrder: 1,
    dependsOn: [],
    ...overrides,
  };
}

test('Spec 5.2: ₹1,00,000 budget at ₹10,000/month completes in 10 months', () => {
  const bom: BomItem[] = [
    mkBom({ id: 'b1', name: 'Frame', unitPricePaise: 3000000, manualOrder: 1 }),
    mkBom({ id: 'b2', name: 'Motors', unitPricePaise: 2000000, manualOrder: 2 }),
    mkBom({ id: 'b3', name: 'Controller', unitPricePaise: 5000000, manualOrder: 3 }),
  ];

  const plan = computeBudgetRoadmap({
    bomItems: bom,
    fundingEntries: [],
    openingBalancePaise: 0,
    defaultMonthlyAllowancePaise: 1000000,
    startMonth: '2026-01',
  });

  assert.equal(plan.ok, true);
  assert.equal(plan.totalCostPaise, 10000000);
  assert.equal(plan.monthsToComplete, 10);
  assert.equal(plan.completionMonth, '2026-10');
  assert.equal(plan.finalBalancePaise, 0);
});

test('Spec 5.2: missed month (received = 0) pushes completion from 10 to 11 months without changing total cost', () => {
  const bom: BomItem[] = [
    mkBom({ id: 'b1', name: 'Full Kit', unitPricePaise: 10000000 }),
  ];
  const funding: FundingEntry[] = [
    { id: 'f3', projectId: 'p1', month: '2026-03', expectedPaise: 1000000, receivedPaise: 0, contributor: 'Self' },
  ];

  const plan = computeBudgetRoadmap({
    bomItems: bom,
    fundingEntries: funding,
    openingBalancePaise: 0,
    defaultMonthlyAllowancePaise: 1000000,
    startMonth: '2026-01',
  });

  assert.equal(plan.ok, true);
  assert.equal(plan.totalCostPaise, 10000000);
  assert.equal(plan.monthsToComplete, 11);
  assert.equal(plan.completionMonth, '2026-11');
  assert.equal(plan.months[2].status, 'missed');
});

test('Item costing more than one allowance saves up and carries balance forward', () => {
  const bom: BomItem[] = [
    mkBom({ id: 'b1', name: 'LiDAR', unitPricePaise: 2500000, priority: 1, manualOrder: 1 }),
    mkBom({ id: 'b2', name: 'Cable', unitPricePaise: 500000, priority: 2, manualOrder: 2 }),
  ];

  const savePlan = computeBudgetRoadmap({
    bomItems: bom,
    fundingEntries: [],
    openingBalancePaise: 0,
    defaultMonthlyAllowancePaise: 1000000,
    startMonth: '2026-01',
    buyCheaperFirst: false,
  });

  assert.equal(savePlan.ok, true);
  assert.equal(savePlan.months[0].purchases.length, 0);
  assert.equal(savePlan.months[0].savingForItemName, 'LiDAR');
  assert.equal(savePlan.months[1].purchases.length, 0);
  assert.equal(savePlan.months[2].purchases.map((p) => p.name).join(','), 'LiDAR,Cable');

  const skipPlan = computeBudgetRoadmap({
    bomItems: bom,
    fundingEntries: [],
    openingBalancePaise: 0,
    defaultMonthlyAllowancePaise: 1000000,
    startMonth: '2026-01',
    buyCheaperFirst: true,
  });

  assert.equal(skipPlan.months[0].purchases[0].name, 'Cable');
  assert.equal(skipPlan.months[2].purchases[0].name, 'LiDAR');
});

test('Partial month funding and team contributions sum accurately', () => {
  const bom: BomItem[] = [
    mkBom({ id: 'b1', name: 'Servo Set', unitPricePaise: 1500000 }),
  ];
  const funding: FundingEntry[] = [
    { id: 'f1', projectId: 'p1', month: '2026-01', expectedPaise: 600000, receivedPaise: 400000, contributor: 'Asha' },
    { id: 'f2', projectId: 'p1', month: '2026-01', expectedPaise: 400000, receivedPaise: 400000, contributor: 'Rohan' },
  ];

  const plan = computeBudgetRoadmap({
    bomItems: bom,
    fundingEntries: funding,
    openingBalancePaise: 0,
    defaultMonthlyAllowancePaise: 1000000,
    startMonth: '2026-01',
  });

  assert.equal(plan.ok, true);
  assert.equal(plan.months[0].status, 'partial');
  assert.equal(plan.months[0].effectiveFundingPaise, 800000);
  assert.equal(plan.months[0].contributors.length, 2);
  assert.equal(plan.monthsToComplete, 2);
});

test('Price rise updates total cost and replans', () => {
  const bomBefore = [mkBom({ id: 'b1', name: 'SBC', unitPricePaise: 1000000 })];
  const bomAfter = [mkBom({ id: 'b1', name: 'SBC', unitPricePaise: 2200000 })];

  const p1 = computeBudgetRoadmap({
    bomItems: bomBefore,
    fundingEntries: [],
    openingBalancePaise: 0,
    defaultMonthlyAllowancePaise: 1000000,
    startMonth: '2026-01',
  });
  const p2 = computeBudgetRoadmap({
    bomItems: bomAfter,
    fundingEntries: [],
    openingBalancePaise: 0,
    defaultMonthlyAllowancePaise: 1000000,
    startMonth: '2026-01',
  });

  assert.equal(p1.monthsToComplete, 1);
  assert.equal(p2.totalCostPaise, 2200000);
  assert.equal(p2.monthsToComplete, 3);
});

test('Dependency cycle is detected and returns safe error', () => {
  const bom: BomItem[] = [
    mkBom({ id: 'a', name: 'Part A', unitPricePaise: 10000, dependsOn: ['b'] }),
    mkBom({ id: 'b', name: 'Part B', unitPricePaise: 10000, dependsOn: ['a'] }),
  ];

  const plan = computeBudgetRoadmap({
    bomItems: bom,
    fundingEntries: [],
    openingBalancePaise: 0,
    defaultMonthlyAllowancePaise: 1000000,
    startMonth: '2026-01',
  });

  assert.equal(plan.ok, false);
  assert.ok(plan.error?.toLowerCase().includes('cycle'));
  assert.equal(plan.warnings[0]?.type, 'cycle');
});

test('Zero allowance emits warning and leaves unaffordable items unplanned', () => {
  const bom: BomItem[] = [
    mkBom({ id: 'a', name: 'Expensive Scanner', unitPricePaise: 500000 }),
  ];
  const plan = computeBudgetRoadmap({
    bomItems: bom,
    fundingEntries: [],
    openingBalancePaise: 100000,
    defaultMonthlyAllowancePaise: 0,
    startMonth: '2026-01',
  });

  assert.equal(plan.ok, true);
  assert.equal(plan.completionMonth, null);
  assert.equal(plan.unplannedItems.length, 1);
  assert.ok(plan.warnings.some((w) => w.type === 'zero_allowance'));
});

test('Paise rounding stays exact with zero floating-point drift', () => {
  assert.equal(rupeesToPaise('19.99'), 1999);
  assert.equal(rupeesToPaise('0.10') + rupeesToPaise('0.20'), 30);
  assert.equal(formatPaise(10000000, 'INR'), '₹1,00,000');
  assert.equal(formatPaise(1999, 'INR'), '₹19.99');
});

test('Perishable item bought early triggers warning', () => {
  const bom: BomItem[] = [
    mkBom({ id: 'lipo', name: '3S LiPo Pack', unitPricePaise: 500000, priority: 1, manualOrder: 1, perishable: true }),
    mkBom({ id: 'frame', name: 'Main Frame', unitPricePaise: 3000000, priority: 2, manualOrder: 2 }),
  ];
  const plan = computeBudgetRoadmap({
    bomItems: bom,
    fundingEntries: [],
    openingBalancePaise: 0,
    defaultMonthlyAllowancePaise: 1000000,
    startMonth: '2026-01',
  });

  assert.equal(plan.ok, true);
  assert.ok(plan.warnings.some((w) => w.type === 'perishable'));
});
