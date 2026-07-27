import { getLessons, generateQuiz, getQuizJob, submitQuiz, createWeakSpot } from '../api.js';

let state = { phase: 'setup', quiz: null, answers: null, meta: {}, prompt: null, result: null };
let pollId;

export function render(root, payload, helpers) {
  clearInterval(pollId);
  pollId = null;
  if (state.phase === 'setup') renderSetup(root, payload, helpers);
  else if (state.phase === 'taking') renderTaking(root, payload, helpers);
  else renderResults(root, payload, helpers);
}

async function renderSetup(root, payload, helpers) {
  const { escapeHtml } = helpers;
  root.innerHTML = '<div class="card"><p class="muted">Loading lessons…</p></div>';
  const tree = await getLessons();
  const worst = payload.domains?.[0] || {};
  const opt = l => `<option value="${l.id}">${escapeHtml(l.title)}</option>`;
  root.innerHTML = `
    <div class="grid-2">
      <div class="card">
        <h2>1 · Pick lesson</h2>
        <label>Lesson</label>
        <select id="q-lesson">
          <optgroup label="Theory">${(tree.theory || []).map(opt).join('')}</optgroup>
          <optgroup label="Labs">${(tree.labs || []).map(opt).join('')}</optgroup>
        </select>
        <label><input type="checkbox" id="q-labs" style="width:auto"> include related labs</label>
        ${worst.gap != null && worst.gap < 0 ? `<p class="muted">💡 Suggested: ${escapeHtml(worst.name)} (worst gap ${Math.round(worst.gap)}%)</p>` : ''}
      </div>
      <div class="card">
        <h2>2 · Quiz type</h2>
        <label><input type="radio" name="q-type" value="prompt1" checked style="width:auto"> Daily scenario quiz (3 MCQ + 1 open + 5 cloze)</label>
        <label><input type="radio" name="q-type" value="prompt3" style="width:auto"> Mock exam — 20 questions</label>
        <label><input type="radio" name="q-type" value="prompt9" style="width:auto"> Weekly self-test — 10 questions</label>
        <label><input type="radio" name="q-type" value="bonus" style="width:auto"> English drill — 5 MCQ</label>
        <label>Language</label>
        <select id="q-lang" style="width:auto"><option value="en">English</option><option value="vn">Vietnamese</option></select>
        <p><button class="btn" id="q-gen">⚡ Generate quiz</button></p>
        <p class="muted" id="q-status"></p>
        <div id="q-fallback"></div>
      </div>
    </div>`;
  root.querySelector('#q-gen').addEventListener('click', async () => {
    const genBtn = root.querySelector('#q-gen');
    const status = root.querySelector('#q-status');
    const lessonSel = root.querySelector('#q-lesson');
    const lessonId = lessonSel.value;
    const files = [lessonId];
    if (root.querySelector('#q-labs').checked) {
      const weekKey = Object.keys(tree.relatedLabs).find(k => lessonId.startsWith(k));
      for (const labPrefix of tree.relatedLabs[weekKey] || []) {
        const lab = tree.labs.find(l => l.id.startsWith(labPrefix));
        if (lab) files.push(lab.id);
      }
    }
    const type = root.querySelector('input[name="q-type"]:checked').value;
    const topic = lessonSel.selectedOptions[0].textContent;
    state.meta = { date: payload.meta.today, domain: guessDomain(lessonId, payload.domains), topic };
    genBtn.disabled = true;
    try {
      status.textContent = '⏳ Claude is writing your quiz… (~30–60s)';
      const { jobId, prompt } = await generateQuiz({ files, type, language: root.querySelector('#q-lang').value, topic });
      state.prompt = prompt;
      pollId = setInterval(async () => {
        const job = await getQuizJob(jobId);
        if (job.status === 'done') {
          clearInterval(pollId);
          pollId = null;
          startQuiz(job.quiz, root, payload, helpers);
        } else if (job.status === 'error') {
          clearInterval(pollId);
          pollId = null;
          status.textContent = `✗ ${job.message}`;
          genBtn.disabled = false;
          showFallback(root, payload, helpers);
        }
      }, 3000);
    } catch (err) {
      clearInterval(pollId);
      pollId = null;
      status.textContent = `✗ ${err.message}`;
      genBtn.disabled = false;
      showFallback(root, payload, helpers);
    }
  });
}

function guessDomain(lessonId, domains) {
  const map = { 'Week-01': 'architecture', 'Week-02': 'architecture', 'Week-03': 'mcp', 'Week-04': 'mcp',
    'Week-05': 'memory', 'Week-06': 'multi-agent', 'Week-07': 'guardrails', 'Week-08': null };
  const key = Object.keys(map).find(k => lessonId.startsWith(k));
  return key ? map[key] : null;
}

function showFallback(root, payload, helpers) {
  root.querySelector('#q-fallback').innerHTML = `
    <details class="warn-panel"><summary>Manual fallback — copy prompt, paste AI response</summary>
      <textarea rows="4" readonly>${helpers.escapeHtml(state.prompt || 'Generate again to get the prompt.')}</textarea>
      <label>Paste the AI's JSON response here</label>
      <textarea id="q-paste" rows="4"></textarea>
      <p><button class="btn-secondary" id="q-parse">Parse pasted quiz</button></p>
    </details>`;
  root.querySelector('#q-parse').addEventListener('click', () => {
    const raw = root.querySelector('#q-paste').value;
    const first = raw.indexOf('{'), last = raw.lastIndexOf('}');
    try {
      startQuiz(JSON.parse(raw.slice(first, last + 1)), root, payload, helpers);
    } catch (e) { console.warn('Quiz parse failed:', e); alert('Could not parse JSON from the pasted text.'); }
  });
}

