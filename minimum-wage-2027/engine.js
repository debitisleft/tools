// 2027 minimum-wage increase calculator engine.
// Rates: general adult statewide minimum, 2026 -> January 1, 2027, for the
// sixteen states raising on Jan. 1, 2027. Figures as announced by the state
// labor agencies Aug-Nov 2026 and cross-checked 2026-12-16 (Polsinelli /
// Workforce.com lists agree; see portfolio/ideas-incubator/minimum-wage-2027/
// OPPORTUNITY.md). Local ordinances and industry rates can be higher.
(function (root) {
  'use strict';

  var STATES = [
    { code: 'AZ', name: 'Arizona', cur: 15.15, next: 15.65 },
    { code: 'CA', name: 'California', cur: 16.90, next: 17.40 },
    { code: 'CO', name: 'Colorado', cur: 15.16, next: 15.71 },
    { code: 'CT', name: 'Connecticut', cur: 16.94, next: 17.48 },
    { code: 'ME', name: 'Maine', cur: 15.10, next: 15.70 },
    { code: 'MI', name: 'Michigan', cur: 13.73, next: 15.00 },
    { code: 'MN', name: 'Minnesota', cur: 11.41, next: 11.87 },
    { code: 'MT', name: 'Montana', cur: 10.85, next: 11.20 },
    { code: 'NE', name: 'Nebraska', cur: 15.00, next: 15.26 },
    { code: 'NJ', name: 'New Jersey', cur: 15.92, next: 16.48 },
    { code: 'OH', name: 'Ohio', cur: 11.00, next: 11.40 },
    { code: 'RI', name: 'Rhode Island', cur: 16.00, next: 17.00 },
    { code: 'SD', name: 'South Dakota', cur: 11.85, next: 12.30 },
    { code: 'VT', name: 'Vermont', cur: 14.42, next: 14.91 },
    { code: 'VA', name: 'Virginia', cur: 12.77, next: 13.75 },
    { code: 'WA', name: 'Washington', cur: 17.13, next: 17.73 }
  ];

  function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  function findState(code) {
    var c = String(code || '').toUpperCase();
    for (var i = 0; i < STATES.length; i++) {
      if (STATES[i].code === c) return STATES[i];
    }
    return null;
  }

  // workers: headcount paid at (or below) the current minimum being raised to
  // the new minimum; hoursPerWeek and weeksPerYear describe those workers.
  // Excludes payroll taxes, overtime-premium knock-ons and tip-credit changes.
  function compute(code, workers, hoursPerWeek, weeksPerYear) {
    var st = findState(code);
    if (!st) return { error: 'unknown-state' };
    var w = Number(workers), h = Number(hoursPerWeek), wk = Number(weeksPerYear);
    if (!isFinite(w) || !isFinite(h) || !isFinite(wk)) return { error: 'not-a-number' };
    if (w < 1 || Math.floor(w) !== w) return { error: 'workers' };
    if (h <= 0 || h > 168) return { error: 'hours' };
    if (wk < 1 || wk > 52) return { error: 'weeks' };

    var raise = round2(st.next - st.cur);
    var hoursYear = h * wk;
    var perWorkerYear = round2(raise * hoursYear);
    return {
      state: st,
      raise: raise,
      pctRaise: round2((raise / st.cur) * 100),
      hoursYear: hoursYear,
      perWorkerWeek: round2(raise * h),
      perWorkerMonth: round2(perWorkerYear / 12),
      perWorkerYear: perWorkerYear,
      totalYear: round2(perWorkerYear * w),
      oldAnnualPerWorker: round2(st.cur * hoursYear),
      newAnnualPerWorker: round2(st.next * hoursYear)
    };
  }

  var api = { STATES: STATES, findState: findState, compute: compute, round2: round2 };
  root.Wage2027 = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
