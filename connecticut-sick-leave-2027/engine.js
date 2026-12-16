// Connecticut paid sick leave coverage screen (CGS §§ 31-57r to 31-57w).
// Per the CT Department of Labor Paid Sick Leave FAQs (updated September 23,
// 2026, read 2026-12-16 at portal.ct.gov/dol):
//   - January 1, 2026: employers with 11 or more employees in CT are covered.
//   - January 1, 2027: employers with 1 or more employees in CT are covered.
//   - Employee count is based on the employer's payroll for the week
//     containing January 1, annually.
//   - Covered employees accrue 1 hour of paid sick leave per 30 hours
//     actually worked (paid/unpaid time off does not count), up to 40 hours
//     per year; part-time employees accrue on hours worked.
//   - Accrued leave may be used 120 calendar days after the hire date
//     (one-time requirement; employers may waive it).
//   - Seasonal employees (working 120 days or less in a year) are excluded
//     from covered employees; if one passes 120 days they become entitled.
//   - Records of hours worked/accrued/used must be kept at least 3 years.
// This engine only answers the coverage-date question and the standard
// accrual arithmetic; exemptions (e.g. construction multiemployer-plan CBA
// employers), seasonal status of individual workers, and PTO-plan
// compliance are for the employer's counsel/HR, not this screen.
// Source read 2026-12-16: https://portal.ct.gov/dol/divisions/legal/connecticut-leave-programs/paid-sick-leave-faqs
(function (root) {
  'use strict';

  var COVERED_11_PLUS_DATE = '2026-01-01';
  var COVERED_1_PLUS_DATE = '2027-01-01';
  var ACCRUAL_DIVISOR = 30; // 1 hour of leave per 30 hours worked
  var ANNUAL_CAP_HOURS = 40;
  var USE_WAIT_DAYS = 120; // calendar days after hire before first use
  var SEASONAL_DAYS = 120; // working 120 days or less in a year = seasonal
  var RECORD_YEARS = 3;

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

  // ctEmployees: number of employees in Connecticut (payroll week containing
  // January 1, per CTDOL). fromISO: date to count remaining days from.
  function assessmentFor(ctEmployees, fromISO) {
    if (!isCount(ctEmployees)) return { error: 'employees' };
    if (fromISO && daysBetween(fromISO, '2000-01-01') === null) {
      return { error: 'from-date' };
    }

    var tier, dateISO;
    if (ctEmployees >= 11) { tier = 'covered-2026'; dateISO = COVERED_11_PLUS_DATE; }
    else if (ctEmployees >= 1) { tier = 'newly-covered-2027'; dateISO = COVERED_1_PLUS_DATE; }
    else { tier = 'not-covered'; dateISO = null; }

    return {
      employees: ctEmployees,
      tier: tier,
      dateISO: dateISO,
      daysRemaining: dateISO && fromISO ? daysBetween(fromISO, dateISO) : null,
      accrualDivisor: ACCRUAL_DIVISOR,
      annualCapHours: ANNUAL_CAP_HOURS,
      useWaitDays: USE_WAIT_DAYS,
      seasonalDays: SEASONAL_DAYS,
      recordYears: RECORD_YEARS
    };
  }

  // Standard accrual arithmetic for a steady schedule: hoursPerWeek actually
  // worked over weeksPerYear weeks at 1 hour per 30 hours worked, capped at
  // ANNUAL_CAP_HOURS. weeksToCap is null when the schedule never reaches the
  // cap within the year.
  function accrualFor(hoursPerWeek, weeksPerYear) {
    if (typeof hoursPerWeek !== 'number' || !isFinite(hoursPerWeek) || hoursPerWeek <= 0) {
      return { error: 'hours' };
    }
    if (typeof weeksPerYear !== 'number' || !isFinite(weeksPerYear) ||
        weeksPerYear <= 0 || weeksPerYear > 52) {
      return { error: 'weeks' };
    }
    var uncapped = (hoursPerWeek * weeksPerYear) / ACCRUAL_DIVISOR;
    return {
      hoursPerWeek: hoursPerWeek,
      weeksPerYear: weeksPerYear,
      uncappedHours: uncapped,
      cappedHours: Math.min(uncapped, ANNUAL_CAP_HOURS),
      weeksToCap: uncapped >= ANNUAL_CAP_HOURS
        ? (ANNUAL_CAP_HOURS * ACCRUAL_DIVISOR) / hoursPerWeek
        : null
    };
  }

  var api = {
    COVERED_11_PLUS_DATE: COVERED_11_PLUS_DATE,
    COVERED_1_PLUS_DATE: COVERED_1_PLUS_DATE,
    ACCRUAL_DIVISOR: ACCRUAL_DIVISOR,
    ANNUAL_CAP_HOURS: ANNUAL_CAP_HOURS,
    USE_WAIT_DAYS: USE_WAIT_DAYS,
    SEASONAL_DAYS: SEASONAL_DAYS,
    RECORD_YEARS: RECORD_YEARS,
    daysBetween: daysBetween,
    assessmentFor: assessmentFor,
    accrualFor: accrualFor
  };
  root.ConnecticutSickLeave = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
