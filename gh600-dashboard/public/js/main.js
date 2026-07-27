import { getDashboard } from './api.js';
import * as placeholder from './pages/placeholder.js';
import * as progress from './pages/progress.js';
import * as today from './pages/today.js';

const PAGES = {
  today: { title: '✍️ Today', mod: today },
  progress: { title: '📈 Progress', mod: progress },
  domains: { title: '🎯 Domains', mod: placeholder },
  quiz: { title: '🧠 Quiz', mod: placeholder },
  reflections: { title: '📝 Reflections', mod: placeholder },
  weakspots: { title: '🪨 Weak Spots', mod: placeholder }
};

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export const fmtPct = v => v == null ? '—' : `${Math.round(v)}%`;

function currentRoute() {
  const r = location.hash.replace('#/', '');
  return PAGES[r] ? r : 'progress';
}

function renderNav(route, payload) {
  const links = Object.entries(PAGES)
    .map(([r, p]) => `<a href="#/${r}" class="${r === route ? 'on' : ''}">${p.title}</a>`)
    .join('');
  const k = payload?.kpis;
  const meta = payload
    ? `<span class="meta">📅 ${payload.meta.daysToExam} days to exam · 🔥 ${k.streak}</span>`
    : '';
  document.getElementById('nav').innerHTML = links + meta;
}

async function navigate() {
  const route = currentRoute();
  const root = document.getElementById('app');
  try {
    const payload = await getDashboard();
    renderNav(route, payload);
    PAGES[route].mod.render(root, payload, { refresh: navigate, escapeHtml, fmtPct });
  } catch (err) {
    renderNav(route, null);
    root.innerHTML = `<div class="card badge-bad">Failed to load: ${escapeHtml(err.message)}. Is the server running?</div>`;
  }
}

window.addEventListener('hashchange', navigate);
if (!location.hash) location.hash = '#/progress';
navigate();
