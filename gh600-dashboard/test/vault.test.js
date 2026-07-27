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
