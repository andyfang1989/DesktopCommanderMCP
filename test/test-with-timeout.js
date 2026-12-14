/**
 * withTimeout: a default, null included, is returned on timeout and on
 * failure; without one, a timeout rejects with an Error naming the operation.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { withTimeout } from '../dist/utils/withTimeout.js';

const never = () => new Promise(() => {});

test('a result in time is returned as it is', async () => {
  assert.equal(await withTimeout(Promise.resolve('read'), 1_000, 'Fast operation'), 'read');
});

test('without a default, a timeout rejects with an Error naming the operation', async () => {
  await assert.rejects(withTimeout(never(), 20, 'Slow operation'), (error) => {
    assert.ok(error instanceof Error);
    assert.match(error.message, /Slow operation timed out after 0.02 seconds/);
    return true;
  });
});

test('without a default, a failure rejects with the operation\'s own error', async () => {
  const failure = new Error('EACCES: permission denied');
  await assert.rejects(withTimeout(Promise.reject(failure), 1_000, 'Failing operation'), failure);
});

test('null is a default like any other: a timeout returns it', async () => {
  assert.equal(await withTimeout(never(), 20, 'Slow operation', null), null);
});

test('a default is returned when the operation fails', async () => {
  assert.deepEqual(await withTimeout(Promise.reject(new Error('gone')), 1_000, 'Failing operation', []), []);
});
