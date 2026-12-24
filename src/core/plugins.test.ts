import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isUnsafePath,
  isValidCommitSha,
  isValidPublicGithubUrl,
  SAMPLE_PLUGIN_MANIFEST,
  validatePluginManifest,
} from './plugins';

test('Sample plugin manifest passes strict validation', () => {
  const res = validatePluginManifest(SAMPLE_PLUGIN_MANIFEST);
  assert.equal(res.valid, true);
  assert.equal(res.errors.length, 0);
});

test('Plugin validator blocks unsafe paths, missing fields, and denied secret access', () => {
  assert.equal(isUnsafePath('../secret/key'), true);
  assert.equal(isUnsafePath('/etc/passwd'), true);
  assert.equal(isUnsafePath('C:\\Windows\\System32\\cmd.exe'), true);
  assert.equal(isUnsafePath('skills/bom/SKILL.md'), false);

  const badTraversal = validatePluginManifest({
    ...SAMPLE_PLUGIN_MANIFEST,
    entryFiles: ['../../outside.js'],
  });
  assert.equal(badTraversal.valid, false);
  assert.ok(badTraversal.errors.some((e) => e.includes('Unsafe path')));

  const badSecret = validatePluginManifest({
    ...SAMPLE_PLUGIN_MANIFEST,
    type: 'mcp',
    command: 'node run.js --key=$GEMINI_API_KEY',
  });
  assert.equal(badSecret.valid, false);
  assert.ok(badSecret.errors.some((e) => e.includes('secrets')));

  const badPerm = validatePluginManifest({
    ...SAMPLE_PLUGIN_MANIFEST,
    permissions: ['shell_root'],
  });
  assert.equal(badPerm.valid, false);
});

test('MCP plugins emit explicit non-sandbox warning', () => {
  const res = validatePluginManifest({
    ...SAMPLE_PLUGIN_MANIFEST,
    type: 'mcp',
    command: 'npx my-mcp-server@1.0.0',
  });
  assert.equal(res.valid, true);
  assert.ok(res.warnings.some((w) => w.includes('NOT a sandbox')));
});

test('Commit SHA and GitHub URL validation enforce safe pinned installs', () => {
  assert.equal(isValidCommitSha('a4f92c1'), true);
  assert.equal(isValidCommitSha('main'), false);
  assert.equal(isValidPublicGithubUrl('https://github.com/rupy-ai/example-plugin'), true);
  assert.equal(isValidPublicGithubUrl('http://evil.com/rupy-ai/plugin'), false);
});
