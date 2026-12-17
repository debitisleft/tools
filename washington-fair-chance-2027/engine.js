// Washington Fair Chance Act coverage screen (RCW chapter 49.94, as
// amended by Engrossed House Bill 1747, Laws of 2025 ch. 71, signed
// April 21, 2025).
// Read 2026-12-16 (Discovery Sprint 18:30) from: Seyfarth Shaw client
// alert (May 5, 2025) and Williams Kastner summary quoting the amended
// RCW 49.94 duties; Honigman, DLA Piper, Davis Wright Tremaine and
// backgroundchecks.com confirmations of the two effective dates.
//   - Employers with 15 or more employees (firm guidance: wherever
//     located): amended duties from July 1, 2026.
//   - Employers with fewer than 15 employees: same amended duties
//     from January 1, 2027 (16 days after Dec. 16, 2026).
// Amended duties in brief: inquire/consider criminal history only
// after the applicant is otherwise qualified and receives a
// conditional offer; no adverse action on arrest records (incl.
// pending charges, except a person out on bail / released pending
// trial) or juvenile conviction records; no blanket-exclusion
// policies; adult-conviction adverse action needs a legitimate
// business reason, a documented individualized assessment, a first
// notice naming the potentially disqualifying record (job held open
// at least 2 business days; 5 if folded into an FCRA pre-adverse-
// action notice), a chance to respond, and a final written decision;
// AG Fair Chance Act guide disclosure when an applicant is told the
// job will get a post-offer background check, and when an applicant
// voluntarily discloses criminal history in an interview. Duties
// extend to current employees (tangible adverse actions). Statutory
// exceptions exist (e.g. checks required by law for certain roles).
// This engine answers the size/date question only. It takes the
// employer's own employee count as entered and does not decide how
// employees are counted, whether an exception applies, whether a
// legitimate business reason exists, or FCRA/local-ordinance duties;
// those are counsel calls, stated on the page.
(function (root) {
  'use strict';

  var SMALL_DATE = '2027-01-01';   // <15 employees: amended duties begin (EHB 1747)
  var LARGE_DATE = '2026-07-01';   // 15+ employees: amended duties began
  var LARGE_MIN = 15;              // employees (wherever located, per firm guidance)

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

  function isCount(n) {
    return typeof n === 'number' && isFinite(n) && Math.floor(n) === n && n >= 0;
  }

  // employees: employer's Washington Fair Chance Act headcount as
  // entered (firm guidance counts employees wherever located).
  // fromISO: date to count remaining days from.
  function assessmentFor(employees, fromISO) {
    if (fromISO && daysBetween(fromISO, '2000-01-01') === null) {
      return { error: 'from-date' };
    }
    if (!isCount(employees)) return { error: 'employees' };

    if (employees === 0) {
      return {
        tier: 'no-employees',
        covered: false,
        dateISO: SMALL_DATE,
        daysRemaining: fromISO ? daysBetween(fromISO, SMALL_DATE) : null,
        employees: employees,
        expansionApplies: false
      };
    }

    if (employees < LARGE_MIN) {
      // 1-14: the 2018 Act's timing governed before Jan. 1, 2027; the
      // amended duties (conditional-offer timing, barred records,
      // two-step notices) begin January 1, 2027.
      return {
        tier: 'newly-covered-2027',
        covered: true,
        dateISO: SMALL_DATE,
        daysRemaining: fromISO ? daysBetween(fromISO, SMALL_DATE) : null,
        employees: employees,
        largeDateISO: LARGE_DATE,
        expansionApplies: true
      };
    }

    return {
      tier: 'in-force',
      covered: true,
      dateISO: LARGE_DATE,
      daysRemaining: fromISO ? daysBetween(fromISO, LARGE_DATE) : null,
      employees: employees,
      smallDateISO: SMALL_DATE,
      expansionApplies: false
    };
  }

  var api = {
    SMALL_DATE: SMALL_DATE,
    LARGE_DATE: LARGE_DATE,
    LARGE_MIN: LARGE_MIN,
    daysBetween: daysBetween,
    assessmentFor: assessmentFor
  };
  root.WashingtonFairChance = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
