const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_PATH = path.join(__dirname, '..', 'config.json');
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PATCHABLE = ['startDate', 'examDate', 'domains'];

function validate(cfg) {
  const errors = [];
  if (!DATE_RE.test(cfg.startDate || '')) errors.push('startDate must be YYYY-MM-DD');
  if (!DATE_RE.test(cfg.examDate || '')) errors.push('examDate must be YYYY-MM-DD');
  if (DATE_RE.test(cfg.startDate || '') && DATE_RE.test(cfg.examDate || '') && cfg.examDate <= cfg.startDate) {
    errors.push('examDate must be after startDate');
  }
  const sum = (cfg.domains || []).reduce((s, d) => s + (d.weight || 0), 0);
  if (Math.abs(sum - 1) > 0.01) errors.push(`domain weights must sum to 1 (got ${sum.toFixed(3)})`);
  for (const d of cfg.domains || []) {
    if (typeof d.target !== 'number' || d.target < 0 || d.target > 100) errors.push(`domain ${d.id}: target must be 0-100`);
  }
  return errors;
}

function loadConfig(configPath = DEFAULT_PATH) {
  const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  return { config: cfg, errors: validate(cfg) };
}

function updateConfig(patch, configPath = DEFAULT_PATH) {
  const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  for (const key of PATCHABLE) if (key in patch) cfg[key] = patch[key];
  const errors = validate(cfg);
  if (errors.length === 0) fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2) + '\n');
  return { config: cfg, errors };
}

module.exports = { loadConfig, updateConfig, DEFAULT_PATH };
