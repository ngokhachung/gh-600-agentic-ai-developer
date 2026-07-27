export function render(root, payload, { escapeHtml }) {
  const entries = payload.days
    .filter(d => d.feynman || d.hardest || d.adjust)
    .sort((a, b) => b.date.localeCompare(a.date));
  const domains = [...new Set(entries.map(e => e.domain).filter(Boolean))];
  root.innerHTML = `
    <div class="card">
      <select id="r-dom" style="width:auto"><option value="">All domains</option>
        ${domains.map(x => `<option>${escapeHtml(x)}</option>`).join('')}</select>
      <label style="display:inline"><input type="checkbox" id="r-low" style="width:auto"> low-rated only (≤2★)</label>
    </div>
    <div id="r-list"></div>`;
  const draw = () => {
    const dom = root.querySelector('#r-dom').value;
    const low = root.querySelector('#r-low').checked;
    const shown = entries.filter(e => (!dom || e.domain === dom) && (!low || (e.selfRating != null && e.selfRating <= 2)));
    root.querySelector('#r-list').innerHTML = shown.length ? shown.map(e => `
      <div class="card refl">
        <b>${e.date}</b> · ${escapeHtml(e.domain ?? '—')}
        · <span class="stars">${'★'.repeat(e.selfRating || 0)}${'☆'.repeat(5 - (e.selfRating || 0))}</span>
        ${e.quizTotal ? `· quiz ${e.quizCorrect}/${e.quizTotal}` : ''}
        ${e.feynman ? `<p>${escapeHtml(e.feynman)}</p>` : ''}
        ${e.hardest ? `<p class="muted">Hardest: ${escapeHtml(e.hardest)}</p>` : ''}
        ${e.adjust ? `<p class="muted">Adjust: ${escapeHtml(e.adjust)}</p>` : ''}
        <a href="obsidian://open?file=${encodeURIComponent('gh600-study-system/01-Daily/' + e.date)}">open in Obsidian</a>
      </div>`).join('') : '<p class="muted">No reflections match.</p>';
  };
  root.querySelector('#r-dom').addEventListener('change', draw);
  root.querySelector('#r-low').addEventListener('change', draw);
  draw();
}
