import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getNextIssueStage,
  matchLessonsForContext,
  proposeBoreClearanceDiff,
  validateParametricSource,
  type LessonEntry,
} from './lessons';

describe('lessons & parametric diff engine', () => {
  it('allows parametric source files and rejects binary STL/STEP files', () => {
    assert.equal(validateParametricSource('motor_bracket.scad').allowed, true);
    assert.equal(validateParametricSource('cad_bracket.py').allowed, true);
    const stl = validateParametricSource('motor_bracket_revA.stl');
    assert.equal(stl.allowed, false);
    assert.equal(stl.format, 'binary_mesh');
    assert.equal(validateParametricSource('chassis.step').allowed, false);
  });

  it('proposes OpenSCAD bore enlargement diff for bracket rev A -> rev B with coupon advice', () => {
    const scad = `// ARIS-1 motor bracket\nwidth_mm = 42;\nshaft_bore_mm = 5.0;\nthickness_mm = 5;`;
    const proposal = proposeBoreClearanceDiff(scad, 5.0, 6.0);
    assert.match(proposal.proposedSource, /shaft_bore_mm = 6\.0;/);
    assert.ok(proposal.diff.some((d) => d.kind === 'removed' && d.text.includes('5.0')));
    assert.ok(proposal.diff.some((d) => d.kind === 'added' && d.text.includes('6.0')));
    assert.match(proposal.testCouponAdvice, /coupon/i);
  });

  it('matches lessons by material, printer, or part tags', () => {
    const lessons: LessonEntry[] = [
      { id: 'l1', title: 'PETG vertical bore shrinkage', rule: 'Add +0.5 mm radial clearance for vertical PETG bores.', tags: ['PETG', 'Prusa MK4', 'bracket'], createdAt: '' },
      { id: 'l2', title: 'LoRa antenna keep-out', rule: 'Leave 15 mm clearance around PCB trace antenna.', tags: ['LoRa', 'PCB'], createdAt: '' },
    ];
    const matched = matchLessonsForContext(lessons, ['petg', 'motor bracket']);
    assert.deepEqual(matched.map((m) => m.id), ['l1']);
    assert.equal(getNextIssueStage('reported'), 'diagnosed');
    assert.equal(getNextIssueStage('closed'), null);
  });
});
