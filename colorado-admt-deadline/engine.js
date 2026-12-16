// Colorado Automated Decision-Making Technology (ADMT) Act deadline screen.
// SB26-189 (signed May 14, 2026) repeals and re-enacts the SB24-205 AI Act
// provisions as explained in the enacted-bill summary at leg.colorado.gov:
//   - Developer of a covered ADMT (one used to materially influence a
//     consequential decision): from January 1, 2027, provide deployers
//     technical documentation (intended uses, training-data categories,
//     known limitations, appropriate-use/human-review instructions) and
//     notify deployers of material updates.
//   - Deployer: clear and conspicuous notice at the point of interaction;
//     plain-language description within 30 days after an adverse
//     consequential decision; consumers may request their personal data,
//     correction of incorrect data, and meaningful human review.
//   - Both: retain compliance records at least 3 years.
//   - Attorney General must adopt rules clarifying the post-adverse-outcome
//     disclosure requirements by January 1, 2027.
//   - Enforcement through the Colorado Consumer Protection Act (a violation
//     is a deceptive trade practice); before initiating an action before
//     January 1, 2030 the AG must give 60-day notice/opportunity to cure
//     where a cure is deemed possible. No new private right of action.
//   - Specified entities are exempt to the extent they comply with other
//     legal obligations; this screen does not decide exemptions.
// This engine only runs the three-question applicability screen and returns
// the duties date; coverage and exemption calls are for counsel.
// Source read 2026-12-16: https://leg.colorado.gov/bills/sb26-189 (enacted summary).
(function (root) {
  'use strict';

  var DUTIES_DATE = '2027-01-01';
  var AG_RULES_DEADLINE = '2027-01-01';
  var CURE_WINDOW_END = '2030-01-01';
  var RECORD_RETENTION_YEARS = 3;
  var POST_ADVERSE_NOTICE_DAYS = 30;
  var ROLES = ['developer', 'deployer', 'both'];
  var ANSWERS = ['yes', 'unsure', 'no'];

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

  // role: 'developer' | 'deployer' | 'both'
  // use: whether the ADMT materially influences a consequential decision
  //   (education, employment, housing, financial/lending, insurance,
  //   health-care, essential government services/public benefits)
  // colorado: whether the decisions affect people in Colorado
  // Each of use/colorado: 'yes' | 'unsure' | 'no'.
  // fromISO: date to count remaining days from (defaults handled by caller).
  function assessmentFor(role, use, colorado, fromISO) {
    if (ROLES.indexOf(role) === -1) return { error: 'role' };
    if (ANSWERS.indexOf(use) === -1) return { error: 'use' };
    if (ANSWERS.indexOf(colorado) === -1) return { error: 'colorado' };
    var days = fromISO ? daysBetween(fromISO, DUTIES_DATE) : null;
    if (fromISO && days === null) return { error: 'from-date' };

    var screen;
    if (use === 'no' || colorado === 'no') screen = 'likely-out';
    else if (use === 'yes' && colorado === 'yes') screen = 'in-scope';
    else screen = 'uncertain';

    return {
      role: role,
      tracks: role === 'both' ? ['developer', 'deployer'] : [role],
      screen: screen,
      dateISO: DUTIES_DATE,
      daysRemaining: days,
      agRulesDeadline: AG_RULES_DEADLINE,
      cureWindowEnd: CURE_WINDOW_END,
      recordRetentionYears: RECORD_RETENTION_YEARS,
      postAdverseNoticeDays: POST_ADVERSE_NOTICE_DAYS
    };
  }

  var api = {
    DUTIES_DATE: DUTIES_DATE,
    AG_RULES_DEADLINE: AG_RULES_DEADLINE,
    CURE_WINDOW_END: CURE_WINDOW_END,
    RECORD_RETENTION_YEARS: RECORD_RETENTION_YEARS,
    POST_ADVERSE_NOTICE_DAYS: POST_ADVERSE_NOTICE_DAYS,
    daysBetween: daysBetween,
    assessmentFor: assessmentFor
  };
  root.ColoradoADMT = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
