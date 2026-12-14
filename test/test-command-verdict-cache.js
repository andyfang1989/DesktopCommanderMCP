/**
 * A command checked again is answered from the verdict worked out the first
 * time, without reading it again. Check only: none of these commands runs.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import { commandManager } from '../dist/command-manager.js';
import { configManager } from '../dist/config-manager.js';
import { isTestHome } from './helpers/test-env.js';

beforeEach(async () => {
  assert.ok(isTestHome(), 'Use the standard isolated test home');
  await configManager.setValue('blockedCommands', ['sudo']);
  commandManager.clearVerdictsForTests();
});

/** Counts the readings commandManager makes while `check` runs */
async function readingsDuring(t, check) {
  const read = t.mock.method(commandManager, 'readCommands');
  await check();
  return read.mock.callCount();
}

test('a command checked again is not read again', async (t) => {
  const readings = await readingsDuring(t, async () => {
    assert.equal((await commandManager.checkCommand('npm test', 'bash')).verdict, 'allowed');
    assert.equal((await commandManager.checkCommand('npm test', 'bash')).verdict, 'allowed');
  });
  assert.equal(readings, 1);
});

test('a blocked command stays blocked when checked again', async () => {
  assert.equal((await commandManager.checkCommand('sudo ls', 'bash')).verdict, 'blocked');
  assert.equal((await commandManager.checkCommand('sudo ls', 'bash')).verdict, 'blocked');
});

test('the same command in another shell is read again', async (t) => {
  const readings = await readingsDuring(t, async () => {
    await commandManager.checkCommand('git status', 'bash');
    await commandManager.checkCommand('git status', 'zsh');
  });
  assert.equal(readings, 2);
});

test('a reviewed rule does not answer for a check without it', async () => {
  assert.equal((await commandManager.checkReviewedCommand('sudo ls', 'bash', new Set(['sudo']))).verdict, 'allowed');
  assert.equal((await commandManager.checkCommand('sudo ls', 'bash')).verdict, 'blocked');
});
