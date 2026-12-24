import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  WORKSPACE_FOLDERS,
  buildGitattributes,
  buildGitignore,
  buildRupyManifest,
  bumpSemver,
  calculateLfsSizeWarning,
  detectFirmwareProject,
  previewMissingWorkspaceItems,
} from './workspace';

describe('workspace engine', () => {
  it('previews missing folders and root files without touching existing ones', () => {
    const items = previewMissingWorkspaceItems(['rupy.json', 'firmware', 'mechanical/cad/']);
    const rupy = items.find((i) => i.path === 'rupy.json');
    const fw = items.find((i) => i.path === 'firmware/');
    const stl = items.find((i) => i.path === 'mechanical/stl/');
    assert.equal(rupy?.action, 'keep');
    assert.equal(fw?.action, 'keep');
    assert.equal(stl?.action, 'create');
    assert.equal(WORKSPACE_FOLDERS.includes('docs/invoices'), true);
  });

  it('always ignores G-code and docs/invoices/ in .gitignore', () => {
    const gi = buildGitignore();
    assert.match(gi, /\*\.gcode/);
    assert.match(gi, /docs\/invoices\//);
    assert.match(gi, /shipping-address/);
  });

  it('tracks large CAD/STL/PDF/image binaries via Git LFS in .gitattributes', () => {
    const ga = buildGitattributes();
    assert.match(ga, /\*\.stl filter=lfs/);
    assert.match(ga, /\*\.step filter=lfs/);
    assert.match(ga, /\*\.pdf filter=lfs/);
  });

  it('warns accurately against GitHub Free 10 GiB LFS storage', () => {
    const small = calculateLfsSizeWarning([5 * 1024 * 1024]);
    assert.equal(small.level, 'ok');
    const med = calculateLfsSizeWarning([600 * 1024 * 1024], 5); // 3 GiB
    assert.equal(med.level, 'warning');
    const large = calculateLfsSizeWarning([2 * 1024 * 1024 * 1024], 5); // 10 GiB
    assert.equal(large.level, 'critical');
  });

  it('builds manifest and bumps semantic versions cleanly', () => {
    const m = JSON.parse(
      buildRupyManifest({
        projectId: 'p1',
        title: 'ARIS-1',
        version: 'v0.1.0',
        firmwareFramework: 'platformio',
        parts: [{ id: 'pt-1', name: 'Bracket', latestRevision: 'Rev B' }],
      }),
    );
    assert.equal(m.privacy.ignoreInvoices, true);
    assert.equal(m.privacy.ignoreGcodeByDefault, true);
    assert.equal(bumpSemver('v0.1.2', 'patch'), 'v0.1.3');
    assert.equal(bumpSemver('v0.1.2', 'minor'), 'v0.2.0');
    assert.equal(bumpSemver('v0.1.2', 'major'), 'v1.0.0');
  });

  it('detects PlatformIO and Arduino sketches cleanly', () => {
    const pio = detectFirmwareProject(['firmware/platformio.ini', 'firmware/src/main.cpp']);
    assert.equal(pio.framework, 'platformio');
    assert.equal(pio.buildCommand, 'pio run -d firmware');

    const ard = detectFirmwareProject(['firmware/rover/rover.ino']);
    assert.equal(ard.framework, 'arduino');
    assert.match(ard.buildCommand, /arduino-cli compile/);
  });
});
