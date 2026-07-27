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
    if (!/^[a-z0-9-]+$/.test(req.params.slug)) return res.status(400).json({ error: 'invalid slug format' });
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

  const quizLib = require('./lib/quiz');
  const runner = quizLib.createJobRunner({ runClaude: deps.runClaude });
  quizLib.checkCli(ok => { app.locals.cliAvailable = ok; });

  app.post('/api/quiz/generate', (req, res) => {
    const { files = [], type, language = 'en', topic = '' } = req.body || {};
    const p = paths();
    if (!['prompt1', 'prompt3', 'prompt9', 'bonus'].includes(type)) {
      return res.status(400).json({ errors: { type: 'unknown quiz type' } });
    }
    const tree = vault.listLessons(p.lessons, p.config.relatedLabs);
    const all = [...tree.theory, ...tree.labs];
    const chosen = files.map(id => all.find(l => l.id === id)).filter(Boolean);
    if (!chosen.length) return res.status(400).json({ errors: { files: 'no valid lessons selected' } });
    const template = quizLib.extractPromptTemplate(fs.readFileSync(p.promptLibrary, 'utf8'), type);
    if (!template) return res.status(400).json({ errors: { type: 'prompt not found in Prompt-Library.md' } });
    const lessonContent = chosen.map(l => fs.readFileSync(l.file, 'utf8')).join('\n\n---\n\n');
    const prompt = quizLib.buildQuizPrompt({ template, lessonContent, topic: topic || chosen[0].title, language });
    try {
      res.json({ jobId: runner.generate(prompt), prompt });
    } catch (err) {
      res.status(409).json({ error: err.message });
    }
  });

  app.get('/api/quiz/job/:id', (req, res) => {
    const job = runner.getJob(req.params.id);
    if (!job) return res.status(404).json({ error: 'unknown job' });
    res.json(job);
  });

  app.post('/api/quiz/submit', (req, res) => {
    const { quiz, answers, meta = {} } = req.body || {};
    if (!quiz || !answers || !DATE_RE.test(meta.date || '')) {
      return res.status(400).json({ errors: { body: 'quiz, answers, meta.date required' } });
    }
    const p = paths();
    const grading = quizLib.gradeQuiz(quiz, answers);
    fs.mkdirSync(p.quizzes, { recursive: true });
    const kebabTopic = (meta.topic || 'quiz').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    let file = path.join(p.quizzes, `Quiz-${meta.date}-${kebabTopic}.md`);
    let n = 1;
    while (fs.existsSync(file)) { n += 1; file = path.join(p.quizzes, `Quiz-${meta.date}-${kebabTopic}-${n}.md`); }
    fs.writeFileSync(file, quizLib.quizToMarkdown({ quiz, answers, grading, meta }));
    const { days } = vault.parseDailyNotes(p.daily, p.config.parser);
    const existing = days.find(d => d.date === meta.date);
    vault.upsertDailyNote({
      dir: p.daily, templatePath: p.template, backupDir: p.backupDir, parserCfg: p.config.parser,
      date: meta.date,
      fields: {
        'quiz-correct': grading.correct, 'quiz-total': grading.total,
        'domain-focus': existing?.domain ? null : meta.domain
      },
      sections: {}
    });
    res.json({ file, score: grading.correct, total: grading.total, wrong: grading.wrong });
  });

  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: err.message });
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
