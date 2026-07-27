export function render(root, payload, { escapeHtml, fmtPct }) {
  const bar = (label, value, color) => value == null ? '' : `
    <div style="display:flex;align-items:center;gap:8px;margin:4px 0">
      <span class="muted" style="width:70px;font-size:12px">${label}</span>
      <div class="bar-track" style="flex:1"><div class="bar-fill" style="width:${Math.min(value, 100)}%;background:${color}"></div></div>
      <span style="width:44px;text-align:right">${fmtPct(value)}</span>
    </div>`;
  root.innerHTML = `<div class="grid-2">` + payload.domains.map(d => `
    <div class="card">
      <h2 style="margin-top:0">${escapeHtml(d.name)}
        <span class="muted" style="font-size:12px">weight ${Math.round(d.weight * 100)}%</span>
        ${d.overconfident ? '<span class="flag">⚠ overconfident</span>' : ''}</h2>
      ${bar('expected', d.expected, '#9aa2ad')}
      ${bar('self-rated', d.selfPct, '#e8a90c')}
      ${bar('quiz avg', d.quizPct, '#2d6cdf')}
      <p>${d.gap == null ? '<span class="muted">no data yet</span>'
        : `Gap: <span class="${d.gap < 0 ? 'badge-bad' : 'badge-ok'}">${d.gap > 0 ? '+' : ''}${Math.round(d.gap)}%</span>`}
        · ${d.openWeakSpots} open weak spot(s)
        · last studied ${d.lastStudied ?? 'never'}</p>
    </div>`).join('') + `</div>`;
}
