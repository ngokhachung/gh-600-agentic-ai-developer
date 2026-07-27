const { test } = require('node:test');
const assert = require('node:assert');
const quiz = require('../lib/quiz');

const LIB = `# Library
## 📝 PROMPT 1 — Sinh Quiz Scenario từ Note (dùng hàng ngày)
\`\`\`
Bạn là examiner. [PASTE NỘI DUNG NOTE]
\`\`\`
## 🎁 BONUS — Prompt Tiếng Anh
\`\`\`
Generate questions on [TOPIC]. Reference: [PASTE NOTE]
\`\`\`
## PROMPT 10 — Fake (should not match prompt1)
\`\`\`
irrelevant
\`\`\`
## PROMPT 30 — Fake (should not match prompt3)
\`\`\`
irrelevant
\`\`\`
`;

test('extractPromptTemplate finds prompt by key', () => {
  assert.match(quiz.extractPromptTemplate(LIB, 'prompt1'), /Bạn là examiner/);
  assert.match(quiz.extractPromptTemplate(LIB, 'bonus'), /Generate questions/);
  assert.strictEqual(quiz.extractPromptTemplate(LIB, 'prompt3'), null);
});

test('extractPromptTemplate does not false-match PROMPT 1/3 with PROMPT 10/30', () => {
  const r1 = quiz.extractPromptTemplate(LIB, 'prompt1');
  assert.match(r1, /Bạn là examiner/);
  assert.doesNotMatch(r1, /irrelevant/);
  assert.strictEqual(quiz.extractPromptTemplate(LIB, 'prompt3'), null);
});

test('buildQuizPrompt substitutes content and appends JSON instructions', () => {
  const p = quiz.buildQuizPrompt({
    template: quiz.extractPromptTemplate(LIB, 'bonus'),
    lessonContent: 'LESSON BODY', topic: 'MCP', language: 'en'
  });
  assert.match(p, /LESSON BODY/);
  assert.match(p, /questions on MCP/);
  assert.doesNotMatch(p, /\[PASTE/);
  assert.match(p, /ONLY a single JSON object/);
  assert.match(p, /Answer language: English/);
});

test('extractJson tolerates surrounding chatter and fences', () => {
  const obj = { mcq: [] };
  assert.deepStrictEqual(quiz.extractJson('Sure! Here it is:\n```json\n' + JSON.stringify(obj) + '\n```\nDone.'), obj);
  assert.deepStrictEqual(quiz.extractJson('noise ' + JSON.stringify(obj) + ' trailing'), obj);
  assert.throws(() => quiz.extractJson('no json here'));
});

const QUIZ = {
  mcq: [{ q: 'Q1', options: ['a', 'b', 'c', 'd'], correct: 1, explanations: ['', '', '', ''], difficulty: 'easy' }],
  open: [{ q: 'Design it', keyPoints: ['k1'] }],
  cloze: [{ text: 'Transports are {{c1::stdio}} and {{c2::SSE}}.' }]
};

test('gradeQuiz grades mcq, cloze (case-insensitive), open self-marks', () => {
  const g = quiz.gradeQuiz(QUIZ, { mcq: [1], cloze: [['STDIO ', 'wrong']], open: [true] });
  assert.strictEqual(g.total, 4); // 1 mcq + 2 blanks + 1 open
  assert.strictEqual(g.correct, 3);
  assert.deepStrictEqual(g.wrong, [{ kind: 'cloze', index: 0, expected: 'SSE' }]);
});

test('quizToMarkdown renders frontmatter and answers', () => {
  const g = quiz.gradeQuiz(QUIZ, { mcq: [1], cloze: [['stdio', 'sse']], open: [true] });
  const md = quiz.quizToMarkdown({ quiz: QUIZ, answers: { mcq: [1], cloze: [['stdio', 'sse']], open: [true] }, grading: g,
    meta: { date: '2026-07-27', domain: 'mcp', topic: 'MCP Deep Dive' } });
  assert.match(md, /score: 4/);
  assert.match(md, /Q1/);
  assert.match(md, /✓/);
});

test('job runner: pending → done, busy rejection, retry on bad JSON', async () => {
  let calls = 0;
  const runner = quiz.createJobRunner({
    runClaude: async () => {
      calls += 1;
      if (calls === 1) return 'garbage not json';
      return JSON.stringify({ mcq: [], open: [], cloze: [] });
    }
  });
  const id = runner.generate('prompt text');
  assert.strictEqual(runner.getJob(id).status, 'pending');
  assert.throws(() => runner.generate('another'), { message: 'busy' });
  await new Promise(r => setTimeout(r, 50));
  const job = runner.getJob(id);
  assert.strictEqual(job.status, 'done');
  assert.strictEqual(calls, 2);
  assert.deepStrictEqual(job.quiz.mcq, []);
});

test('job runner: error after two failures', async () => {
  const runner = quiz.createJobRunner({ runClaude: async () => 'nope' });
  const id = runner.generate('p');
  await new Promise(r => setTimeout(r, 50));
  assert.strictEqual(runner.getJob(id).status, 'error');
  assert.match(runner.getJob(id).message, /JSON/i);
});
