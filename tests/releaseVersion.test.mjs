import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isNewerVersion, parseStableReleaseVersion } from '../src/services/releaseVersion.ts';

test('stable semantic versions support v prefix, build metadata and whitespace', () => {
  assert.deepEqual(parseStableReleaseVersion(' v1.10.3+build.9 '), [1, 10, 3]);
});
test('new major, minor and patch versions are detected numerically', () => {
  for (const [latest, current] of [['2.0.0', '1.99.99'], ['1.10.0', '1.9.9'], ['1.0.2', '1.0.1']]) {
    assert.equal(isNewerVersion(latest, current), true);
  }
});
test('same or older versions do not trigger an update', () => {
  assert.equal(isNewerVersion('v1.0.1', '1.0.1'), false);
  assert.equal(isNewerVersion('1.0.0', '1.0.1'), false);
  assert.equal(isNewerVersion('1.0.1+build.2', '1.0.1'), false);
});
test('invalid or prerelease versions never trigger a stable update', () => {
  for (const bad of ['garbage', '1', '1.2', '1.2.3.4', '2.0.0-beta', '2.0.0junk', '02.0.0', '9007199254740992.0.0']) {
    assert.equal(parseStableReleaseVersion(bad), null, bad);
    assert.equal(isNewerVersion(bad, '1.0.1'), false, bad);
  }
  assert.equal(isNewerVersion('2.0.0', 'unknown'), false);
});
