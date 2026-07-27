const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { loadConfig, updateConfig } = require('../lib/config');

function tmpConfig(overrides = {}) {
  const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config.json'), 'utf8'));
  const cfg = { ...base, ...overrides };
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gh600-')), 'config.json');
  fs.writeFileSync(file, JSON.stringify(cfg));
  return file;
}

test('loadConfig returns valid seed config with no errors', () => {
  const { config, errors } = loadConfig(tmpConfig());
  assert.strictEqual(errors.length, 0);
  assert.strictEqual(config.domains.length, 6);
});

test('loadConfig reports bad dates and exam-before-start', () => {
  const { errors } = loadConfig(tmpConfig({ startDate: 'nope', examDate: '2020-01-01' }));
  assert.ok(errors.some(e => e.includes('startDate')));
});

test('loadConfig reports examDate must be after startDate', () => {
  const { errors } = loadConfig(tmpConfig({ startDate: '2026-07-27', examDate: '2026-07-01' }));
  assert.ok(errors.some(e => e.includes('examDate must be after startDate')));
});

test('loadConfig reports weights not summing to 1', () => {
  const bad = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config.json'), 'utf8'));
  bad.domains[0].weight = 0.9;
  const file = tmpConfig({ domains: bad.domains });
  const { errors } = loadConfig(file);
  assert.ok(errors.some(e => e.includes('weight')));
});

test('updateConfig merges only allowed keys and persists', () => {
  const file = tmpConfig();
  const { config } = updateConfig({ examDate: '2026-10-15', port: 9999 }, file);
  assert.strictEqual(config.examDate, '2026-10-15');
  assert.strictEqual(config.port, 3600); // port not patchable
  const reread = loadConfig(file).config;
  assert.strictEqual(reread.examDate, '2026-10-15');
});
