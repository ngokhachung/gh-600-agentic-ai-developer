let chart;

export function render(root, payload, { escapeHtml, fmtPct }) {
  const { kpis: k, curve, heatmap, mocks, meta } = payload;
  const delta = k.readiness.delta;
  root.innerHTML = `
    ${meta.warnings.length ? `<details class="warn-panel"><summary>⚠ ${meta.warnings.length} data warning(s)</summary>
      <ul>${meta.warnings.map(w => `<li>${escapeHtml(w)}</li>`).join('')}</ul></details>` : ''}
    <div class="kpi-row" style="margin-top:14px">
      <div class="kpi"><span class="label">Hours (30d)</span><b>${k.hours30}</b></div>
      <div class="kpi"><span class="label">Study days (30d)</span><b>${k.studyDays30}</b></div>
      <div class="kpi"><span class="label">Readiness</span>
        <b class="${delta < 0 ? 'badge-bad' : 'badge-ok'}">${fmtPct(k.readiness.actual)} ${delta < 0 ? '▼' : '▲'}</b>
        <span class="label">expected ${fmtPct(k.readiness.expected)}</span></div>
      <div class="kpi"><span class="label">Quiz avg (7d)</span><b>${fmtPct(k.quizAvg7)}</b></div>
      <div class="kpi"><span class="label">Best mock</span><b>${k.mockBest ?? '—'}</b></div>
    </div>
    <div class="card"><h2>Readiness curve — expected vs actual</h2><canvas id="curve" height="90"></canvas></div>
    <div class="grid-2">
      <div class="card"><h2>Study heatmap (12 weeks)</h2>
        <div class="heat">${heatmap.map(h => `<i title="${h.date}: ${h.minutes} min" style="background:${heatColor(h.minutes)}"></i>`).join('')}</div>
      </div>
      <div class="card"><h2>Mock exams</h2>${mocks.length
        ? `<table class="table"><tr><th>Date</th><th>Score</th><th>Weakest domain</th></tr>
           ${mocks.map(x => `<tr><td>${x.date ?? ''}</td><td>${x.score}</td><td>${escapeHtml(x.weakestDomain ?? '')}</td></tr>`).join('')}</table>`
        : `<p class="muted">No mock exams yet — start daily mocks 2 weeks before the exam. Target: ≥80% twice in a row.</p>`}
      </div>
    </div>
    <details class="card"><summary>⚙ Settings</summary>
      <label>Exam date</label>
      <div style="display:flex;gap:8px;max-width:320px">
        <input id="s-exam" type="date" value="${meta.examDate}">
        <button class="btn-secondary" id="s-save">Save</button>
      </div>
      <p class="field-error" id="s-err"></p>
    </details>`;
  root.querySelector('#s-save').addEventListener('click', async () => {
    const { patchConfig } = await import('../api.js');
    try {
      await patchConfig({ examDate: root.querySelector('#s-exam').value });
      location.reload();
    } catch (err) {
      root.querySelector('#s-err').textContent = err.message;
    }
  });
  if (chart) chart.destroy();
  chart = new Chart(document.getElementById('curve'), {
    type: 'line',
    data: {
      labels: curve.labels,
      datasets: [
        { label: 'Expected', data: curve.expected, borderColor: '#9aa2ad', borderDash: [6, 4], pointRadius: 0 },
        { label: 'Actual', data: curve.actual, borderColor: '#2d6cdf', pointRadius: 2, spanGaps: false }
      ]
    },
    options: { scales: { y: { min: 0, max: 100, ticks: { callback: v => v + '%' } } }, animation: false }
  });
}

function heatColor(min) {
  if (!min) return '#e6e8ec';
  if (min < 30) return '#b5d9a8';
  if (min < 60) return '#7cc46a';
  return '#3d9938';
}
