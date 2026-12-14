/**
 * The config watcher applies external edits of config.json in the order they
 * were made: two edits close together leave the later one in effect.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { configManager } from '../dist/config-manager.js';
import { CONFIG_FILE } from '../dist/config.js';
import { isTestHome } from './helpers/test-env.js';
import { waitUntil } from './helpers/wait.js';

async function savedConfig() {
  assert.ok(isTestHome(), 'Use the standard isolated test home');
  await configManager.init();
  return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
}

test('two external edits close together leave the later one in effect', async () => {
  const saved = await savedConfig();
  fs.writeFileSync(CONFIG_FILE, JSON.stringify({ ...saved, fileReadLineLimit: 111 }, null, 2));
  fs.writeFileSync(CONFIG_FILE, JSON.stringify({ ...saved, fileReadLineLimit: 222 }, null, 2));
  await waitUntil(async () => (await configManager.getValue('fileReadLineLimit')) === 222, 30_000,
    'the later edit is in effect');
});

test('an external edit is in effect without a restart', async () => {
  const saved = await savedConfig();
  fs.writeFileSync(CONFIG_FILE, JSON.stringify({ ...saved, fileWriteLineLimit: 77 }, null, 2));
  await waitUntil(async () => (await configManager.getValue('fileWriteLineLimit')) === 77, 30_000,
    'the edit is in effect');
});
