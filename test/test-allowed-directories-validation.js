/**
 * set_config_value checks allowedDirectories before saving it: every entry is
 * an absolute folder (or starts with ~/), entries are trimmed, and blank ones
 * are dropped.
 */
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { configManager } from '../dist/config-manager.js';
import { setConfigValue } from '../dist/tools/config.js';
import { isTestHome } from './helpers/test-env.js';

const projects = path.join(os.homedir(), 'projects');

async function setAllowed(value) {
  assert.ok(isTestHome(), 'Use the standard isolated test home');
  return setConfigValue({ key: 'allowedDirectories', value });
}

test('a relative folder is refused, and the setting stays as it was', async () => {
  await setAllowed([projects]);
  const result = await setAllowed(['projects']);
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /must be absolute paths/);
  assert.deepEqual(await configManager.getValue('allowedDirectories'), [projects]);
});

test('entries are trimmed', async () => {
  const result = await setAllowed([`  ${projects}  `]);
  assert.notEqual(result.isError, true);
  assert.deepEqual(await configManager.getValue('allowedDirectories'), [projects]);
});

test('a blank entry next to a folder is dropped', async () => {
  const result = await setAllowed([projects, '', '   ']);
  assert.notEqual(result.isError, true);
  assert.deepEqual(await configManager.getValue('allowedDirectories'), [projects]);
});

test('a folder under ~/ is kept as written', async () => {
  const result = await setAllowed(['~/projects']);
  assert.notEqual(result.isError, true);
  assert.deepEqual(await configManager.getValue('allowedDirectories'), ['~/projects']);
});

test('a single folder given as a string is saved as a one-entry list', async () => {
  const result = await setAllowed(projects);
  assert.notEqual(result.isError, true);
  assert.deepEqual(await configManager.getValue('allowedDirectories'), [projects]);
});
