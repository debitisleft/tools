// San Francisco Paid Parental Leave Ordinance (SF PPLO) tenure screen,
// per Ordinance No. 162-26 (signed Aug. 7, 2026) as read 2026-12-16
// (Discovery Sprint 22:30) in firm alerts: CDF Labor Law, Seyfarth
// Shaw, and Sparrow/Littler summaries of the ordinance.
//   - The PPLO covers private employers with 20+ employees
//     (counted regardless of location); fewer than 20 are exempt.
//   - A covered employee must have commenced employment at least
//     180 days before the leave period begins (90 days under the
//     amendment), work at least 8 hours/week in San Francisco,
//     work at least 40% of total weekly hours in San Francisco,
//     and be eligible for California Paid Family Leave (CA PFL)
//     benefits for new-child bonding. The PPLO tops up CA PFL to
//     full wages up to an OLSE-adjusted weekly cap ($2,522 in 2026).
//   - Ordinance 162-26 cuts the tenure line from 180 to 90 days,
//     phased by employer size: leave periods beginning on or after
//     January 1, 2027 at employers with 100+ employees; on or after
//     January 1, 2028 at employers with 20-99 employees. All other
//     eligibility rules are unchanged.
// This engine answers the eligibility question on the facts as
// entered. It does not decide the employee count, the averaged
// hours tests (enter the averages OLSE would use), CA PFL
// eligibility itself, or the supplemental-compensation amount.
(function (root) {
  'use strict';

  var DATE_100PLUS = '2027-01-01';  // 90-day tenure line, employers 100+
  var DATE_20TO99 = '2028-01-01';   // 90-day tenure line, employers 20-99
  var MIN_EMPLOYEES = 20;           // PPLO coverage line (anywhere)
  var TIER_EMPLOYEES = 100;         // first phase-in tier
  var OLD_TENURE = 180;             // days, before the amendment tier applies
  var NEW_TENURE = 90;              // days, once the tier date is reached
  var MIN_SF_HOURS = 8;             // hours/week worked in SF
  var MIN_SF_SHARE = 40;            // % of total weekly hours in SF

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

  function isAmount(n) {
    return typeof n === 'number' && isFinite(n) && n >= 0;
  }

  function isYesNo(v) {
    return v === true || v === false || v === null || v === undefined || v === '';
  }

  function asBool(v) {
    return (v === true || v === false) ? v : null;
  }

  // employees: total employees anywhere (required).
  // tenureDays: days since employment commenced, before leave start.
  // sfHours: average hours/week worked in San Francisco.
  // sfShare: average percent of total weekly hours worked in SF (0-100).
  // pflEligible: employee is eligible for CA PFL bonding benefits.
  // leaveStartISO: first day of the CA PFL / bonding leave period.
  // Numeric answers may be null/undefined/'' when not answered.
  // fromISO: date to count remaining days from.
  function assessmentFor(employees, tenureDays, sfHours, sfShare, pflEligible, leaveStartISO, fromISO) {
    if (fromISO && daysBetween(fromISO, '2000-01-01') === null) {
      return { error: 'from-date' };
    }
    if (!isCount(employees)) return { error: 'employees' };
    if (tenureDays !== null && tenureDays !== undefined && tenureDays !== '' && !isCount(tenureDays)) {
      return { error: 'tenure' };
    }
    if (sfHours !== null && sfHours !== undefined && sfHours !== '' && !isAmount(sfHours)) {
      return { error: 'sfHours' };
    }
    if (sfShare !== null && sfShare !== undefined && sfShare !== '' && (!isAmount(sfShare) || sfShare > 100)) {
      return { error: 'sfShare' };
    }
    if (!isYesNo(pflEligible)) return { error: 'answers' };
    if (leaveStartISO !== null && leaveStartISO !== undefined && leaveStartISO !== '' &&
        daysBetween(leaveStartISO, '2000-01-01') === null) {
      return { error: 'leaveStart' };
    }

    var tenure = isCount(tenureDays) ? tenureDays : null;
    var hours = isAmount(sfHours) ? sfHours : null;
    var share = isAmount(sfShare) ? sfShare : null;
    var pfl = asBool(pflEligible);
    var leaveStart = (leaveStartISO && daysBetween(leaveStartISO, '2000-01-01') !== null) ? leaveStartISO : null;

    var covered = employees >= MIN_EMPLOYEES;
    var tier = !covered ? null : (employees >= TIER_EMPLOYEES ? '100plus' : '20to99');
    var tierDate = tier === '100plus' ? DATE_100PLUS : (tier === '20to99' ? DATE_20TO99 : null);
    var newRuleApplies = covered && leaveStart !== null && daysBetween(tierDate, leaveStart) >= 0;
    var requiredTenure = covered ? (leaveStart === null ? null : (newRuleApplies ? NEW_TENURE : OLD_TENURE)) : null;

    var r = {
      employees: employees,
      covered: covered,
      tier: tier,
      dateISO: tierDate,
      daysRemaining: (fromISO && covered) ? daysBetween(fromISO, tierDate) : null,
      leaveStartISO: leaveStart,
      newRuleApplies: newRuleApplies,
      requiredTenure: requiredTenure,
      tenureDays: tenure,
      tenureShort: (tenure !== null && requiredTenure !== null) ? Math.max(0, requiredTenure - tenure) : null,
      sfHours: hours,
      sfShare: share,
      pflEligible: pfl,
      failures: [],
      expansionApplies: false,
      outcome: null,
      missing: []
    };

    if (!covered) {
      r.outcome = 'not-covered';
      return r;
    }

    if (leaveStart === null) r.missing.push('leaveStart');
    if (tenure === null) r.missing.push('tenure');
    if (hours === null) r.missing.push('sfHours');
    if (share === null) r.missing.push('sfShare');
    if (pfl === null) r.missing.push('pfl');
    if (r.missing.length) {
      r.outcome = 'undecided';
      return r;
    }

    if (tenure < requiredTenure) r.failures.push('tenure');
    if (hours < MIN_SF_HOURS || share < MIN_SF_SHARE) r.failures.push('location');
    if (pfl === false) r.failures.push('pfl');

    if (r.failures.length) {
      if (pfl === false) r.outcome = 'not-pfl';
      else if (r.failures.indexOf('location') >= 0) r.outcome = 'not-location';
      else r.outcome = 'not-tenure';
      return r;
    }

    // All criteria met. Newly eligible under the amendment only when
    // the 90-day line applies and tenure is between 90 and 179 days.
    if (newRuleApplies && tenure >= NEW_TENURE && tenure < OLD_TENURE) {
      r.outcome = 'eligible-new-90';
      r.expansionApplies = true;
    } else {
      r.outcome = 'eligible';
    }
    return r;
  }

  var api = {
    DATE_100PLUS: DATE_100PLUS,
    DATE_20TO99: DATE_20TO99,
    MIN_EMPLOYEES: MIN_EMPLOYEES,
    TIER_EMPLOYEES: TIER_EMPLOYEES,
    OLD_TENURE: OLD_TENURE,
    NEW_TENURE: NEW_TENURE,
    MIN_SF_HOURS: MIN_SF_HOURS,
    MIN_SF_SHARE: MIN_SF_SHARE,
    daysBetween: daysBetween,
    assessmentFor: assessmentFor
  };
  root.SanFranciscoPaidParentalLeave = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
