// Illinois driver's-license job-posting screen (820 ILCS 75/17,
// added by HB 4758 / P.A. 104-0776), per the official statute text
// read 2026-12-16 (Discovery Sprint 21:30) at
// https://www.ilga.gov/Documents/legislation/ilcs/documents/082000750K17.htm:
//   Sec. 17. Driver's licenses. An employer or employment agency
//   may not include in any specific job posting a statement that
//   an applicant must have a valid driver's license, unless
//   driving is one of the essential functions of the posted job
//   and is a business necessity. If a job requires a valid
//   driver's license, the employer or employment agency shall
//   include in the job posting a brief description explaining why
//   a valid driver's license is required.
//   (Source: P.A. 104-776, eff. 1-1-27.)
// Coverage per firm alerts read the same run (Morgan Lewis,
// Littler, GRSM, Krieg DeVault): employers with 15 or more
// employees in the current or preceding calendar year, and
// employment agencies. Penalties are imposed by the Illinois
// Department of Labor (Littler). The Act also covers agents of
// covered employers (Astor Ventures summary of §§ 75/5, 75/17).
// This engine answers the posting question on the facts as
// entered. It does not decide whether driving is in fact an
// essential function or a business necessity, the employee
// count, or any other law (e.g. disparate-impact liability
// under the Illinois Human Rights Act from June 1, 2027).
(function (root) {
  'use strict';

  var DATE_2027 = '2027-01-01';   // P.A. 104-776 effective date (16 days after Dec. 16, 2026)
  var MIN_EMPLOYEES = 15;         // employer coverage line (current or preceding calendar year)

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

  function isYesNo(v) {
    return v === true || v === false || v === null || v === undefined || v === '';
  }

  function asBool(v) {
    return (v === true || v === false) ? v : null;
  }

  // entity: 'employer' | 'agency'.
  // employees: headcount in the current or preceding calendar year
  //   (required for employers; ignored for agencies).
  // licenseInPosting: the posting states a valid license is required.
  // essential: driving is an essential function of the posted job.
  // businessNecessity: a license is a business necessity.
  // hasExplanation: the posting briefly explains why a license is required.
  // Yes/no answers may be null/undefined/'' when not asked.
  // fromISO: date to count remaining days from.
  function assessmentFor(entity, employees, licenseInPosting, essential, businessNecessity, hasExplanation, fromISO) {
    if (fromISO && daysBetween(fromISO, '2000-01-01') === null) {
      return { error: 'from-date' };
    }
    if (entity !== 'employer' && entity !== 'agency') return { error: 'entity' };
    if (entity === 'employer' && !isCount(employees)) return { error: 'employees' };
    if (entity === 'agency' && employees !== null && employees !== undefined && employees !== '' && !isCount(employees)) {
      return { error: 'employees' };
    }
    if (!isYesNo(licenseInPosting) || !isYesNo(essential) ||
        !isYesNo(businessNecessity) || !isYesNo(hasExplanation)) {
      return { error: 'answers' };
    }

    var license = asBool(licenseInPosting);
    var ess = asBool(essential);
    var bn = asBool(businessNecessity);
    var expl = asBool(hasExplanation);

    var covered = entity === 'agency' || employees >= MIN_EMPLOYEES;

    var r = {
      entity: entity,
      employees: (entity === 'employer') ? employees : (isCount(employees) ? employees : null),
      covered: covered,
      dateISO: covered ? DATE_2027 : null,
      daysRemaining: (fromISO && covered) ? daysBetween(fromISO, DATE_2027) : null,
      licenseInPosting: license,
      essential: ess,
      businessNecessity: bn,
      hasExplanation: expl,
      expansionApplies: covered && license === true,
      outcome: null,
      missing: []
    };

    if (!covered) {
      r.outcome = 'not-covered';
      return r;
    }

    if (license === null) {
      r.outcome = 'undecided';
      r.missing.push('license');
      return r;
    }

    if (license === false) {
      r.outcome = 'no-statement';
      return r;
    }

    // License statement present: permitted only if driving is an
    // essential function AND a business necessity, with a brief
    // explanation in the posting.
    if (ess === null) r.missing.push('essential');
    if (bn === null) r.missing.push('businessNecessity');
    if (r.missing.length) {
      r.outcome = 'undecided';
      return r;
    }

    if (!(ess && bn)) {
      r.outcome = 'remove-statement';
      return r;
    }

    if (expl === null) {
      r.missing.push('explanation');
      r.outcome = 'undecided';
      return r;
    }

    r.outcome = expl ? 'permitted-with-explanation' : 'add-explanation';
    return r;
  }

  var api = {
    DATE_2027: DATE_2027,
    MIN_EMPLOYEES: MIN_EMPLOYEES,
    daysBetween: daysBetween,
    assessmentFor: assessmentFor
  };
  root.IllinoisDriversLicense = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
