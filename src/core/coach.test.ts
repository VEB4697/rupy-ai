import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildEvidenceSkillCoach } from './coach';

describe('skill coach engine', () => {
  it('links skills to real project/task/issue evidence and respects hidden skills', () => {
    const items = buildEvidenceSkillCoach({
      projects: [{ id: 'p1', title: 'ARIS-1 Rover', goal: 'ESP32-S3 autonomous rover' }],
      completedTasks: [{ id: 't1', projectId: 'p1', title: 'Bench-test ESP32-S3 PWM & encoder interrupts' }],
      issues: [
        {
          id: 'iss-1',
          projectId: 'p1',
          partName: 'Motor Bracket',
          revisionLabel: 'Rev A',
          designedValue: '5.0 mm',
          measuredValue: '4.1 mm',
          symptom: 'Shaft bore hole 1 mm too small',
          rootCause: 'PETG shrinkage',
          fix: 'Enlarge bore to 6.0 mm',
          severity: 'medium',
          stage: 'reported',
          createdAt: '',
          updatedAt: '',
        },
      ],
      declaredSkills: ['ESP32-S3', 'KiCad'],
      selfRatings: [{ skill: 'KiCad', rating: 'confident', hidden: true }],
    });

    assert.equal(items.some((i) => i.skill === 'KiCad'), false);
    const tol = items.find((i) => i.skill === '3D Print Tolerances');
    assert.ok(tol);
    assert.equal(tol.category, 'improve');
    assert.ok(tol.evidence.some((e) => e.sourceId === 'iss-1'));
    assert.match(tol.note, /not an automated score/i);
  });
});
