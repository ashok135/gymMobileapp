import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toFirestoreValue, toFirestoreFields, fromFirestoreFields, fromFirestoreValue } from '../src/services/firestore-mapper.ts';

test('nested workout data round-trips through Firestore REST values', () => {
  const sample = { completed: true, workouts: { today: [{ sets: 3, weight: 12.5, name: 'Squat' }] }, notes: null };
  assert.deepEqual(fromFirestoreFields(toFirestoreFields(sample)), sample);
});
test('integers, decimals and invalid numbers use correct Firestore representations', () => {
  assert.deepEqual(toFirestoreValue(3), { integerValue: '3' });
  assert.deepEqual(toFirestoreValue(2.5), { doubleValue: 2.5 });
  assert.deepEqual(toFirestoreValue(NaN), { nullValue: null });
  assert.deepEqual(toFirestoreValue(Infinity), { nullValue: null });
});
test('undefined map fields and array entries are omitted', () => {
  assert.deepEqual(toFirestoreFields({ missing: undefined, present: 0 }), { present: { integerValue: '0' } });
  assert.deepEqual(fromFirestoreValue(toFirestoreValue([undefined, 'a'])), ['a']);
});
test('empty maps, arrays and timestamp values decode correctly', () => {
  assert.deepEqual(fromFirestoreFields(undefined), {});
  assert.deepEqual(fromFirestoreValue({ arrayValue: {} }), []);
  assert.equal(fromFirestoreValue({ timestampValue: '2026-12-21T00:00:00Z' }), '2026-12-21T00:00:00Z');
});