function startQuiz(quiz, root, payload, helpers) {
  state.quiz = quiz;
  state.answers = {
    mcq: (quiz.mcq || []).map(() => null),
    cloze: (quiz.cloze || []).map(c => [...c.text.matchAll(/\{\{c\d+::(.*?)\}\}/g)].map(() => '')),
    open: (quiz.open || []).map(() => false)
  };
  state.phase = 'taking';
  render(root, payload, helpers);
}

function renderTaking(root, payload, helpers) {
  const { escapeHtml } = helpers;
  const q = state.quiz;
  root.innerHTML = `
    ${(q.mcq || []).map((m, i) => `
      <div class="card" data-mcq="${i}">
        <h2>Question ${i + 1}/${q.mcq.length} · ${escapeHtml(m.difficulty || '')}</h2>
        <p>${escapeHtml(m.q)}</p>
        ${m.options.map((o, j) => `<p><label style="display:flex;gap:8px;align-items:start;cursor:pointer">
          <input type="radio" name="mcq-${i}" value="${j}" style="width:auto"> <span>${'ABCD'[j]}. ${escapeHtml(o)}</span></label></p>`).join('')}
        <div class="expl muted" hidden></div>
      </div>`).join('')}
    ${(q.cloze || []).map((c, i) => `
      <div class="card"><h2>Cloze ${i + 1}/${q.cloze.length}</h2>
        <p>${clozeInputs(c.text, i, escapeHtml)}</p></div>`).join('')}
    ${(q.open || []).map((o, i) => `
      <div class="card" data-open="${i}"><h2>Open question</h2>
        <p>${escapeHtml(o.q)}</p>
        <textarea rows="4" placeholder="Your approach…"></textarea>
        <p><button class="btn-secondary reveal">Reveal key points</button></p>
        <div class="kp" hidden><ul>${(o.keyPoints || []).map(k => `<li>${escapeHtml(k)}</li>`).join('')}</ul>
          <label><input type="checkbox" class="selfmark" style="width:auto"> I covered the key points (self-mark ✓)</label></div>
      </div>`).join('')}
    <p><button class="btn" id="q-submit">Submit quiz</button></p>`;
  root.querySelectorAll('[data-mcq]').forEach(card => {
    const i = Number(card.dataset.mcq);
    card.querySelectorAll('input[type=radio]').forEach(r => r.addEventListener('change', () => {
      state.answers.mcq[i] = Number(r.value);
      const expl = card.querySelector('.expl');
      expl.hidden = false;
      expl.innerHTML = `💡 ${helpers.escapeHtml(state.quiz.mcq[i].explanations?.[Number(r.value)] || '')}`;
    }));
  });
  root.querySelectorAll('.cloze-in').forEach(inp => inp.addEventListener('input', () => {
    state.answers.cloze[Number(inp.dataset.ci)][Number(inp.dataset.cj)] = inp.value;
  }));
  root.querySelectorAll('[data-open]').forEach(card => {
    const i = Number(card.dataset.open);
    card.querySelector('.reveal').addEventListener('click', () => { card.querySelector('.kp').hidden = false; });
    card.querySelector('.selfmark').addEventListener('change', e => { state.answers.open[i] = e.target.checked; });
  });
  root.querySelector('#q-submit').addEventListener('click', async () => {
    state.result = await submitQuiz({ quiz: state.quiz, answers: state.answers, meta: state.meta });
    state.phase = 'results';
    render(root, payload, helpers);
  });
}

function clozeInputs(text, i, escapeHtml) {
  let j = 0;
  return escapeHtml(text).replace(/\{\{c\d+::.*?\}\}/g, () =>
    `<input class="cloze-in" data-ci="${i}" data-cj="${j++}" style="width:130px;display:inline-block">`);
}

function renderResults(root, payload, helpers) {
  const { escapeHtml } = helpers;
  const r = state.result;
  root.innerHTML = `
    <div class="grid-2">
      <div class="card" style="text-align:center">
        <h2>Score</h2>
        <p style="font-size:32px;font-weight:700">${r.score} / ${r.total}
          <span class="${r.total > 0 && r.score / r.total >= 0.7 ? 'badge-ok' : 'badge-bad'}">${r.total > 0 ? Math.round(r.score / r.total * 100) : 0}%</span></p>
        <p class="muted">Saved to ${escapeHtml(r.file.split(/[\\/]/).pop())} · daily note updated</p>
      </div>
      <div class="card">
        <h2>Wrong answers</h2>
        ${r.wrong.length ? r.wrong.map((w, i) => `
          <p>✗ ${escapeHtml(w.kind)} ${w.index + 1} — expected: <b>${escapeHtml(w.expected)}</b>
          <button class="btn-secondary ws-add" data-i="${i}">+ weak spot</button></p>`).join('')
          : '<p class="badge-ok">Perfect score 🎉</p>'}
      </div>
    </div>
    <p><button class="btn" id="q-again">🔁 New quiz</button>
       <a class="btn-secondary" href="#/today" style="text-decoration:none">Done → Today</a></p>`;
  root.querySelectorAll('.ws-add').forEach(btn => btn.addEventListener('click', async () => {
    const w = r.wrong[Number(btn.dataset.i)];
    await createWeakSpot({ concept: w.expected.slice(0, 60), domain: state.meta.domain, severity: 'High' });
    btn.textContent = '✓ added';
    btn.disabled = true;
  }));
  root.querySelector('#q-again').addEventListener('click', () => {
    state = { phase: 'setup', quiz: null, answers: null, meta: {}, prompt: null, result: null };
    render(root, payload, helpers);
  });
}
