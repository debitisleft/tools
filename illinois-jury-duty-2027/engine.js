// Illinois paid jury duty screen (HB 4844, Public Act 104-0683; 705 ILCS
// 305/4.1(g) and 705 ILCS 310/10.1).
// Read 2026-12-16 from the enrolled bill text on ilga.gov and cross-checked
// against EY Tax News 2026-1966 (16 Sep 2026) and Amundsen Davis (Aug 2026):
//   - Effective January 1, 2027, employers shall be required to compensate
//     an employee at their regular rate of pay for time serving on jury duty.
//   - The requirements of the subsection do not apply to employers with
//     25 or fewer employees. (26 or more = covered.)
//   - The amended text states no cap on days or amount.
//   - Job-protected leave and anti-retaliation protections for jury service
//     already apply to Illinois employers of every size and are unchanged;
//     employees must give reasonable notice (a copy of the summons within
//     10 days of receiving it, under the existing law).
//   - The statute text reviewed does not specify how the 25-employee count
//     is measured (which employees, counted when), nor does it address
//     offsetting court juror fees against the employer's pay duty (EY notes
//     the law does not specifically forbid deducting court compensation).
// This engine answers the threshold/date question and the straight-line
// cost arithmetic (regular rate x scheduled hours x jury days). It does
// not decide how an employer must count employees, what an individual's
// "regular rate of pay" is on their facts, or whether court fees may be
// offset; those are counsel/HR calls, stated on the page.
// Sources read 2026-12-16: https://www.ilga.gov/Legislation/BillStatus/FullText?GAID=18&DocNum=4844&DocTypeID=HB&LegId=166108&SessionID=114&Print=1 (bot-blocked to curl; operative lines via search extract), https://taxnews.ey.com/news/2026-1966-illinois-law-requires-large-employers-to-provide-jury-duty-pay, https://www.amundsendavislaw.com/labor-employment-law-update/illinois-employers-paid-jury-duty-leave-january-2027
(function (root) {
  'use strict';

  var PAY_START_DATE = '2027-01-01';
  var EXEMPT_MAX_EMPLOYEES = 25; // "do not apply to employers with 25 or fewer employees"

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

  function roundCents(n) {
    return Math.round(n * 100) / 100;
  }

  // employees: employer's employee count as the employer counts it (the
  // statute text reviewed does not specify the counting method).
  // fromISO: date to count remaining days from.
  function assessmentFor(employees, fromISO) {
    if (!isCount(employees)) return { error: 'employees' };
    if (fromISO && daysBetween(fromISO, '2000-01-01') === null) {
      return { error: 'from-date' };
    }

    var covered = employees > EXEMPT_MAX_EMPLOYEES;
    return {
      employees: employees,
      tier: covered ? 'covered-pay' : 'exempt-pay',
      covered: covered,
      dateISO: PAY_START_DATE,
      daysRemaining: fromISO ? daysBetween(fromISO, PAY_START_DATE) : null,
      // Job-protected leave + anti-retaliation already apply at every size.
      exemptMaxEmployees: EXEMPT_MAX_EMPLOYEES,
      jobProtectedLeaveAllSizes: true
    };
  }

  // Straight-line cost of one employee's jury service at their regular
  // rate: hourlyRate x hoursPerDay x days. No statutory cap exists, so a
  // longer trial scales linearly; the page also shows a 20-workday month
  // by calling this with days=20.
  function costFor(hourlyRate, hoursPerDay, days) {
    if (typeof hourlyRate !== 'number' || !isFinite(hourlyRate) || hourlyRate <= 0) {
      return { error: 'rate' };
    }
    if (typeof hoursPerDay !== 'number' || !isFinite(hoursPerDay) ||
        hoursPerDay <= 0 || hoursPerDay > 24) {
      return { error: 'hours' };
    }
    if (typeof days !== 'number' || !isFinite(days) || days < 0) {
      return { error: 'days' };
    }
    var perDay = roundCents(hourlyRate * hoursPerDay);
    return {
      hourlyRate: hourlyRate,
      hoursPerDay: hoursPerDay,
      days: days,
      perDay: perDay,
      total: roundCents(perDay * days)
    };
  }

  var api = {
    PAY_START_DATE: PAY_START_DATE,
    EXEMPT_MAX_EMPLOYEES: EXEMPT_MAX_EMPLOYEES,
    daysBetween: daysBetween,
    assessmentFor: assessmentFor,
    costFor: costFor
  };
  root.IllinoisJuryDuty = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
