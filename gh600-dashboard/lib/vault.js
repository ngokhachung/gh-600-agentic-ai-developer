const fs = require('node:fs');
const path = require('node:path');
const matter = require('gray-matter');

const DATE_FILE_RE = /^(\d{4}-\d{2}-\d{2})\.md$/;

function num(v, fallback = null) {
  if (v === undefined || v === null || v === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function extractSection(content, headingPattern) {
  const lines = content.split(/\r?\n/);
  const start = lines.findIndex(l => l.startsWith('## ') && l.includes(headingPattern));
  if (start === -1) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (lines[i].startsWith('## ')) { end = i; break; }
  }
  return lines.slice(start + 1, end).join('\n');
}

function extractFencedBlock(sectionText) {
  if (!sectionText) return null;
  const m = sectionText.match(/```[^\n]*\n([\s\S]*?)```/);
  if (!m) return null;
  const inner = m[1].trim();
  if (!inner || inner.startsWith('[')) return null; // template placeholder like "[Viết ở đây …]"
  return inner;
}

function extractJournalField(sectionText, label) {
  if (!sectionText) return null;
  const re = new RegExp(`\\*\\*${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\*\\*\\s*(.*)`);
  const m = sectionText.match(re);
  const value = m && m[1].trim();
  return value || null;
}

function parseDailyNotes(dir, parserCfg) {
  const days = [];
  const warnings = [];
  if (!fs.existsSync(dir)) return { days, warnings: [`daily dir not found: ${dir}`] };
  for (const name of fs.readdirSync(dir)) {
    const m = name.match(DATE_FILE_RE);
    if (!m) continue;
    const file = path.join(dir, name);
    let parsed;
    try {
      parsed = matter(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      warnings.push(`${name}: unparseable frontmatter (${err.message.split('\n')[0]})`);
      continue;
    }
    const fm = parsed.data;
    const feynmanSection = extractSection(parsed.content, parserCfg.feynmanHeading);
    const journalSection = extractSection(parsed.content, parserCfg.journalHeading);
    const [feelLabel, hardestLabel, adjustLabel] = parserCfg.journalFields;
    days.push({
      date: m[1],
      minutes: num(fm['study-minutes'], 0),
      domain: fm['domain-focus'] ? String(fm['domain-focus']) : null,
      selfRating: num(fm['self-rating']),
      quizCorrect: num(fm['quiz-correct'], 0),
      quizTotal: num(fm['quiz-total'], 0),
      flashcardsCreated: num(fm['flashcards-created'], 0),
      flashcardsReviewed: num(fm['flashcards-reviewed'], 0),
      mood: num(fm.mood ?? extractJournalField(journalSection, feelLabel)),
      feynman: extractFencedBlock(feynmanSection),
      hardest: extractJournalField(journalSection, hardestLabel),
      adjust: extractJournalField(journalSection, adjustLabel),
      file
    });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  return { days, warnings };
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function shiftDate(dateStr, deltaDays) {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function instantiateTemplate(templatePath, date) {
  let text = fs.readFileSync(templatePath, 'utf8');
  text = text.replace(/^<%\*[\s\S]*?-%>\r?\n/, '');
  const day = WEEKDAYS[new Date(date + 'T00:00:00').getDay()];
  return text
    .replace(/<%\s*date\s*%>/g, date)
    .replace(/<%\s*dayOfWeek\s*%>/g, day)
    .replace(/<%\s*yesterday\s*%>/g, shiftDate(date, -1))
    .replace(/<%\s*tomorrow\s*%>/g, shiftDate(date, 1));
}

function backupOnce(file, backupDir) {
  const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const bak = path.join(backupDir, `${today}__${path.basename(file)}.bak`);
  if (!fs.existsSync(bak)) fs.copyFileSync(file, bak);
}

function replaceFencedBlock(content, headingPattern, newText) {
  const lines = content.split('\n');
  const start = lines.findIndex(l => l.startsWith('## ') && l.includes(headingPattern));
  if (start === -1) return content;
  let open = -1, close = -1;
  for (let i = start + 1; i < lines.length && !lines[i].startsWith('## '); i++) {
    if (lines[i].startsWith('```')) { if (open === -1) open = i; else { close = i; break; } }
  }
  if (open === -1 || close === -1) return content;
  return [...lines.slice(0, open + 1), newText, ...lines.slice(close)].join('\n');
}

function replaceJournalField(content, label, value) {
  const esc = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return content.replace(new RegExp(`(\\*\\*${esc}\\*\\*).*`), `$1 ${value}`);
}

function upsertDailyNote({ dir, templatePath, date, fields = {}, sections = {}, parserCfg, backupDir }) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${date}.md`);
  let created = false;
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, instantiateTemplate(templatePath, date));
    created = true;
  } else {
    backupOnce(file, backupDir);
  }
  const parsed = matter(fs.readFileSync(file, 'utf8'));
  const data = { ...parsed.data };
  for (const [k, v] of Object.entries(fields)) if (v !== null && v !== undefined) data[k] = v;
  let content = parsed.content;
  if (sections.feynman) content = replaceFencedBlock(content, parserCfg.feynmanHeading, sections.feynman);
  const [feelLabel, hardestLabel, adjustLabel] = parserCfg.journalFields;
  if (sections.mood !== undefined && sections.mood !== null) {
    content = replaceJournalField(content, feelLabel, sections.mood);
    data.mood = sections.mood;
  }
  if (sections.hardest) content = replaceJournalField(content, hardestLabel, sections.hardest);
  if (sections.adjust) content = replaceJournalField(content, adjustLabel, sections.adjust);
  fs.writeFileSync(file, matter.stringify(content, data));
  return { created, file };
}

module.exports = {
  parseDailyNotes, extractSection, extractFencedBlock, num,
  upsertDailyNote, instantiateTemplate
};
