const { test } = require('node:test');
const assert = require('node:assert');
const m = require('../lib/metrics');

const CFG = {
  startDate: '2026-07-01', examDate: '2026-08-31', // 61 days
  blend: { quiz: 0.6, selfRating: 0.4 }, overconfidenceThreshold: 15,
  domains: [
    { id: 'mcp', name: 'MCP', weight: 0.5, target: 90 },
    { id: 'memory', name: 'Memory', weight: 0.5, target: 80 }
  ]
};
const day = (date, domain, selfRating, quizCorrect, quizTotal, minutes = 60) =>
  ({ date, domain, selfRating, quizCorrect, quizTotal, minutes });

test('expectedPercent ramps linearly and clamps', () => {
  const mcp = CFG.domains[0];
  assert.strictEqual(m.expectedPercent(mcp, '2026-07-01', CFG), 0);
  assert.strictEqual(m.expectedPercent(mcp, '2026-08-31', CFG), 90);
  assert.strictEqual(m.expectedPercent(mcp, '2026-09-15', CFG), 90); // clamp after exam
  const mid = m.expectedPercent(mcp, '2026-07-31', CFG);
  assert.ok(mid > 42 && mid < 46, `mid was ${mid}`); // 30/61 of 90 ≈ 44.3
});

test('domainActual blends 60/40 and falls back to single signal', () => {
  const both = m.domainActual([day('2026-07-10', 'mcp', 4, 5, 10)], CFG);
  // self 4/5 = 80, quiz 50 → 0.6*50 + 0.4*80 = 62
  assert.strictEqual(Math.round(both.actual), 62);
  const onlySelf = m.domainActual([day('2026-07-10', 'mcp', 4, 0, 0)], CFG);
  assert.strictEqual(onlySelf.actual, 80);
  assert.strictEqual(onlySelf.quizPct, null);
  assert.strictEqual(m.domainActual([], CFG).actual, null);
});

test('computeDomainStats flags overconfidence and sorts worst gap first', () => {
  const days = [
    day('2026-07-28', 'mcp', 5, 4, 10),    // self 100, quiz 40 → overconfident
    day('2026-07-29', 'memory', 3, 8, 10)  // self 60, quiz 80 → fine
  ];
  const stats = m.computeDomainStats(days, CFG, '2026-07-31');
  assert.strictEqual(stats[0].id, 'mcp'); // worse gap sorts first
  assert.strictEqual(stats[0].overconfident, true);
  assert.strictEqual(stats[1].overconfident, false);
  assert.strictEqual(stats[0].lastStudied, '2026-07-28');
});

test('readinessAt weights domains and counts missing as 0', () => {
  const days = [day('2026-07-28', 'mcp', 5, 9, 10)]; // memory has no data
  const r = m.readinessAt(days, CFG, '2026-07-31');
  // mcp actual = 0.6*90 + 0.4*100 = 94 → readiness = 0.5*94 + 0.5*0 = 47
  assert.strictEqual(Math.round(r.actual), 47);
  assert.ok(r.expected > 41 && r.expected < 43); // 0.5*44.3 + 0.5*39.3 ≈ 41.8
});

test('lastStudied respects today cutoff and entry order independence', () => {
  // Three entries: two past (out of order), one future (should be excluded)
  const days = [
    day('2026-07-28', 'mcp', 4, 5, 10, 60),    // past, earlier
    day('2026-08-05', 'mcp', 3, 6, 10, 45),    // future, should be excluded
    day('2026-07-25', 'mcp', 5, 8, 10, 90)     // past, earlier than first but given last
  ];
  const stats = m.computeDomainStats(days, CFG, '2026-07-31');
  const mcpStat = stats.find(s => s.id === 'mcp');
  // lastStudied should be 2026-07-28 (max of past entries), not 2026-08-05 (future) or 2026-07-25 (earlier)
  assert.strictEqual(mcpStat.lastStudied, '2026-07-28');
});

test('streak counts back from today or yesterday', () => {
  const days = [day('2026-07-28', 'mcp', null, 0, 0, 30), day('2026-07-29', 'mcp', null, 0, 0, 45)];
  assert.strictEqual(m.streak(days, '2026-07-30'), 2); // today empty → ends yesterday
  assert.strictEqual(m.streak(days, '2026-07-29'), 2);
  assert.strictEqual(m.streak([], '2026-07-30'), 0);
});

test('quizAvg over window, null when no quizzes', () => {
  const days = [day('2026-07-28', 'mcp', null, 5, 10), day('2026-07-29', 'mcp', null, 9, 10)];
  assert.strictEqual(m.quizAvg(days, '2026-07-30'), 70);
  assert.strictEqual(m.quizAvg([], '2026-07-30'), null);
});

test('heatmap zero-fills and buildCurve spans start to exam', () => {
  const days = [day('2026-07-28', 'mcp', 3, 5, 10, 30)];
  const heat = m.heatmap(days, '2026-07-30', 7);
  assert.strictEqual(heat.length, 7);
  assert.strictEqual(heat[heat.length - 1].date, '2026-07-30');
  assert.strictEqual(heat.find(h => h.date === '2026-07-28').minutes, 30);
  const curve = m.buildCurve(days, CFG, '2026-07-30');
  assert.strictEqual(curve.labels[0], CFG.startDate);
  assert.strictEqual(curve.labels[curve.labels.length - 1], CFG.examDate);
  const lastActualIdx = curve.actual.findLastIndex(v => v != null);
  assert.ok(curve.labels[lastActualIdx] <= '2026-07-30');
});

test('buildDashboard assembles payload with weak spot counts', () => {
  const days = [day('2026-07-28', 'mcp', 3, 5, 10, 30)];
  const spots = [{ slug: 'x', concept: 'X', domain: 'mcp', severity: 'High', created: '2026-07-20', reviewCount: 0, resolved: false }];
  const p = m.buildDashboard({ days, spots, mocks: [], warnings: ['w1'] }, CFG, '2026-07-30');
  assert.strictEqual(p.meta.daysToExam, m.daysBetween('2026-07-30', CFG.examDate));
  assert.strictEqual(p.kpis.streak, 0);
  assert.strictEqual(p.domains.find(d => d.id === 'mcp').openWeakSpots, 1);
  assert.strictEqual(p.weakSpots[0].ageDays, 10);
  assert.deepStrictEqual(p.meta.warnings, ['w1']);
});
