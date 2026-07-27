const { spawn, exec } = require('node:child_process');
const crypto = require('node:crypto');

const PROMPT_HEADINGS = {
  prompt1: 'PROMPT 1', prompt3: 'PROMPT 3', prompt9: 'PROMPT 9', bonus: 'BONUS'
};

const JSON_INSTRUCTIONS = `

IMPORTANT OUTPUT FORMAT — ignore any earlier formatting instructions:
Return ONLY a single JSON object, no markdown, no commentary, matching exactly:
{
  "mcq":  [{ "q": "...", "options": ["...","...","...","..."], "correct": 0, "explanations": ["...","...","...","..."], "difficulty": "easy|medium|hard" }],
  "open": [{ "q": "...", "keyPoints": ["..."] }],
  "cloze": [{ "text": "sentence with {{c1::hidden-term}} markers" }]
}
Omitted question types must be empty arrays.`;

function extractPromptTemplate(libraryText, key) {
  const marker = PROMPT_HEADINGS[key];
  if (!marker) return null;
  const lines = libraryText.split(/\r?\n/);
  const re = new RegExp('\\b' + marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b');
  const start = lines.findIndex(l => l.startsWith('## ') && re.test(l));
  if (start === -1) return null;
  const rest = lines.slice(start + 1).join('\n');
  const m = rest.match(/```[^\n]*\n([\s\S]*?)```/);
  return m ? m[1].trim() : null;
}

function buildQuizPrompt({ template, lessonContent, topic = '', language = 'en' }) {
  let p = template
    .replace(/\[[^\]]*PASTE[^\]]*\]/g, `"""\n${lessonContent}\n"""`)
    .replace(/\[(TOPIC|LIST DOMAIN\/TOPIC)[^\]]*\]/g, topic);
  p += `\n\nAnswer language: ${language === 'vn' ? 'Vietnamese' : 'English'}.`;
  p += JSON_INSTRUCTIONS;
  return p;
}

function extractJson(text) {
  const fence = text.match(/```json\s*\n([\s\S]*?)```/);
  if (fence) return JSON.parse(fence[1]);
  const first = text.indexOf('{');
  const last = text.lastIndexOf('}');
  if (first === -1 || last <= first) throw new Error('no JSON object found in output');
  return JSON.parse(text.slice(first, last + 1));
}

const CLOZE_RE = /\{\{c\d+::(.*?)\}\}/g;

function clozeAnswers(text) {
  return [...text.matchAll(CLOZE_RE)].map(m => m[1]);
}

function gradeQuiz(quiz, answers) {
  let correct = 0, total = 0;
  const wrong = [];
  (quiz.mcq || []).forEach((q, i) => {
    total += 1;
    if (answers.mcq?.[i] === q.correct) correct += 1;
    else wrong.push({ kind: 'mcq', index: i, expected: q.options[q.correct] });
  });
  (quiz.cloze || []).forEach((c, i) => {
    const expected = clozeAnswers(c.text);
    expected.forEach((exp, j) => {
      total += 1;
      const got = (answers.cloze?.[i]?.[j] || '').trim().toLowerCase();
      if (got === exp.trim().toLowerCase()) correct += 1;
      else wrong.push({ kind: 'cloze', index: i, expected: exp });
    });
  });
  (quiz.open || []).forEach((q, i) => {
    total += 1;
    if (answers.open?.[i]) correct += 1;
    else wrong.push({ kind: 'open', index: i, expected: (q.keyPoints || []).join('; ') });
  });
  return { correct, total, wrong };
}

function quizToMarkdown({ quiz, answers, grading, meta }) {
  const lines = [
    '---',
    'tags: [gh600, quiz]',
    `date: ${meta.date}`,
    `domain: ${meta.domain || ''}`,
    `topic: "${meta.topic || ''}"`,
    `score: ${grading.correct}`,
    `total: ${grading.total}`,
    '---',
    '',
    `# Quiz — ${meta.topic || meta.date} (${grading.correct}/${grading.total})`,
    ''
  ];
  (quiz.mcq || []).forEach((q, i) => {
    const mine = answers.mcq?.[i];
    lines.push(`## MCQ ${i + 1} ${mine === q.correct ? '✓' : '✗'}`, '', q.q, '');
    q.options.forEach((opt, j) => {
      const marks = [j === q.correct ? '**(correct)**' : '', j === mine ? '← your answer' : ''].filter(Boolean).join(' ');
      lines.push(`- ${'ABCD'[j]}. ${opt} ${marks}`.trim());
    });
    lines.push('', `> ${q.explanations?.[q.correct] || ''}`, '');
  });
  (quiz.cloze || []).forEach((c, i) => {
    lines.push(`## Cloze ${i + 1}`, '', c.text.replace(CLOZE_RE, '**$1**'),
      `Your answers: ${(answers.cloze?.[i] || []).join(', ')}`, '');
  });
  (quiz.open || []).forEach((q, i) => {
    lines.push(`## Open ${i + 1} ${answers.open?.[i] ? '✓ (self-marked)' : '✗'}`, '', q.q, '',
      'Key points:', ...(q.keyPoints || []).map(k => `- ${k}`), '');
  });
  return lines.join('\n');
}

function defaultRunClaude(prompt, timeoutMs) {
  return new Promise((resolve, reject) => {
    const child = spawn('claude', ['-p'], { shell: true, windowsHide: true });
    let out = '', err = '';
    const timer = setTimeout(() => { child.kill(); reject(new Error('claude CLI timed out')); }, timeoutMs);
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { err += d; });
    child.on('error', e => { clearTimeout(timer); reject(e); });
    child.on('close', code => {
      clearTimeout(timer);
      if (code === 0) resolve(out);
      else reject(new Error(`claude exited ${code}: ${err.slice(0, 300)}`));
    });
    child.stdin.write(prompt);
    child.stdin.end();
  });
}

function createJobRunner({ runClaude, timeoutMs = 180000 } = {}) {
  const run = runClaude || (p => defaultRunClaude(p, timeoutMs));
  const jobs = new Map();
  let active = null;

  function generate(prompt) {
    if (active && jobs.get(active)?.status === 'pending') throw new Error('busy: a quiz is already generating');
    const id = crypto.randomUUID();
    jobs.set(id, { status: 'pending' });
    active = id;
    (async () => {
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const output = await run(prompt);
          const parsed = extractJson(output);
          jobs.set(id, { status: 'done', quiz: parsed });
          return;
        } catch (err) {
          if (attempt === 2) {
            jobs.set(id, { status: 'error', message: `Quiz generation failed (JSON/CLI): ${err.message.slice(0, 300)}` });
          }
        }
      }
    })();
    return id;
  }

  return { generate, getJob: id => jobs.get(id) || null };
}

function checkCli(cb) {
  exec('claude --version', { windowsHide: true }, err => cb(!err));
}

module.exports = {
  extractPromptTemplate, buildQuizPrompt, extractJson, clozeAnswers, gradeQuiz, quizToMarkdown,
  createJobRunner, checkCli, defaultRunClaude
};
