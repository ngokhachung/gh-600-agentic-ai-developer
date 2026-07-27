const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../server');

let server, base, root;

before(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'gh600-apiroot-'));
  const sys = path.join(root, 'gh600-study-system');
  for (const d of ['01-Daily', '04-Weak-Spots', '05-Mock-Exam', 'Templates', '00-System']) {
    fs.mkdirSync(path.join(sys, d), { recursive: true });
  }
  fs.writeFileSync(path.join(sys, 'Templates', 'Daily-Template.md'),
    '---\ndate: <% date %>\nstudy-minutes: 0\n---\n# <% date %>\n\n## ✍️ Feynman\n\n```\n[x]\n```\n\n## 🌙 Nhật ký cuối ngày\n\n**Cảm thấy thế nào (1-5):** \n**Khó nhất hôm nay:** \n**Sẽ điều chỉnh gì ngày mai:** \n');
  const lessons = path.join(root, 'gh600-training-en');
  fs.mkdirSync(path.join(lessons, 'Theory'), { recursive: true });
  fs.mkdirSync(path.join(lessons, 'Labs'), { recursive: true });
  fs.writeFileSync(path.join(lessons, 'Theory', 'Week-01-Foundations.md'), '# Week 1\ncontent');
  fs.writeFileSync(path.join(sys, '00-System', 'Prompt-Library.md'), `# Library
## 📝 PROMPT 1 — Sinh Quiz Scenario từ Note (dùng hàng ngày)
\`\`\`
Bạn là examiner. [PASTE NỘI DUNG NOTE]
\`\`\`
## 🎁 BONUS — Prompt Tiếng Anh
\`\`\`
Generate questions on [TOPIC]. Reference: [PASTE NOTE]
\`\`\`
`);
  const cfgFile = path.join(root, 'config.json');
  const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config.json'), 'utf8'));
  cfg.paths.studySystem = './gh600-study-system';
  cfg.paths.lessons = './gh600-training-en';
  cfg.paths.promptLibrary = './gh600-study-system/00-System/Prompt-Library.md';
  fs.writeFileSync(cfgFile, JSON.stringify(cfg));
  const app = createApp({ configPath: cfgFile, rootDir: root, runClaude: async () => JSON.stringify({ mcq: [{ q: 'Q', options: ['a','b','c','d'], correct: 0, explanations: ['','','',''], difficulty: 'easy' }], open: [], cloze: [] }) });
  await new Promise(r => { server = app.listen(0, '127.0.0.1', r); });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise(resolve => server.close(resolve));
  fs.rmSync(root, { recursive: true, force: true });
});

test('POST /api/daily/:date validates then creates, GET /api/dashboard reflects it', async () => {
  let res = await fetch(`${base}/api/daily/2026-07-27`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ studyMinutes: 999, selfRating: 9 })
  });
  assert.strictEqual(res.status, 400);
  const { errors } = await res.json();
  assert.ok(errors.studyMinutes && errors.selfRating);

  res = await fetch(`${base}/api/daily/2026-07-27`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ studyMinutes: 60, domainFocus: 'mcp', selfRating: 3, quizCorrect: 7, quizTotal: 10, feynman: 'test refl' })
  });
  assert.strictEqual(res.status, 200);
  const dash = await (await fetch(`${base}/api/dashboard`)).json();
  assert.strictEqual(dash.days.length, 1);
  assert.strictEqual(dash.days[0].minutes, 60);
  assert.ok(dash.kpis.readiness.actual > 0);
});

test('weak spot create + patch + 404', async () => {
  let res = await fetch(`${base}/api/weak-spots`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ concept: 'Sampling', domain: 'mcp', severity: 'High' })
  });
  const { slug } = await res.json();
  assert.strictEqual(slug, 'sampling');
  res = await fetch(`${base}/api/weak-spots/${slug}`, {
    method: 'PATCH', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ resolved: true })
  });
  assert.strictEqual(res.status, 200);
  res = await fetch(`${base}/api/weak-spots/nope`, {
    method: 'PATCH', headers: { 'content-type': 'application/json' }, body: '{}'
  });
  assert.strictEqual(res.status, 404);
});

test('GET /api/lessons and PATCH /api/config', async () => {
  const lessons = await (await fetch(`${base}/api/lessons`)).json();
  assert.strictEqual(lessons.theory[0].id, 'Week-01-Foundations');
  let res = await fetch(`${base}/api/config`, {
    method: 'PATCH', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ examDate: '2026-10-01' })
  });
  assert.strictEqual((await res.json()).config.examDate, '2026-10-01');
  res = await fetch(`${base}/api/config`, {
    method: 'PATCH', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ examDate: 'garbage' })
  });
  assert.strictEqual(res.status, 400);
});

test('quiz generate → poll → submit end-to-end with stubbed CLI', async () => {
  let res = await fetch(`${base}/api/quiz/generate`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ files: ['Week-01-Foundations'], type: 'prompt1', language: 'en', topic: 'Foundations' })
  });
  assert.strictEqual(res.status, 200);
  const { jobId } = await res.json();
  let job;
  for (let i = 0; i < 20; i++) {
    job = await (await fetch(`${base}/api/quiz/job/${jobId}`)).json();
    if (job.status !== 'pending') break;
    await new Promise(r => setTimeout(r, 25));
  }
  assert.strictEqual(job.status, 'done');
  res = await fetch(`${base}/api/quiz/submit`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ quiz: job.quiz, answers: { mcq: [0], cloze: [], open: [] },
      meta: { date: '2026-07-27', domain: 'mcp', topic: 'Foundations' } })
  });
  const result = await res.json();
  assert.strictEqual(result.score, 1);
  assert.match(result.file, /Quiz-2026-07-27-foundations\.md$/);
  const dash = await (await fetch(`${base}/api/dashboard`)).json();
  assert.strictEqual(dash.days.find(d => d.date === '2026-07-27').quizCorrect, 1);
});
