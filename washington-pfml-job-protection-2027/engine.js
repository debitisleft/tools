// Washington Paid Family and Medical Leave (PFML) job-protection
// coverage screen (RCW 49.45.060), per Employment Security
// Department guidance read 2026-12-16 (Discovery Sprint 19:30):
// https://paidleave.wa.gov/job-protection-requirements-for-employers
//   - Paid Leave ending in 2026: employers with 25+ employees
//     (on average) must provide job protection.
//   - Paid Leave ending in 2027: employers with 15+ employees.
//     Any employee returning on or after Jan. 1, 2027 is entitled
//     based on the 2027 requirements even if leave started earlier.
//   - 2028 and beyond: 8+ employees.
//   - Employee tenure: 180 calendar days with an employer meeting
//     the count; the minimum-hours requirement was removed
//     Jan. 1, 2026 (2025 rules were 12 months / 1,250 hours at 50+).
//   - Count rule (ESD): an employer has 15+ employees when it has
//     at least 15 employees on its Washington payroll each workday
//     for 20 or more calendar weeks in the current or preceding
//     calendar year (the 15 figure is the 2027 line; the same
//     20-week payroll test scales to the 25 and 8 lines).
// Job protection = restore to same/equivalent job, pay and
// conditions; no termination/demotion/penalty for taking leave;
// healthcare continued as if working (employee may be charged
// their premium share); written notice after 14 days on leave.
// Exceptions exist (top-10%-earner substantial-harm denial,
// position would not have existed, failure to return on time).
// This engine answers the size/date/tenure question only. It takes
// the employer's payroll count and the employee's tenure as
// entered and does not decide the 20-week count, voluntary-plan
// status, exceptions, or entitlement on given facts.
(function (root) {
  'use strict';

  var DATE_2026 = '2026-01-01';   // 25+ tier (2026)
  var DATE_2027 = '2027-01-01';   // 15+ tier begins (16 days after Dec. 16, 2026)
  var DATE_2028 = '2028-01-01';   // 8+ tier begins
  var MIN_2026 = 25;
  var MIN_2027 = 15;
  var MIN_2028 = 8;
  var TENURE_DAYS = 180;          // calendar days with a covered employer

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

  // employees: Washington payroll employees as entered (ESD counts
  // employees on the WA payroll each workday for 20+ calendar weeks
  // in the current or preceding year; this screen does not decide
  // that count). tenureDays: days the employee has worked for the
  // employer, or null/undefined if not asked. fromISO: date to
  // count remaining days from.
  function assessmentFor(employees, tenureDays, fromISO) {
    if (fromISO && daysBetween(fromISO, '2000-01-01') === null) {
      return { error: 'from-date' };
    }
    if (!isCount(employees)) return { error: 'employees' };
    var hasTenure = tenureDays !== null && tenureDays !== undefined && tenureDays !== '';
    if (hasTenure && !isCount(tenureDays)) return { error: 'tenure' };
    var eligible = hasTenure ? tenureDays >= TENURE_DAYS : null;

    function base(tier, covered, dateISO, expansionApplies) {
      return {
        tier: tier,
        covered: covered,
        dateISO: dateISO,
        daysRemaining: (fromISO && dateISO) ? daysBetween(fromISO, dateISO) : null,
        employees: employees,
        tenureDays: hasTenure ? tenureDays : null,
        employeeEligible: eligible,
        expansionApplies: expansionApplies
      };
    }

    if (employees === 0) return base('no-employees', false, DATE_2027, false);

    if (employees < MIN_2028) return base('below-8', false, null, false);

    if (employees < MIN_2027) {
      var r2028 = base('covered-2028', false, DATE_2028, false);
      r2028.nextDateISO = DATE_2028;
      return r2028;
    }

    if (employees < MIN_2026) return base('newly-covered-2027', true, DATE_2027, true);

    return base('in-force-2026', true, DATE_2026, false);
  }

  var api = {
    DATE_2026: DATE_2026,
    DATE_2027: DATE_2027,
    DATE_2028: DATE_2028,
    MIN_2026: MIN_2026,
    MIN_2027: MIN_2027,
    MIN_2028: MIN_2028,
    TENURE_DAYS: TENURE_DAYS,
    daysBetween: daysBetween,
    assessmentFor: assessmentFor
  };
  root.WashingtonPfmlJobProtection = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
