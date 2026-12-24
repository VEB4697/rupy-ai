import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAllocateQuantity,
  computeComponentStock,
  exportInventoryToCsv,
  parseInventoryCsv,
  validateProposedIdea,
} from './inventory';
import type { AllocationItem, ComponentItem } from '../types/domain';

const sampleComponent: ComponentItem = {
  id: 'c1',
  name: 'ESP32-S3 DevKitC',
  category: 'Microcontroller',
  specs: 'Dual-core 240 MHz',
  qtyOwned: 5,
  qtyDamaged: 1,
  unitCostPaise: 62000,
  location: 'Drawer A1',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

test('Inventory stock invariant: free = owned - damaged - allocated', () => {
  const allocs: AllocationItem[] = [
    { id: 'a1', projectId: 'p1', componentId: 'c1', qty: 2, createdAt: '2026-01-01T00:00:00Z' },
  ];
  const stock = computeComponentStock(sampleComponent, allocs);
  assert.equal(stock.owned, 5);
  assert.equal(stock.damaged, 1);
  assert.equal(stock.allocated, 2);
  assert.equal(stock.free, 2);
  assert.equal(stock.valid, true);

  assert.equal(canAllocateQuantity(sampleComponent, allocs, 2).ok, true);
  assert.equal(canAllocateQuantity(sampleComponent, allocs, 3).ok, false);
});

test('CSV import/export round-trips 500 rows cleanly including commas and quotes', () => {
  const rows = ['name,category,specs,qty_owned,qty_damaged,unit_cost_rupees,location'];
  for (let i = 1; i <= 500; i += 1) {
    rows.push(`"Part ${i}, rev A",Sensor,"3.3V, I2C",${(i % 5) + 1},0,${(i * 1.5).toFixed(2)},Bin ${i}`);
  }
  const imported = parseInventoryCsv(rows.join('\n'));
  assert.equal(imported.items.length, 500);
  assert.equal(imported.skipped, 0);
  assert.equal(imported.items[0].name, 'Part 1, rev A');

  const exported = exportInventoryToCsv(imported.items, []);
  const reimported = parseInventoryCsv(exported);
  assert.equal(reimported.items.length, 500);
});

test('Idea validation rejects invented owned parts and insufficient free quantity', () => {
  const allocs: AllocationItem[] = [
    { id: 'a1', projectId: 'p1', componentId: 'c1', qty: 3, createdAt: '2026-01-01T00:00:00Z' },
  ];

  const badInvented = validateProposedIdea(
    {
      title: 'Ghost Bot',
      pitch: 'Uses a nonexistent part',
      partsUsed: [{ name: 'Quantum Flux Capacitor', qty: 1 }],
      partsMissing: [],
      difficulty: 'Beginner',
      estimatedHours: 4,
      skills: ['Wiring'],
      firstSteps: ['Step 1'],
    },
    [sampleComponent],
    allocs
  );
  assert.equal(badInvented.valid, false);
  assert.ok(badInvented.errors[0].includes('Invented'));

  const badQty = validateProposedIdea(
    {
      title: 'Overallocated Bot',
      pitch: 'Asks for too many ESP32s',
      partsUsed: [{ name: 'ESP32-S3 DevKitC', qty: 3 }],
      partsMissing: [],
      difficulty: 'Intermediate',
      estimatedHours: 6,
      skills: ['Firmware'],
      firstSteps: ['Step 1'],
    },
    [sampleComponent],
    allocs
  );
  assert.equal(badQty.valid, false);
  assert.ok(badQty.errors[0].includes('Insufficient'));

  const goodWithSafety = validateProposedIdea(
    {
      title: 'LiPo Quadcopter Bench Test',
      pitch: 'Test telemetry with a 3S LiPo battery and propellers',
      partsUsed: [{ name: 'ESP32-S3 DevKitC', qty: 1 }],
      partsMissing: [{ name: 'Brushless ESC', qty: 4, estimatedRupees: 800 }],
      difficulty: 'Advanced',
      estimatedHours: 12,
      skills: ['PWM', 'PID'],
      firstSteps: ['Flash firmware', 'Verify ESC direction'],
    },
    [sampleComponent],
    allocs
  );
  assert.equal(goodWithSafety.valid, true);
  assert.ok((goodWithSafety.idea?.safetyNotes.length ?? 0) >= 2);
});
