const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vault = require('../lib/vault');

const PARSER = {
  feynmanHeading: 'Feynman',
  journalHeading: 'Nhật ký cuối ngày',
  journalFields: ['Cảm thấy thế nào (1-5):', 'Khó nhất hôm nay:', 'Sẽ điều chỉnh gì ngày mai:']
};

const GOOD_NOTE = `---
tags: [gh600, daily]
date: 2026-07-25
study-minutes: 60
domain-focus: mcp
self-rating: 3
quiz-correct: 7
quiz-total: 10
flashcards-created: 8
flashcards-reviewed: 23
mood: 4
---
# Day

## ✍️ 4. Feynman — Giải thích bằng lời mình (10')

**Chủ đề:** MCP transports

\`\`\`
stdio is local pipes, SSE is server-sent events over HTTP.
\`\`\`

## 🌙 Nhật ký cuối ngày

**Cảm thấy thế nào (1-5):** 4
**Khó nhất hôm nay:** OAuth flow
**Sẽ điều chỉnh gì ngày mai:** review Lab 08
`;

function tmpDailyDir(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gh600-daily-'));
  for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), content);
  return dir;
}

test('parseDailyNotes reads frontmatter and body sections', () => {
  const dir = tmpDailyDir({ '2026-07-25.md': GOOD_NOTE });
  const { days, warnings } = vault.parseDailyNotes(dir, PARSER);
  assert.strictEqual(warnings.length, 0);
  assert.strictEqual(days.length, 1);
  const d = days[0];
  assert.strictEqual(d.date, '2026-07-25');
  assert.strictEqual(d.minutes, 60);
  assert.strictEqual(d.domain, 'mcp');
  assert.strictEqual(d.selfRating, 3);
  assert.strictEqual(d.quizCorrect, 7);
  assert.strictEqual(d.quizTotal, 10);
  assert.match(d.feynman, /stdio is local pipes/);
  assert.strictEqual(d.hardest, 'OAuth flow');
  assert.strictEqual(d.adjust, 'review Lab 08');
});

test('parseDailyNotes skips non-date filenames and warns on bad frontmatter', () => {
  const dir = tmpDailyDir({
    '2026-05-21-EXAMPLE.md': GOOD_NOTE,
    '2026-07-24.md': '---\nstudy-minutes: [broken\n---\nbody',
    '2026-07-25.md': GOOD_NOTE
  });
  const { days, warnings } = vault.parseDailyNotes(dir, PARSER);
  assert.strictEqual(days.length, 1); // EXAMPLE skipped, broken warned
  assert.strictEqual(warnings.length, 1);
  assert.match(warnings[0], /2026-07-24/);
});

test('parseDailyNotes tolerates missing fields as null/0', () => {
  const dir = tmpDailyDir({ '2026-07-23.md': '---\ndate: 2026-07-23\nstudy-minutes: 30\n---\nbody' });
  const { days } = vault.parseDailyNotes(dir, PARSER);
  assert.strictEqual(days[0].selfRating, null);
  assert.strictEqual(days[0].quizTotal, 0);
  assert.strictEqual(days[0].feynman, null);
});

const TEMPLATE = `<%*
const date = tp.date.now("YYYY-MM-DD")
-%>
---
tags: [gh600, daily]
date: <% date %>
day: <% dayOfWeek %>
study-minutes: 0
domain-focus:
self-rating:
quiz-correct:
quiz-total:
---
# 📅 <% date %> — <% dayOfWeek %>

[[<% yesterday %>|⬅️]] | [[<% tomorrow %>|➡️]]

## ✍️ 4. Feynman — Giải thích bằng lời mình (10')

\`\`\`
[Viết ở đây]
\`\`\`

## 🃏 6. Flashcard tạo mới hôm nay

Q::A
<!--SR:!2026-05-22,1,250-->

## 🌙 Nhật ký cuối ngày

**Cảm thấy thế nào (1-5):**
**Khó nhất hôm nay:**
**Sẽ điều chỉnh gì ngày mai:**
`;

function tmpSetup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gh600-up-'));
  const dir = path.join(root, 'daily'); fs.mkdirSync(dir);
  const backupDir = path.join(root, 'bak'); fs.mkdirSync(backupDir);
  const templatePath = path.join(root, 'Daily-Template.md');
  fs.writeFileSync(templatePath, TEMPLATE);
  return { dir, backupDir, templatePath };
}

