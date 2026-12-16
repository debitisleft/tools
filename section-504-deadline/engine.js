// HHS Section 504 web/mobile accessibility compliance-deadline finder.
// Dates: HHS Office for Civil Rights Interim Final Rule, 91 FR 25496
// (published May 11, 2026; effective May 7, 2026), extending the May 9,
// 2024 final rule (89 FR 40066; 45 CFR Part 84, Subpart I).
//   - Recipients of HHS federal financial assistance with 15 or more
//     employees: compliance date May 11, 2027 (extended from May 11, 2026).
//   - Recipients with fewer than 15 employees: May 10, 2028 (extended
//     from May 10, 2027).
// The 15-employee line sets the date, not coverage: a recipient under 15
// employees is still covered, it just has until 2028. Technical standard:
// WCAG 2.1 Level AA (45 CFR 84.84). As of December 2026 checks the
// extension is challenged in NFB v. DOJ/HHS (D. Md., filed May 21, 2026);
// no ruling had been reported in the sources checked.
// Source read 2026-12-16: the IFR text via govinfo FR-2026-05-11/2026-09266.
(function (root) {
  'use strict';

  var LARGE_DATE = '2027-05-11';
  var SMALL_DATE = '2028-05-10';
  var EMP_THRESHOLD = 15;
  var STANDARD = 'WCAG 2.1 Level AA';

  function parseISODate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) return null;
    var d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    if (isNaN(d.getTime())) return null;
    return d;
  }

  function daysBetween(fromISO, toISO) {
    var a = parseISODate(fromISO), b = parseISODate(toISO);
    if (!a || !b) return null;
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }

  // employees: headcount of the recipient organization. Required.
  // fromISO: date to count remaining days from (defaults handled by caller).
  // This assumes the organization IS a recipient of HHS federal financial
  // assistance; coverage/recipient status is the user's or counsel's call
  // (the page says so) — the engine only maps headcount to the date.
  function deadlineFor(employees, fromISO) {
    var n = Number(employees);
    if (!isFinite(n) || n < 0 || Math.floor(n) !== n) return { error: 'employees' };
    var large = n >= EMP_THRESHOLD;
    var dateISO = large ? LARGE_DATE : SMALL_DATE;
    var days = fromISO ? daysBetween(fromISO, dateISO) : null;
    if (fromISO && days === null) return { error: 'from-date' };
    return {
      employees: n,
      tier: large ? 'large' : 'small',
      dateISO: dateISO,
      daysRemaining: days,
      standard: STANDARD
    };
  }

  var api = {
    LARGE_DATE: LARGE_DATE,
    SMALL_DATE: SMALL_DATE,
    EMP_THRESHOLD: EMP_THRESHOLD,
    STANDARD: STANDARD,
    daysBetween: daysBetween,
    deadlineFor: deadlineFor
  };
  root.Section504 = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
