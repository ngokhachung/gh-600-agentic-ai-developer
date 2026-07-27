function daysBetween(a, b) {
  return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
}

function avg(nums) {
  return nums.length ? nums.reduce((s, n) => s + n, 0) / nums.length : null;
}

function expectedPercent(domain, dateStr, cfg) {
  const total = daysBetween(cfg.startDate, cfg.examDate);
  if (total <= 0) return 0;
  const frac = Math.min(Math.max(daysBetween(cfg.startDate, dateStr) / total, 0), 1);
  return domain.target * frac;
}

function signalEntries(days, domainId, asOf, windowDays = 14) {
  const withSignal = d => d.selfRating != null || d.quizTotal > 0;
  const inWindow = days.filter(d => d.domain === domainId && d.date <= asOf
    && daysBetween(d.date, asOf) < windowDays && withSignal(d));
  if (inWindow.length >= 2) return inWindow;
  return days.filter(d => d.domain === domainId && d.date <= asOf && withSignal(d));
}

function domainActual(entries, cfg) {
  const selfPct = avg(entries.filter(e => e.selfRating != null).map(e => (e.selfRating / 5) * 100));
  const quizPct = avg(entries.filter(e => e.quizTotal > 0).map(e => (e.quizCorrect / e.quizTotal) * 100));
  let actual = null;
  if (selfPct != null && quizPct != null) actual = cfg.blend.quiz * quizPct + cfg.blend.selfRating * selfPct;
  else if (selfPct != null) actual = selfPct;
  else if (quizPct != null) actual = quizPct;
  return { actual, selfPct, quizPct };
}

function computeDomainStats(days, cfg, today) {
  const stats = cfg.domains.map(dom => {
    const entries = signalEntries(days, dom.id, today);
    const { actual, selfPct, quizPct } = domainActual(entries, cfg);
    const expected = expectedPercent(dom, today, cfg);
    const studied = days.filter(d => d.domain === dom.id && d.minutes > 0 && d.date <= today);
    return {
      id: dom.id, name: dom.name, weight: dom.weight, target: dom.target,
      expected, actual, selfPct, quizPct,
      gap: actual == null ? null : actual - expected,
      overconfident: selfPct != null && quizPct != null && selfPct - quizPct >= cfg.overconfidenceThreshold,
      lastStudied: studied.length ? studied.reduce((m, d) => d.date > m ? d.date : m, studied[0].date) : null
    };
  });
  return stats.sort((a, b) => {
    if (a.gap == null) return 1;
    if (b.gap == null) return -1;
    return a.gap - b.gap;
  });
}

function readinessAt(days, cfg, asOf) {
  let actual = 0, expected = 0;
  for (const dom of cfg.domains) {
    const a = domainActual(signalEntries(days, dom.id, asOf), cfg).actual;
    actual += dom.weight * (a ?? 0);
    expected += dom.weight * expectedPercent(dom, asOf, cfg);
  }
  return { actual, expected };
}

function shiftDate(dateStr, delta) {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function streak(days, today) {
  const active = new Set(days.filter(d => d.minutes > 0).map(d => d.date));
  let cursor = active.has(today) ? today : shiftDate(today, -1);
  let count = 0;
  while (active.has(cursor)) { count += 1; cursor = shiftDate(cursor, -1); }
  return count;
}

function quizAvg(days, today, windowDays = 7) {
  const scores = days
    .filter(d => d.quizTotal > 0 && d.date <= today && daysBetween(d.date, today) < windowDays)
    .map(d => (d.quizCorrect / d.quizTotal) * 100);
  const a = avg(scores);
  return a == null ? null : Math.round(a);
}

function heatmap(days, today, numDays = 84) {
  const byDate = new Map(days.map(d => [d.date, d.minutes]));
  const out = [];
  for (let i = numDays - 1; i >= 0; i--) {
    const date = shiftDate(today, -i);
    out.push({ date, minutes: byDate.get(date) || 0 });
  }
  return out;
}

function buildCurve(days, cfg, today) {
  const labels = [];
  for (let d = cfg.startDate; d < cfg.examDate; d = shiftDate(d, 7)) labels.push(d);
  labels.push(cfg.examDate);
  const expected = labels.map(d => Math.round(readinessAt([], cfg, d).expected * 10) / 10);
  const actual = labels.map(d => d > today ? null : Math.round(readinessAt(days, cfg, d).actual * 10) / 10);
  return { labels, expected, actual };
}

const SEVERITY_ORDER = { High: 0, Med: 1, Low: 2 };

function buildDashboard({ days, spots, mocks, warnings }, cfg, today) {
  const domains = computeDomainStats(days, cfg, today).map(s => ({
    ...s,
    openWeakSpots: spots.filter(w => !w.resolved && w.domain === s.id).length
  }));
  const r = readinessAt(days, cfg, today);
  const last30 = days.filter(d => d.date <= today && daysBetween(d.date, today) < 30);
  const weakSpots = spots
    .map(w => ({ ...w, ageDays: w.created ? daysBetween(w.created, today) : null }))
    .sort((a, b) => (a.resolved - b.resolved)
      || (SEVERITY_ORDER[a.severity] ?? 1.5) - (SEVERITY_ORDER[b.severity] ?? 1.5)
      || String(a.created).localeCompare(String(b.created)));
  return {
    meta: { today, startDate: cfg.startDate, examDate: cfg.examDate, daysToExam: daysBetween(today, cfg.examDate), warnings },
    kpis: {
      hours30: Math.round(last30.reduce((s, d) => s + d.minutes, 0) / 6) / 10,
      studyDays30: last30.filter(d => d.minutes > 0).length,
      streak: streak(days, today),
      quizAvg7: quizAvg(days, today),
      mockBest: mocks.length ? Math.max(...mocks.map(x => x.score)) : null,
      readiness: { actual: Math.round(r.actual), expected: Math.round(r.expected), delta: Math.round(r.actual - r.expected) }
    },
    curve: buildCurve(days, cfg, today),
    heatmap: heatmap(days, today),
    domains, days, weakSpots, mocks
  };
}

module.exports = {
  daysBetween, avg, expectedPercent, domainActual, computeDomainStats, readinessAt,
  streak, quizAvg, heatmap, buildCurve, buildDashboard, shiftDate
};
