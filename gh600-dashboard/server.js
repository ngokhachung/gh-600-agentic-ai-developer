const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const express = require('express');
const { loadConfig, updateConfig } = require('./lib/config');
const vault = require('./lib/vault');
const metrics = require('./lib/metrics');

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function createApp(deps = {}) {
  const configPath = deps.configPath;
  const rootDir = deps.rootDir || __dirname;
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use(express.static(path.join(__dirname, 'public')));
  app.use('/vendor', express.static(path.join(__dirname, 'node_modules', 'chart.js', 'dist')));

  const paths = () => {
    const { config } = loadConfig(configPath);
    const sys = path.resolve(rootDir, config.paths.studySystem);
    return {
      config,
      daily: path.join(sys, '01-Daily'),
      weakSpots: path.join(sys, '04-Weak-Spots'),
      mocks: path.join(sys, '05-Mock-Exam'),
      quizzes: path.join(sys, '03-Quiz'),
      template: path.join(sys, 'Templates', 'Daily-Template.md'),
      lessons: path.resolve(rootDir, config.paths.lessons),
      promptLibrary: path.resolve(rootDir, config.paths.promptLibrary),
      backupDir: (() => { const p = path.join(os.tmpdir(), 'gh600-dashboard-bak'); fs.mkdirSync(p, { recursive: true }); return p; })()
    };
  };

  app.get('/api/health', (req, res) => {
    const { errors } = loadConfig(configPath);
    res.json({ ok: true, configErrors: errors, cliAvailable: app.locals.cliAvailable ?? null });
  });

  app.get('/api/dashboard', (req, res) => {
    const p = paths();
    const { config, errors: configErrors } = loadConfig(configPath);
    const { days, warnings: w1 } = vault.parseDailyNotes(p.daily, config.parser);
    const { spots, warnings: w2 } = vault.parseWeakSpots(p.weakSpots);
    const mocks = vault.parseMockExams(p.mocks);
    const payload = metrics.buildDashboard(
      { days, spots, mocks, warnings: [...configErrors, ...w1, ...w2] }, config, todayStr());
    res.json(payload);
  });

  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  app.post('/api/daily/:date', (req, res) => {
    const b = req.body || {};
    const errors = {};
    if (!DATE_RE.test(req.params.date)) errors.date = 'must be YYYY-MM-DD';
    const intIn = (v, lo, hi) => v == null || (Number.isInteger(v) && v >= lo && v <= hi);
    if (!intIn(b.studyMinutes, 0, 600)) errors.studyMinutes = 'must be integer 0-600';
    if (!intIn(b.selfRating, 1, 5)) errors.selfRating = 'must be integer 1-5';
    if (!intIn(b.quizCorrect, 0, 200)) errors.quizCorrect = 'must be integer 0-200';
    if (!intIn(b.quizTotal, 0, 200)) errors.quizTotal = 'must be integer 0-200';
    if (!intIn(b.mood, 1, 5)) errors.mood = 'must be integer 1-5';
    const { config } = loadConfig(configPath);
    if (b.domainFocus != null && !config.domains.some(d => d.id === b.domainFocus)) {
      errors.domainFocus = `must be one of: ${config.domains.map(d => d.id).join(', ')}`;
    }
    if (Object.keys(errors).length) return res.status(400).json({ errors });
    const p = paths();
    const result = vault.upsertDailyNote({
      dir: p.daily, templatePath: p.template, backupDir: p.backupDir, parserCfg: config.parser,
      date: req.params.date,
      fields: {
        'study-minutes': b.studyMinutes, 'domain-focus': b.domainFocus, 'self-rating': b.selfRating,
        'quiz-correct': b.quizCorrect, 'quiz-total': b.quizTotal,
        'flashcards-created': b.flashcardsCreated, 'flashcards-reviewed': b.flashcardsReviewed
      },
      sections: { feynman: b.feynman, hardest: b.hardest, adjust: b.adjust, mood: b.mood }
    });
    res.json(result);
  });

  app.post('/api/weak-spots', (req, res) => {
    const { concept, domain, severity } = req.body || {};
    if (!concept) return res.status(400).json({ errors: { concept: 'required' } });
    res.json(vault.createWeakSpot(paths().weakSpots, { concept, domain: domain || null, severity: severity || 'Med' }));
  });

  app.patch('/api/weak-spots/:slug', (req, res) => {
    const r = vault.patchWeakSpot(paths().weakSpots, req.params.slug, req.body || {});
    if (!r.ok) return res.status(404).json({ error: 'not found' });
    res.json(r);
  });

  app.get('/api/lessons', (req, res) => {
    const p = paths();
    res.json(vault.listLessons(p.lessons, p.config.relatedLabs));
  });

  app.patch('/api/config', (req, res) => {
    const { config, errors } = updateConfig(req.body || {}, configPath);
    if (errors.length) return res.status(400).json({ config, errors });
    res.json({ config, errors });
  });

  return app;
}

if (require.main === module) {
  const { config } = loadConfig();
  const app = createApp();
  app.listen(config.port, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${config.port}/`;
    console.log(`GH-600 dashboard running at ${url}`);
    if (process.argv.includes('--open') && process.platform === 'win32') {
      require('node:child_process').exec(`start ${url}`);
    }
  });
}

module.exports = { createApp };
