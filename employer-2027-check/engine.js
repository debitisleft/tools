// 2027 employer compliance quick-check engine.
//
// Triage, not advice. Given one state, a headcount and three flags, it returns
// the dates from the employer-2027 calendar whose stated thresholds match, and
// links the detailed checker for each. Every threshold below is copied from the
// individual engines (all sourced Dec 16-17, 2026; see each page's sources and
// limits). It does not decide exemptions, counting method or legal outcome.
(function (root) {
  'use strict';

  // January 1, 2027 general statewide minimum-wage increases (16 states),
  // from the minimum-wage-2027 engine. cur -> next, USD per hour.
  var MIN_WAGE = [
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

  var STATE_NAMES = {
    AK: 'Alaska', AL: 'Alabama', AR: 'Arkansas', AZ: 'Arizona', CA: 'California',
    CO: 'Colorado', CT: 'Connecticut', DC: 'the District of Columbia', DE: 'Delaware',
    FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', IA: 'Iowa', ID: 'Idaho',
    IL: 'Illinois', IN: 'Indiana', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana',
    MA: 'Massachusetts', MD: 'Maryland', ME: 'Maine', MI: 'Michigan', MN: 'Minnesota',
    MO: 'Missouri', MS: 'Mississippi', MT: 'Montana', NC: 'North Carolina',
    ND: 'North Dakota', NE: 'Nebraska', NH: 'New Hampshire', NJ: 'New Jersey',
    NM: 'New Mexico', NV: 'Nevada', NY: 'New York', OH: 'Ohio', OK: 'Oklahoma',
    OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina',
    SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VA: 'Virginia',
    VT: 'Vermont', WA: 'Washington', WI: 'Wisconsin', WV: 'West Virginia',
    WY: 'Wyoming'
  };

  var LINKS = {
    'min-wage': 'https://tools.everframelabs.com/minimum-wage-2027/',
    'ct-sick': 'https://tools.everframelabs.com/connecticut-sick-leave-2027/',
    'il-jury': 'https://tools.everframelabs.com/illinois-jury-duty-2027/',
    'il-license': 'https://tools.everframelabs.com/illinois-drivers-license-2027/',
    'tn-everify': 'https://tools.everframelabs.com/tennessee-everify-2027/',
    'co-admt': 'https://tools.everframelabs.com/colorado-admt-deadline/',
    'wa-fair': 'https://tools.everframelabs.com/washington-fair-chance-2027/',
    'wa-pfml': 'https://tools.everframelabs.com/washington-pfml-job-protection-2027/',
    'sf-pplo': 'https://tools.everframelabs.com/sf-paid-parental-leave-2027/',
    'ada-titleii': 'https://tools.everframelabs.com/ada-title-ii-deadline/',
    'hhs-504': 'https://tools.everframelabs.com/section-504-deadline/'
  };

  var LINK_TEXT = {
    'min-wage': 'Estimate the payroll cost',
    'ct-sick': 'Check your coverage date',
    'il-jury': 'Check your tier and cost',
    'il-license': 'Check a job posting',
    'tn-everify': 'Check your tier and method',
    'co-admt': 'Check your track',
    'wa-fair': 'Check your date',
    'wa-pfml': 'Check your tier',
    'sf-pplo': 'Check an employee',
    'ada-titleii': 'Find your date',
    'hhs-504': 'Find your date'
  };

  function isCount(n) {
    return typeof n === 'number' && isFinite(n) && Math.floor(n) === n && n >= 0;
  }

  function money(n) {
    return '$' + Number(n).toFixed(2);
  }

  function findMinWage(code) {
    for (var i = 0; i < MIN_WAGE.length; i++) {
      if (MIN_WAGE[i].code === code) return MIN_WAGE[i];
    }
    return null;
  }

  function stateName(code) {
    return STATE_NAMES[code] || 'your state';
  }

  function item(key, dateISO, dateLabel, title, detail, dates) {
    return {
      key: key,
      dateISO: dateISO,
      dateLabel: dateLabel,
      title: title,
      detail: detail,
      link: LINKS[key],
      linkText: LINK_TEXT[key],
      dates: dates || null
    };
  }

  // input: { state: 'CT', employees: 8, sf: false, publicEntity: false,
  //          hhsFunding: false, aiDecisions: false }
  function evaluate(input) {
    input = input || {};
    var code = String(input.state || '').toUpperCase();
    if (code === 'OTHER') code = 'OTHER';
    var employees = Number(input.employees);
    if (!code) return { error: 'state' };
    if (!isCount(employees)) return { error: 'employees' };
    var sf = !!input.sf;
    var publicEntity = !!input.publicEntity;
    var hhsFunding = !!input.hhsFunding;
    var aiDecisions = !!input.aiDecisions;
    var name = code === 'OTHER' ? 'your state' : stateName(code);

    var applicable = [];
    var skipped = [];

    // 1) Statewide minimum-wage increases.
    var mw = findMinWage(code);
    if (mw) {
      var diff = Math.round((mw.next - mw.cur) * 100) / 100;
      applicable.push(item(
        'min-wage', '2027-01-01', 'Jan. 1, 2027',
        name + ' minimum wage rises to ' + money(mw.next),
        'From ' + money(mw.cur) + ' to ' + money(mw.next) + ' an hour (+' + money(diff) + '). Applies to employers with minimum-wage workers in ' + name + '; the cost is the gap between the old and new rate.'
      ));
    } else if (code === 'AK') {
      applicable.push(item(
        'min-wage', '2027-07-01', 'Jul. 1, 2027',
        'Alaska minimum wage rises to $15.00',
        'Alaska is the one 2027 raise outside the January 1 group: it moves to $15.00 an hour on July 1, 2027.'
      ));
    } else if (code !== 'OTHER') {
      skipped.push({ key: 'min-wage', title: 'Statewide minimum-wage increase', reason: 'No January 1, 2027 general increase in ' + name + ' on this list.' });
    }

    // 2) Connecticut paid sick leave.
    if (code === 'CT') {
      if (employees >= 1) {
        applicable.push(item(
          'ct-sick', '2027-01-01', 'Jan. 1, 2027',
          'Connecticut paid sick leave reaches employers with 1\u201310 employees',
          employees >= 11
            ? 'You said ' + employees + ' employees in Connecticut \u2014 employers with 11+ have been covered since January 1, 2026; the 2027 date extends the law to as few as one employee. Accrual is 1 hour per 30 hours worked, capped at 40 hours a year.'
            : 'You said ' + employees + ' employees in Connecticut. Employers with 11+ were covered January 1, 2026; at 1+ the coverage starts January 1, 2027. Accrual is 1 hour per 30 hours worked, capped at 40 hours a year.'
        ));
      } else {
        skipped.push({ key: 'ct-sick', title: 'Connecticut paid sick leave', reason: 'Needs at least one employee in Connecticut; you said 0.' });
      }
    }

    // 3) Illinois jury duty.
    if (code === 'IL') {
      if (employees >= 26) {
        applicable.push(item(
          'il-jury', '2027-01-01', 'Jan. 1, 2027',
          'Illinois employers with 26+ employees must pay a juror\u2019s regular rate',
          'You said ' + employees + ' employees in Illinois (threshold 26+). Pay the employee\u2019s regular rate for time on jury duty; the statute states no cap. Employers with 25 or fewer are exempt from the pay duty, though job-protected leave and anti-retaliation still apply.'
        ));
      } else {
        skipped.push({ key: 'il-jury', title: 'Illinois jury-duty pay', reason: 'Needs 26+ employees; you said ' + employees + '.' });
      }
      if (employees >= 15) {
        applicable.push(item(
          'il-license', '2027-01-01', 'Jan. 1, 2027',
          'Illinois driver\u2019s-license posting rule takes effect',
          'You said ' + employees + ' employees in Illinois (threshold 15+, and employment agencies). A specific job posting may not state that an applicant must have a valid driver\u2019s license unless driving is an essential function and a business necessity \u2014 and then it must briefly explain why (820 ILCS 75/17).'
        ));
      } else {
        skipped.push({ key: 'il-license', title: 'Illinois driver\u2019s-license posting rule', reason: 'Needs 15+ employees; you said ' + employees + '.' });
      }
    }

    // 4) Tennessee E-Verify.
    if (code === 'TN') {
      if (employees >= 1) {
        applicable.push(item(
          'tn-everify', '2027-01-01', 'Jan. 1, 2027',
          'Tennessee E-Verify coverage expands to one employee',
          'You said ' + employees + ' employees in Tennessee. The threshold drops from 6 to 1 paid employee for employees hired on or after January 1, 2027. Below 35 FTEs, an employer may use E-Verify or a listed document; at 35+ FTEs E-Verify is mandatory. Public employers have been covered since July 1, 2026.'
        ));
      } else {
        skipped.push({ key: 'tn-everify', title: 'Tennessee E-Verify expansion', reason: 'Needs at least one paid employee; you said 0.' });
      }
    }

    // 5) Colorado automated decision-making.
    if (code === 'CO') {
      if (aiDecisions) {
        applicable.push(item(
          'co-admt', '2027-01-01', 'Jan. 1, 2027',
          'Colorado automated decision-making duties begin',
          'You said you develop or deploy consequential automated decision tools. Developer documentation and material-change notices; deployer point-of-interaction notice, 30-day post-adverse-outcome notice, data and human-review rights; records kept at least three years. Attorney General disclosure rules are due by this date (SB26-189).'
        ));
      } else {
        skipped.push({ key: 'co-admt', title: 'Colorado automated decision-making duties', reason: 'Only flagged if you develop or deploy consequential automated decision tools.' });
      }
    }

    // 6) Washington Fair Chance.
    if (code === 'WA') {
      if (employees >= 1) {
        applicable.push(item(
          'wa-fair', '2027-01-01', 'Jan. 1, 2027',
          employees >= 15
            ? 'Washington Fair Chance rules apply at 15+ employees'
            : 'Washington Fair Chance amendments reach employers with fewer than 15 employees',
          'You said ' + employees + ' employees in Washington. Employers with 15+ have been under the amended RCW 49.94 duties since July 1, 2026; those with fewer than 15 join on January 1, 2027. Criminal-history inquiries wait until the applicant is otherwise qualified and has a conditional offer; arrest and juvenile records are limited, and adult-conviction actions need a documented assessment and two-step notices.'
        ));
      } else {
        skipped.push({ key: 'wa-fair', title: 'Washington Fair Chance amendments', reason: 'Needs at least one employee in Washington; you said 0.' });
      }
      if (employees >= 15) {
        applicable.push(item(
          'wa-pfml', '2027-01-01', 'Jan. 1, 2027',
          'Washington Paid Leave job protection expands to 15+ employees',
          'You said ' + employees + ' employees in Washington. The tier was 25 or more for leave ending in 2026 and drops to 15 or more on January 1, 2027 (8 or more from January 1, 2028). Employees qualify after 180 calendar days. Restore the same or equivalent job, continue healthcare as if working, and send written notice after 14 days on leave.'
        ));
      } else {
        skipped.push({ key: 'wa-pfml', title: 'Washington Paid Leave job protection', reason: employees >= 8 ? '15+ for 2027; the 8+ tier arrives January 1, 2028.' : 'Needs 15+ Washington employees for the 2027 tier.' });
      }
    }

    // 7) San Francisco paid parental leave.
    if (sf && code === 'CA' && employees >= 20) {
      if (employees >= 100) {
        applicable.push(item(
          'sf-pplo', '2027-01-01', 'Jan. 1, 2027',
          'San Francisco paid parental leave: 90-day tenure at 100+ employees',
          'You have San Francisco employees and 100+ employees (anywhere). Ordinance 162-26 cuts the PPLO tenure line from 180 to 90 days for leave periods beginning on or after January 1, 2027 at 100+ employees. Coverage stays at 20+ employees; the 8 SF hours/week, 40% SF share and California PFL tests are unchanged.'
        ));
      } else {
        applicable.push(item(
          'sf-pplo', '2028-01-01', 'Jan. 1, 2028',
          'San Francisco paid parental leave: 90-day tenure arrives for 20\u201399 employees',
          'You have San Francisco employees and ' + employees + ' employees (anywhere). Coverage is 20+; the 90-day tenure line reaches 20\u201399-employee employers for leave periods beginning on or after January 1, 2028 (100+ already on January 1, 2027). Today the tenure test is 180 days.'
        ));
      }
    } else if (sf && code === 'CA') {
      skipped.push({ key: 'sf-pplo', title: 'San Francisco paid parental leave', reason: 'Needs 20+ employees; you said ' + employees + '.' });
    }

    // 8) ADA Title II (public entities).
    if (publicEntity) {
      applicable.push(item(
        'ada-titleii', '2027-04-26', 'Apr. 26, 2027 or Apr. 26, 2028',
        'ADA Title II web accessibility deadline for public entities',
        'State and local government entities with a 2020 Census population of 50,000 or more: April 26, 2027. Under 50,000 and special district governments: April 26, 2028. Web content and mobile apps must meet WCAG 2.1 Level AA. Use the finder for your population tier.',
        ['2027-04-26', '2028-04-26']
      ));
    } else {
      skipped.push({ key: 'ada-titleii', title: 'ADA Title II web accessibility', reason: 'Public entities only; you did not mark yourself as one.' });
    }

    // 9) HHS Section 504 (HHS funding recipients).
    if (hhsFunding) {
      if (employees >= 15) {
        applicable.push(item(
          'hhs-504', '2027-05-11', 'May 11, 2027',
          'HHS Section 504 web accessibility deadline at 15+ employees',
          'You said ' + employees + ' employees and HHS funding. Recipients of HHS federal financial assistance with 15 or more employees: May 11, 2027. Web content and mobile apps must meet WCAG 2.1 Level AA. A court challenge (NFB v. DOJ/HHS) is pending.'
        ));
      } else {
        applicable.push(item(
          'hhs-504', '2028-05-10', 'May 10, 2028',
          'HHS Section 504 web accessibility deadline under 15 employees',
          'You said ' + employees + ' employees and HHS funding. Recipients with fewer than 15 employees: May 10, 2028. Web content and mobile apps must meet WCAG 2.1 Level AA. A court challenge (NFB v. DOJ/HHS) is pending.'
        ));
      }
    } else {
      skipped.push({ key: 'hhs-504', title: 'HHS Section 504 web accessibility', reason: 'HHS funding recipients only; you did not mark that.' });
    }

    applicable.sort(function (a, b) {
      if (a.dateISO !== b.dateISO) return a.dateISO < b.dateISO ? -1 : 1;
      return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
    });

    return {
      state: code,
      stateName: name,
      employees: employees,
      applicable: applicable,
      skipped: skipped
    };
  }

  function icsEscape(value) {
    return String(value == null ? '' : value)
      .replace(/\\/g, '\\\\')
      .replace(/\r\n|\r|\n/g, '\\n')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,');
  }

  function foldIcsLine(line) {
    if (typeof TextEncoder === 'undefined') return line;
    var encoder = new TextEncoder();
    if (encoder.encode(line).length <= 75) return line;
    var out = [];
    var current = '';
    var bytes = 0;
    for (var i = 0; i < line.length; i++) {
      var codePoint = line.codePointAt(i);
      var ch = String.fromCodePoint(codePoint);
      if (codePoint > 0xFFFF) i++;
      var size = encoder.encode(ch).length;
      if (bytes + size > 75) {
        out.push(current);
        current = ' ';
        bytes = 1;
      }
      current += ch;
      bytes += size;
    }
    out.push(current);
    return out.join('\r\n');
  }

  function icsDay(iso) {
    return String(iso).replace(/-/g, '');
  }

  function icsStamp(value) {
    var date = value instanceof Date ? value : new Date(value || Date.now());
    function two(n) { return n < 10 ? '0' + n : String(n); }
    return date.getUTCFullYear() + two(date.getUTCMonth() + 1) + two(date.getUTCDate()) +
      'T' + two(date.getUTCHours()) + two(date.getUTCMinutes()) + two(date.getUTCSeconds()) + 'Z';
  }

  function icsEventCount(result) {
    if (!result || !result.applicable) return 0;
    return result.applicable.reduce(function (total, it) {
      return total + (it.dates && it.dates.length ? it.dates.length : 1);
    }, 0);
  }

  // A one-time calendar file for the dates this check flagged. It is not a
  // subscription; the full 16-date calendar remains the ongoing feed.
  function buildIcs(result, options) {
    options = options || {};
    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Everframe Labs//2027 Employer Compliance Quick Check//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:2027 Employer Compliance Dates'
    ];
    var stamp = icsStamp(options.dtstamp);
    var items = result && result.applicable ? result.applicable : [];
    items.forEach(function (it) {
      var dates = it.dates && it.dates.length ? it.dates : [it.dateISO];
      dates.forEach(function (iso) {
        var summary = it.title + (dates.length > 1 ? ' (' + iso.slice(0, 4) + ' date)' : '');
        lines.push('BEGIN:VEVENT');
        lines.push('UID:' + it.key + '-' + iso + '@tools.everframelabs.com');
        lines.push('DTSTAMP:' + stamp);
        lines.push('DTSTART;VALUE=DATE:' + icsDay(iso));
        lines.push('SUMMARY:' + icsEscape(summary));
        lines.push('DESCRIPTION:' + icsEscape(it.detail + '\nSource/checker: ' + it.link));
        lines.push('URL:' + it.link);
        lines.push('TRANSP:TRANSPARENT');
        lines.push('BEGIN:VALARM');
        lines.push('ACTION:DISPLAY');
        lines.push('DESCRIPTION:' + icsEscape('7 days: ' + it.title));
        lines.push('TRIGGER:-P7D');
        lines.push('END:VALARM');
        lines.push('END:VEVENT');
      });
    });
    lines.push('END:VCALENDAR');
    return lines.map(foldIcsLine).join('\r\n') + '\r\n';
  }

  var api = {
    MIN_WAGE: MIN_WAGE,
    STATE_NAMES: STATE_NAMES,
    LINKS: LINKS,
    evaluate: evaluate,
    buildIcs: buildIcs,
    icsEventCount: icsEventCount
  };
  root.Employer2027Check = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
