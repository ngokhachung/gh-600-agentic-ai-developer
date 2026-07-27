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

module.exports = { daysBetween, avg, expectedPercent, domainActual, computeDomainStats, readinessAt };
