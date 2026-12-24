import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { checkLinkedInPublishReadiness, composeLinkedInPost } from './linkedin';

describe('linkedin showcase engine', () => {
  it('composes short, story, and technical posts grounded in real project data without leaking costs', () => {
    const photos = Array.from({ length: 7 }, (_, i) => ({ id: `ph-${i}`, label: `Photo ${i}`, url: `/p${i}.jpg` }));
    const draft = composeLinkedInPost({
      projectTitle: 'ARIS-1 Rover',
      goal: 'Indoor mapping rover on a student budget.',
      repoUrl: 'https://github.com/maker-lab/aris-1-rover',
      stack: ['ESP32-S3', 'ROS 2', 'OpenSCAD'],
      latestMilestoneDone: 'Flashed quadrature encoder firmware.',
      mistakeAndFix: { part: 'Motor Bracket Rev A', issue: 'Bore hole printed 1 mm tight', fix: 'Enlarged bore in Rev B OpenSCAD source' },
      teamCredits: ['Ananya'],
      photos,
      includeRepoLink: true,
      includeTeamCredits: true,
      style: 'technical',
    });

    assert.equal(draft.selectedPhotos.length, 5); // max 5 photo cap
    assert.match(draft.text, /ARIS-1 Rover/);
    assert.match(draft.text, /Motor Bracket Rev A/);
    assert.match(draft.text, /Built with Ananya/);
    assert.doesNotMatch(draft.text, /₹|invoice|address/i);
    assert.match(draft.omittedSafetyNotice, /excluded/i);
  });

  it('guards against unconfigured or expired 60-day LinkedIn tokens', () => {
    assert.equal(checkLinkedInPublishReadiness({ configured: false, connected: false }).canAutoPublish, false);
    assert.equal(checkLinkedInPublishReadiness({ configured: true, connected: false }).canAutoPublish, false);
    assert.equal(
      checkLinkedInPublishReadiness(
        { configured: true, connected: true, expiresAtIso: '2026-01-01T00:00:00.000Z' },
        Date.parse('2026-03-10T00:00:00.000Z'),
      ).canAutoPublish,
      false,
    );
    assert.equal(
      checkLinkedInPublishReadiness(
        { configured: true, connected: true, expiresAtIso: '2026-06-01T00:00:00.000Z' },
        Date.parse('2026-03-10T00:00:00.000Z'),
      ).canAutoPublish,
      true,
    );
  });
});
