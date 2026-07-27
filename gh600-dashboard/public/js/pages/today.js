import { postDaily } from '../api.js';

export function render(root, payload, { refresh, escapeHtml }) {
  const today = payload.meta.today;
  const d = payload.days.find(x => x.date === today) || {};
  const worst = payload.domains[0] || {};
  let rating = d.selfRating || 0;
  const domainOpts = payload.domains
    .map(x => `<option value="${x.id}" ${d.domain === x.id ? 'selected' : ''}>${escapeHtml(x.name)}</option>`)
    .join('');
  const check = (ok, label) => `<div>${ok ? '☑' : '☐'} ${label}</div>`;
  root.innerHTML = `
    <div class="grid-2" style="grid-template-columns: 3fr 1fr">
      <div class="card">
        <h2>${today} — daily log</h2>
        <div class="grid-2">
          <div><label>Study minutes</label><input id="f-min" type="number" min="0" max="600" value="${d.minutes || ''}"></div>
          <div><label>Domain</label><select id="f-dom"><option value="">—</option>${domainOpts}</select></div>
        </div>
        <label>Understanding self-rating (3 = can explain with notes)</label>
        <div class="stars" id="f-stars"></div>
        <div class="grid-2">
          <div><label>Quiz correct</label><input id="f-qc" type="number" min="0" value="${d.quizTotal ? d.quizCorrect : ''}"></div>
          <div><label>Quiz total</label><input id="f-qt" type="number" min="0" value="${d.quizTotal || ''}"></div>
        </div>
        <div class="grid-2">
          <div><label>Flashcards created</label><input id="f-fc" type="number" min="0" value="${d.flashcardsCreated || ''}"></div>
          <div><label>Flashcards reviewed</label><input id="f-fr" type="number" min="0" value="${d.flashcardsReviewed || ''}"></div>
        </div>
        <label>✍️ Feynman — explain today's topic from memory</label>
        <textarea id="f-fey" rows="5">${escapeHtml(d.feynman || '')}</textarea>
        <label>Hardest thing today</label><input id="f-hard" value="${escapeHtml(d.hardest || '')}">
        <label>What to adjust tomorrow</label><input id="f-adj" value="${escapeHtml(d.adjust || '')}">
        <label>Mood (1-5)</label><input id="f-mood" type="number" min="1" max="5" value="${d.mood || ''}">
        <p><button class="btn" id="f-save">💾 Save → 01-Daily/${today}.md</button>
        <span id="f-msg" class="muted"></span></p>
        <div id="f-errors"></div>
      </div>
      <div>
        <div class="card"><h2>Checklist</h2>
          ${check(d.flashcardsReviewed > 0, 'SRS review')}
          ${check(d.minutes > 0, 'Read / study')}
          ${check(d.quizTotal > 0, 'Quiz')}
          ${check(!!d.feynman, 'Feynman')}
          ${check(d.flashcardsCreated > 0, 'New flashcards')}
        </div>
        <div class="card"><h2>Suggested focus</h2>
          <p>${worst.gap != null && worst.gap < 0
            ? `🔥 <b>${escapeHtml(worst.name)}</b> — gap ${Math.round(worst.gap)}%, weight ${Math.round(worst.weight * 100)}%`
            : 'No gap data yet — log a few days first.'}</p>
        </div>
      </div>
    </div>`;

  const starsEl = root.querySelector('#f-stars');
  const drawStars = () => {
    starsEl.innerHTML = [1, 2, 3, 4, 5].map(i => `<span data-v="${i}">${i <= rating ? '★' : '☆'}</span>`).join('');
  };
  starsEl.addEventListener('click', e => {
    const v = Number(e.target.dataset.v || 0);
    if (v) { rating = v === rating ? 0 : v; drawStars(); }
  });
  drawStars();

  root.querySelector('#f-save').addEventListener('click', async () => {
    const btn = root.querySelector('#f-save');
    const msg = root.querySelector('#f-msg');
    const errorsEl = root.querySelector('#f-errors');
    errorsEl.innerHTML = '';
    btn.disabled = true;
    try {
      const num = id => { const v = root.querySelector(id).value; return v === '' ? null : Number(v); };
      const str = id => root.querySelector(id).value.trim() || null;
      const body = {
        studyMinutes: num('#f-min'), domainFocus: str('#f-dom'), selfRating: rating || null,
        quizCorrect: num('#f-qc'), quizTotal: num('#f-qt'),
        flashcardsCreated: num('#f-fc'), flashcardsReviewed: num('#f-fr'),
        mood: num('#f-mood'), feynman: str('#f-fey'), hardest: str('#f-hard'), adjust: str('#f-adj')
      };
      msg.textContent = 'Saving…';
      await postDaily(today, body);
      msg.textContent = '✓ Saved';
      setTimeout(refresh, 400);
    } catch (err) {
      msg.textContent = '';
      let errors = {};
      try { errors = JSON.parse(err.message); } catch { errors = { save: err.message }; }
      errorsEl.innerHTML =
        Object.entries(errors).map(([f, m]) => `<p class="field-error">${f}: ${escapeHtml(m)}</p>`).join('');
    } finally {
      btn.disabled = false;
    }
  });
}
