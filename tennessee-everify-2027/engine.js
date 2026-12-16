// Tennessee employment-verification screen (Tennessee Lawful Employment
// Act, Tenn. Code Ann. 50-1-702(13) and 50-1-703, as amended by Public
// Chapter 622 of 2026 (HB 1194); public-employer track per Public Chapter
// 772 of 2026 (HB 1705)).
// Read 2026-12-16 from the official chapter PDFs on publications.tnsosfiles.com:
//   - PC 622 sec. 1 amends 50-1-702(13): "private employer" threshold
//     deleted "at least six (6) employees", substituted "at least one (1)
//     employee". Sec. 3: effective January 1, 2027, applies to conduct
//     occurring and employees hired on or after that date.
//   - 50-1-703(b) (pre-existing, unchanged by PC 622): private employers
//     with 35 or more full-time equivalent employees must use E-Verify
//     (on/after January 1, 2023); below 35 FTEs the employer may instead
//     request and maintain a copy of a document listed in 50-1-703(a)(1)(A)
//     (the "document alternative"). Coverage and mandatory E-Verify are
//     different lines; much secondary prose conflates them.
//   - PC 622 sec. 2 (50-1-703(f)(3)): after a final order the employer has
//     45 days to submit evidence of compliance; failure -> license
//     suspension until remedied (first/second violation) or permanently
//     (third or subsequent).
//   - PC 772 sec. 1: state/local public employers (incl. LEAs) must verify
//     prospective employees hired on/after July 1, 2026 via E-Verify,
//     EXCEPT an employer currently using a third-party Form I-9 vendor may
//     continue until January 1, 2027, then must begin using E-Verify.
//     Inquiry-result documentation is kept for the duration of employment.
// This engine answers the threshold/date/method question only. It takes
// the employer's own paid-employee and FTE numbers as entered and does
// not decide how either count is measured, which documents qualify, or
// whether any person is an "employee" vs. independent contractor; those
// are HR/counsel calls, stated on the page.
// Sources read 2026-12-16: https://publications.tnsosfiles.com/acts/114/pub/pc0622.pdf,
// https://publications.tnsosfiles.com/acts/114/pub/pc0772.pdf,
// Tenn. Code 50-1-703 text via Justia/FindLaw (35-FTE line, doc alternative).
(function (root) {
  'use strict';

  var EXPANSION_DATE = '2027-01-01';       // PC 622 effective; PC 772 vendor transition ends
  var OLD_MIN_EMPLOYEES = 6;               // pre-2027 "private employer" line
  var NEW_MIN_EMPLOYEES = 1;               // from Jan. 1, 2027
  var MANDATORY_FTE = 35;                  // 50-1-703(b): E-Verify mandatory at 35+ FTEs
  var MANDATORY_FROM = '2023-01-01';       // 50-1-703(b) applicability date
  var PUBLIC_DUTY_DATE = '2026-07-01';     // PC 772: public-employer E-Verify duty begins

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

  function isFte(n) {
    return typeof n === 'number' && isFinite(n) && n >= 0;
  }

  // kind: 'private' | 'public'
  // private: paidEmployees = people for whom the employer must report
  //   remuneration (the 50-1-702(13) measure, as entered by the employer);
  //   ftes = full-time-equivalent employees under the same FEIN (as entered).
  // public: usesVendor = currently verifies via a third-party Form I-9 vendor.
  // fromISO: date to count remaining days from.
  function assessmentFor(kind, paidEmployees, ftes, usesVendor, fromISO) {
    if (fromISO && daysBetween(fromISO, '2000-01-01') === null) {
      return { error: 'from-date' };
    }
    if (kind !== 'private' && kind !== 'public') return { error: 'kind' };

    if (kind === 'public') {
      if (typeof usesVendor !== 'boolean') return { error: 'vendor' };
      var pdate = usesVendor ? EXPANSION_DATE : PUBLIC_DUTY_DATE;
      return {
        kind: kind,
        tier: usesVendor ? 'public-vendor-transition' : 'public-everify',
        covered: true,
        method: 'everify',
        dateISO: pdate,
        daysRemaining: fromISO ? daysBetween(fromISO, pdate) : null,
        dutyDateISO: PUBLIC_DUTY_DATE,
        vendorEndISO: EXPANSION_DATE,
        usesVendor: usesVendor,
        expansionApplies: usesVendor
      };
    }

    if (!isCount(paidEmployees)) return { error: 'employees' };
    if (!isFte(ftes)) return { error: 'ftes' };

    if (paidEmployees === 0) {
      return {
        kind: kind,
        tier: 'not-covered',
        covered: false,
        method: null,
        dateISO: EXPANSION_DATE,
        daysRemaining: fromISO ? daysBetween(fromISO, EXPANSION_DATE) : null,
        paidEmployees: paidEmployees,
        ftes: ftes,
        expansionApplies: false
      };
    }

    var mandatory = ftes >= MANDATORY_FTE;
    var tier, method, expansionApplies = false;
    if (mandatory) {
      // 35+ FTE line already requires E-Verify since Jan. 1, 2023,
      // whatever the coverage-definition change does.
      tier = 'mandatory-everify';
      method = 'everify';
    } else if (paidEmployees < OLD_MIN_EMPLOYEES) {
      // 1-5 paid employees: newly inside the Act on Jan. 1, 2027,
      // with the document alternative (below 35 FTEs).
      tier = 'newly-covered-2027';
      method = 'choice';
      expansionApplies = true;
    } else {
      // 6+ paid employees, below 35 FTEs: covered before and after;
      // E-Verify or the document alternative.
      tier = 'already-covered-choice';
      method = 'choice';
    }
    return {
      kind: kind,
      tier: tier,
      covered: true,
      method: method,
      dateISO: EXPANSION_DATE,
      daysRemaining: fromISO ? daysBetween(fromISO, EXPANSION_DATE) : null,
      paidEmployees: paidEmployees,
      ftes: ftes,
      mandatoryFromISO: MANDATORY_FROM,
      expansionApplies: expansionApplies
    };
  }

  var api = {
    EXPANSION_DATE: EXPANSION_DATE,
    OLD_MIN_EMPLOYEES: OLD_MIN_EMPLOYEES,
    NEW_MIN_EMPLOYEES: NEW_MIN_EMPLOYEES,
    MANDATORY_FTE: MANDATORY_FTE,
    MANDATORY_FROM: MANDATORY_FROM,
    PUBLIC_DUTY_DATE: PUBLIC_DUTY_DATE,
    daysBetween: daysBetween,
    assessmentFor: assessmentFor
  };
  root.TennesseeEverify = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
