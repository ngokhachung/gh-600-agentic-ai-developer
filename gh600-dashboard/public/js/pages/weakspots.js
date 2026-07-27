import { createWeakSpot, patchWeakSpot } from '../api.js';

export function render(root, payload, { refresh, escapeHtml }) {
  const rows = payload.weakSpots.map(w => `
    <tr style="${w.resolved ? 'opacity:.45' : ''}">
      <td>${escapeHtml(w.concept)}</td><td>${escapeHtml(w.domain ?? '—')}</td>
      <td class="${w.severity === 'High' ? 'badge-bad' : ''}">${w.severity}</td>
      <td>${w.ageDays ?? '—'}d</td><td>${w.reviewCount}</td>
      <td>${w.resolved ? 'resolved' : `<button class="btn-secondary" data-slug="${w.slug}">✓ resolve</button>`}</td>
    </tr>`).join('');
  const domainOpts = payload.domains.map(d => `<option value="${d.id}">${escapeHtml(d.name)}</option>`).join('');
  root.innerHTML = `
    <div class="card">
      <table class="table">
        <tr><th>Concept</th><th>Domain</th><th>Severity</th><th>Age</th><th>Reviews</th><th></th></tr>
        ${rows || '<tr><td colspan="6" class="muted">No weak spots — good sign, or start quizzing.</td></tr>'}
      </table>
    </div>
    <div class="card">
      <h2>Quick add</h2>
      <div class="grid-2">
        <input id="w-concept" placeholder="Concept, e.g. MCP sampling">
        <div style="display:flex;gap:8px">
          <select id="w-domain">${domainOpts}</select>
          <select id="w-sev" style="width:auto"><option>High</option><option selected>Med</option><option>Low</option></select>
          <button class="btn" id="w-add">Add</button>
        </div>
      </div>
    </div>`;
  root.querySelectorAll('[data-slug]').forEach(btn =>
    btn.addEventListener('click', async () => { await patchWeakSpot(btn.dataset.slug, { resolved: true }); refresh(); }));
  root.querySelector('#w-add').addEventListener('click', async () => {
    const concept = root.querySelector('#w-concept').value.trim();
    if (!concept) return;
    await createWeakSpot({ concept, domain: root.querySelector('#w-domain').value, severity: root.querySelector('#w-sev').value });
    refresh();
  });
}
