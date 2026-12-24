import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canConfirmAccountDeletion,
  MAX_PHOTO_BYTES,
  validatePhotoFileMeta,
  validateUsername,
} from './profile';

test('Username validation enforces lowercase alphanumeric rules', () => {
  assert.equal(validateUsername('Maker_01').ok, true);
  assert.equal(validateUsername('Maker_01').normalized, 'maker_01');
  assert.equal(validateUsername('ab').ok, false);
  assert.equal(validateUsername('bad name!').ok, false);
});

test('Photo validation rejects unsupported MIME types and oversize uploads', () => {
  assert.equal(validatePhotoFileMeta({ type: 'image/webp', size: 150_000 }).ok, true);
  assert.equal(validatePhotoFileMeta({ type: 'image/jpeg', size: MAX_PHOTO_BYTES }).ok, true);
  assert.equal(validatePhotoFileMeta({ type: 'image/svg+xml', size: 1000 }).ok, false);
  assert.equal(validatePhotoFileMeta({ type: 'application/pdf', size: 1000 }).ok, false);
  assert.equal(validatePhotoFileMeta({ type: 'image/png', size: MAX_PHOTO_BYTES + 1 }).ok, false);
});

test('Account deletion requires exact DELETE confirmation and shared-project choice', () => {
  assert.equal(
    canConfirmAccountDeletion({
      typedConfirmation: 'delete',
      hasUnresolvedSharedProjects: false,
    }).ok,
    false
  );
  assert.equal(
    canConfirmAccountDeletion({
      typedConfirmation: 'DELETE',
      hasUnresolvedSharedProjects: true,
    }).ok,
    false
  );
  assert.equal(
    canConfirmAccountDeletion({
      typedConfirmation: 'DELETE',
      hasUnresolvedSharedProjects: true,
      sharedProjectAction: 'transfer',
    }).ok,
    true
  );
});