test('upsertDailyNote creates note from template with substituted variables', () => {
  const { dir, backupDir, templatePath } = tmpSetup();
  const r = vault.upsertDailyNote({
    dir, templatePath, backupDir, parserCfg: PARSER, date: '2026-07-27',
    fields: { 'study-minutes': 45, 'domain-focus': 'mcp', 'self-rating': 3 },
    sections: { feynman: 'My explanation.', hardest: 'auth', adjust: 'redo lab', mood: 4 }
  });
  assert.strictEqual(r.created, true);
  const text = fs.readFileSync(r.file, 'utf8');
  assert.doesNotMatch(text, /<%/);               // no Templater syntax left
  assert.match(text, /# 📅 2026-07-27 — Monday/); // date + weekday substituted
  assert.match(text, /\[\[2026-07-26\|/);          // yesterday link
  const { days } = vault.parseDailyNotes(dir, PARSER);
  assert.strictEqual(days[0].minutes, 45);
  assert.strictEqual(days[0].feynman, 'My explanation.');
  assert.strictEqual(days[0].hardest, 'auth');
});

test('upsertDailyNote updates fields but preserves flashcards and unrelated body byte-for-byte', () => {
  const { dir, backupDir, templatePath } = tmpSetup();
  vault.upsertDailyNote({ dir, templatePath, backupDir, parserCfg: PARSER, date: '2026-07-27', fields: {}, sections: {} });
  const before = fs.readFileSync(path.join(dir, '2026-07-27.md'), 'utf8');
  vault.upsertDailyNote({
    dir, templatePath, backupDir, parserCfg: PARSER, date: '2026-07-27',
    fields: { 'quiz-correct': 7, 'quiz-total': 10 }, sections: {}
  });
  const after = fs.readFileSync(path.join(dir, '2026-07-27.md'), 'utf8');
  const flashSection = t => t.slice(t.indexOf('## 🃏'), t.indexOf('## 🌙'));
  assert.strictEqual(flashSection(after), flashSection(before)); // SR lines untouched
  const { days } = vault.parseDailyNotes(dir, PARSER);
  assert.strictEqual(days[0].quizCorrect, 7);
});

test('upsertDailyNote writes one .bak per file per day', () => {
  const { dir, backupDir, templatePath } = tmpSetup();
  const args = { dir, templatePath, backupDir, parserCfg: PARSER, date: '2026-07-27', fields: { 'study-minutes': 10 }, sections: {} };
  vault.upsertDailyNote(args);           // creation — no bak needed
  vault.upsertDailyNote(args);           // first modification — bak
  vault.upsertDailyNote({ ...args, fields: { 'study-minutes': 20 } }); // second — no new bak
  const baks = fs.readdirSync(backupDir).filter(f => f.endsWith('.bak'));
  assert.strictEqual(baks.length, 1);
});

test('createWeakSpot + parseWeakSpots + patchWeakSpot round-trip', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gh600-ws-'));
  const { slug } = vault.createWeakSpot(dir, { concept: 'MCP OAuth Flow', domain: 'mcp', severity: 'High' });
  assert.strictEqual(slug, 'mcp-oauth-flow');
  vault.createWeakSpot(dir, { concept: 'MCP OAuth Flow', domain: 'mcp', severity: 'High' }); // collision
  let { spots } = vault.parseWeakSpots(dir);
  assert.strictEqual(spots.length, 2);
  assert.ok(spots.some(s => s.slug === 'mcp-oauth-flow-2'));
  vault.patchWeakSpot(dir, 'mcp-oauth-flow', { resolved: true, reviewCountDelta: 1 });
  ({ spots } = vault.parseWeakSpots(dir));
  const s = spots.find(x => x.slug === 'mcp-oauth-flow');
  assert.strictEqual(s.resolved, true);
  assert.strictEqual(s.reviewCount, 1);
});

test('listLessons builds theory/labs tree with titles', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gh600-lessons-'));
  fs.mkdirSync(path.join(root, 'Theory')); fs.mkdirSync(path.join(root, 'Labs'));
  fs.writeFileSync(path.join(root, 'Theory', 'Week-03-MCP-Deep-Dive.md'), '# 🔥 Week 3 — MCP Deep Dive\nbody');
  fs.writeFileSync(path.join(root, 'Labs', 'Lab-07-GitHub-MCP-VSCode.md'), '# Lab 07\nbody');
  const tree = vault.listLessons(root, { 'Week-03': ['Lab-07'] });
  assert.strictEqual(tree.theory[0].id, 'Week-03-MCP-Deep-Dive');
  assert.match(tree.theory[0].title, /MCP Deep Dive/);
  assert.doesNotMatch(tree.theory[0].title, /^🔥/);
  assert.strictEqual(tree.labs.length, 1);
  assert.deepStrictEqual(tree.relatedLabs['Week-03'], ['Lab-07']);
});

test('parseMockExams reads mock exam files with score, date, weakest-domain, mock-number', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gh600-mocks-'));
  fs.writeFileSync(path.join(dir, '2026-07-20.md'), `---
date: 2026-07-20
score: 72
weakest-domain: mcp
mock-number: 1
---
Mock 1 content`);
  fs.writeFileSync(path.join(dir, '2026-07-15.md'), `---
date: 2026-07-15
score: 68
weakest-domain: gpt
mock-number: 0
---
Mock 0 content`);
  fs.writeFileSync(path.join(dir, 'no-score.md'), `---
date: 2026-07-18
---
This has no score, should be skipped`);
  const mocks = vault.parseMockExams(dir);
  assert.strictEqual(mocks.length, 2);
  assert.strictEqual(mocks[0].date, '2026-07-15');
  assert.strictEqual(mocks[0].score, 68);
  assert.strictEqual(mocks[0].mockNumber, 0);
  assert.strictEqual(mocks[1].date, '2026-07-20');
  assert.strictEqual(mocks[1].score, 72);
  assert.strictEqual(mocks[1].weakestDomain, 'mcp');
});
