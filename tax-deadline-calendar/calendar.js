// Tax Deadline Calendar engine - federal filing and payment dates plus a calendar file.
// No DOM, no network, no storage. Works in the browser (window.TaxCalendar) and in
// Node (module.exports) so the same data powers the page, the .ics files and the tests.
'use strict';

(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.TaxCalendar = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  // Federal holidays in the window the calendar covers. A deadline that lands on a
  // weekend or one of these moves to the next business day (26 USC 7503).
  var HOLIDAYS = Object.freeze([
    '2027-01-01', // New Year's Day
    '2027-01-18', // Martin Luther King Jr. Day
    '2027-02-15', // Washington's Birthday
    '2027-04-16', // Emancipation Day (District of Columbia; the IRS closes)
    '2027-05-31', // Memorial Day
    '2027-06-18', // Juneteenth (observed; the 19th is a Saturday)
    '2027-07-05', // Independence Day (observed; the 4th is a Sunday)
    '2027-09-06', // Labor Day
    '2027-10-11', // Columbus Day
    '2027-11-11', // Veterans Day
    '2027-11-25', // Thanksgiving
    '2027-12-24', // Christmas (observed; the 25th is a Saturday)
    '2028-01-17'  // Martin Luther King Jr. Day
  ]);

  var PROFILES = Object.freeze([
    Object.freeze({ key: 'individual', label: 'Individual taxpayer', hint: 'W-2, retirement contributions, personal estimates' }),
    Object.freeze({ key: 'soleprop', label: 'Sole proprietor / 1099', hint: 'Schedule C, quarterly estimates, 1099-NEC' }),
    Object.freeze({ key: 'entity', label: 'S corp or partnership', hint: '1120-S, 1065, entity returns and extensions' }),
    Object.freeze({ key: 'employer', label: 'Employer with payroll', hint: 'W-2, 941, 940, electronic filing' }),
    Object.freeze({ key: 'preparer', label: 'EA / CPA / tax preparer', hint: 'CE deadlines and the client season' })
  ]);

  // Dates are the statutory due dates. `shift` is applied by deadlineDate().
  var EVENTS = Object.freeze([
    Object.freeze({
      id: 'est-q4-2026',
      date: '2027-01-15',
      title: 'Q4 2026 estimated tax payment',
      who: Object.freeze(['individual', 'soleprop']),
      detail: 'Fourth quarter estimate for tax year 2026. Safe harbor: 90% of this year\'s tax or 100% of last year\'s (110% if 2026 AGI was over $150,000).',
      miss: 'If you miss it: the charge is interest, not a flat penalty, and it runs from the installment date. Pay what you can now - the clock stops when the payment lands.',
      link: 'https://debitisleft.github.io/tools/'
    }),
    Object.freeze({
      id: 'info-returns-recipient',
      date: '2027-01-31',
      title: '1099-NEC, 1099-MISC and W-2 to recipients',
      who: Object.freeze(['soleprop', 'entity', 'employer']),
      detail: 'Forms go to the people you paid or employed, and the same date sends 1099-NEC and W-2 to the IRS and Social Security, paper or electronic. For 2026 payments the 1099-NEC threshold is $2,000, not the old $600 (OBBBA 70433, IRC 6041).',
      miss: 'If you miss it: there is no extension for getting forms to recipients. Penalties under 26 USC 6721 and 6722 are assessed per form, so send what is ready and correct the rest.',
      link: 'https://debitisleft.com/tools/calculators/'
    }),
    Object.freeze({
      id: 'payroll-q4',
      date: '2027-01-31',
      title: 'Form 941 (Q4 2026) and Form 940 (2026 FUTA)',
      who: Object.freeze(['employer']),
      detail: 'Quarterly payroll return and the annual federal unemployment return for the year just ended.',
      miss: 'If you miss it: file the return even without the money. Failure to file and failure to deposit are separate penalties and both run from the original date.',
      link: 'https://debitisleft.com/tools/calculators/'
    }),
    Object.freeze({
      id: 'info-returns-paper',
      date: '2027-02-28',
      title: 'Paper 1099 series (MISC, INT, DIV, R, S) with Form 1096',
      who: Object.freeze(['soleprop', 'entity', 'employer']),
      detail: 'The February 28 date is only for 1099s filed on paper, with Form 1096 as the cover sheet - and paper is closed at 10 or more information returns, where e-filing is required. 1099-NEC and W-2 are not on this date; they were due January 31.',
      miss: 'If you miss it: file electronically by March 31 instead of mailing late, because paper has no extension.',
      link: 'https://debitisleft.com/tools/calculators/'
    }),
    Object.freeze({
      id: 'entity-returns',
      date: '2027-03-15',
      title: 'S corp (1120-S) and partnership (1065) returns',
      who: Object.freeze(['entity']),
      detail: 'Calendar-year entity returns, or Form 7004 to extend to September 15. A new entity electing S status for 2027 files Form 2553 by this date.',
      miss: 'If you miss it: Form 7004 buys six months, not the tax. A missed Form 2553 election is the expensive one - the entity is taxed as a C corporation for the year.',
      link: 'https://debitisleft.com/tools/calculators/'
    }),
    Object.freeze({
      id: 'efile-information-returns',
      date: '2027-03-31',
      title: 'Electronic filing deadline: 1099 series and W-2',
      who: Object.freeze(['soleprop', 'entity', 'employer']),
      detail: 'The electronic filing window for 2026 information returns closes March 31. Paper 1099-MISC and the rest of the series were due February 28; 1099-NEC and W-2 were due January 31.',
      miss: 'If you miss it: the forms are late with the IRS even when recipients already have theirs, and 6721 and 6722 penalties are per form.',
      link: 'https://debitisleft.com/tools/calculators/'
    }),
    Object.freeze({
      id: 'return-1040',
      date: '2027-04-15',
      title: '2026 individual return (1040) and balance due',
      who: Object.freeze(['individual', 'soleprop', 'preparer']),
      detail: 'An extension moves the filing date, not the payment date. Same day: the last day to fund a 2026 IRA or HSA contribution.',
      miss: 'If you miss it: Form 4868 moves filing six months. 26 USC 6651 adds 5% a month for filing late and 0.5% a month for paying late, and the balance is still due April 15.',
      link: 'https://debitisleft.github.io/tools/'
    }),
    Object.freeze({
      id: 'return-1120',
      date: '2027-04-15',
      title: 'C corp return (1120)',
      who: Object.freeze(['entity']),
      detail: 'Calendar-year C corporation return and payment, or Form 7004 to extend to October 15.',
      miss: 'If you miss it: Form 7004 extends the return to October 15, but the tax was due April 15 and interest starts there.',
      link: 'https://debitisleft.com/tools/calculators/'
    }),
    Object.freeze({
      id: 'fbar',
      date: '2027-04-15',
      title: 'FBAR (FinCEN 114)',
      who: Object.freeze(['individual', 'soleprop', 'entity']),
      detail: 'Foreign accounts whose combined value topped $10,000 at any point in 2026. The extension to October 15 is automatic - no form required.',
      miss: 'If you miss it: the penalty is not capped by the tax you owe - a willful violation can cost more than the account holds.',
      link: 'https://debitisleft.com/tools/calculators/'
    }),
    Object.freeze({
      id: 'est-q1-2027',
      date: '2027-04-15',
      title: 'Q1 2027 estimated tax payment',
      who: Object.freeze(['individual', 'soleprop']),
      detail: 'First estimate for the year you are filing in. Four equal dates; a lump sum in April is late for the January and April installments.',
      miss: 'If you miss it: each installment is judged on its own date, so paying double in June does not repair April. Form 2210 at filing computes the charge.',
      link: 'https://debitisleft.com/tools/calculators/'
    }),
    Object.freeze({
      id: 'payroll-q1-2027',
      date: '2027-04-30',
      title: 'Form 941 (Q1 2027)',
      who: Object.freeze(['employer']),
      detail: 'Quarterly payroll return for January through March 2027.',
      miss: 'If you miss it: file even without the money, because failure to file and failure to deposit are separate penalties.',
      link: 'https://debitisleft.com/tools/calculators/'
    }),
    Object.freeze({
      id: 'est-q2-2027',
      date: '2027-06-15',
      title: 'Q2 2027 estimated tax payment',
      who: Object.freeze(['individual', 'soleprop']),
      detail: 'Second installment. The IRS treats each installment as its own deadline, so underpayment penalties accrue per quarter.',
      miss: 'If you miss it: the charge runs from June 15 until paid, and the September 15 installment is still due on its own date.',
      link: 'https://debitisleft.com/tools/calculators/'
    }),
    Object.freeze({
      id: 'payroll-q2-2027',
      date: '2027-07-31',
      title: 'Form 941 (Q2 2027)',
      who: Object.freeze(['employer']),
      detail: 'Quarterly payroll return for April through June 2027, with the deposits for that quarter already due.',
      miss: 'If you miss it: the repair is the same every quarter - file late with a statement, pay what you can, and expect both the filing and the deposit penalty.',
      link: 'https://debitisleft.com/tools/calculators/'
    }),
    Object.freeze({
      id: 'est-q3-2027',
      date: '2027-09-15',
      title: 'Q3 2027 estimated tax payment',
      who: Object.freeze(['individual', 'soleprop']),
      detail: 'Third installment, due September 15. The payment covers June through August income, so a strong summer does not wait until January.',
      miss: 'If you miss it: the charge runs from September 15, and a January payment does not rewind it.',
      link: 'https://debitisleft.com/tools/calculators/'
    }),
    Object.freeze({
      id: 'extended-entity',
      date: '2027-09-15',
      title: 'Extended S corp and partnership returns',
      who: Object.freeze(['entity']),
      detail: 'Last day for a calendar-year 1120-S or 1065 that filed Form 7004 in March.',
      miss: 'If you miss it: this is the last date. A calendar-year 1120-S or 1065 gets no second extension.',
      link: 'https://debitisleft.com/tools/calculators/'
    }),
    Object.freeze({
      id: 'payroll-q3-2027',
      date: '2027-10-31',
      title: 'Form 941 (Q3 2027)',
      who: Object.freeze(['employer']),
      detail: 'Quarterly payroll return for July through September 2027.',
      miss: 'If you miss it: file the return even if you cannot pay it - the deposit penalty is computed separately and keeps growing.',
      link: 'https://debitisleft.com/tools/calculators/'
    }),
    Object.freeze({
      id: 'extended-1040',
      date: '2027-10-15',
      title: 'Extended 2026 individual and C corp returns',
      who: Object.freeze(['individual', 'soleprop', 'entity', 'preparer']),
      detail: 'Final filing date for a 2026 return on extension, and the automatic FBAR extension date.',
      miss: 'If you miss it: there is no further extension. File what is complete and amend - that is far cheaper than not filing at all.',
      link: 'https://debitisleft.github.io/tools/'
    }),
    Object.freeze({
      id: 'ea-ce-year',
      date: '2027-12-31',
      title: 'EA continuing education: 2027 minimum',
      who: Object.freeze(['preparer']),
      detail: 'At least 16 hours in the calendar year, including 2 hours of ethics, per 31 CFR 10.6(e)(2). Hours do not carry between years.',
      miss: 'If you miss it: hours do not carry over between years, and the three-year cycle still has to clear 72 hours.',
      link: 'https://debitisleft.github.io/ea-ce-tracker/'
    }),
    Object.freeze({
      id: 'est-q4-2027',
      date: '2028-01-15',
      title: 'Q4 2027 estimated tax payment',
      who: Object.freeze(['individual', 'soleprop']),
      detail: 'January 15, 2028 is a Saturday and the following Monday is Martin Luther King Jr. Day, so the payment is due Tuesday the 18th.',
      miss: 'If you miss it: the charge runs from the due date in January, so paying with the April return is already late.',
      link: 'https://debitisleft.com/tools/calculators/'
    })
  ]);

  function toISODate(value) {
    var d = value instanceof Date ? value : new Date(value + 'T00:00:00Z');
    return d.toISOString().slice(0, 10);
  }

  function isHoliday(iso) {
    return HOLIDAYS.indexOf(iso) !== -1;
  }

  // 26 USC 7503: a due date on a Saturday, Sunday or legal holiday moves to the next
  // day that is not one of those.
  function deadlineDate(iso) {
    var d = new Date(iso + 'T00:00:00Z');
    for (var guard = 0; guard < 10; guard += 1) {
      var day = d.getUTCDay();
      var current = toISODate(d);
      if (day !== 0 && day !== 6 && !isHoliday(current)) return current;
      d.setUTCDate(d.getUTCDate() + 1);
    }
    return toISODate(d);
  }

  function isShifted(event) {
    return deadlineDate(event.date) !== event.date;
  }

  function eventsFor(profiles) {
    var wanted = Array.isArray(profiles) ? profiles : [profiles];
    return EVENTS
      .filter(function (e) {
        if (!wanted.length) return true;
        return wanted.some(function (p) { return e.who.indexOf(p) !== -1; });
      })
      .map(function (e) {
        return {
          id: e.id,
          date: e.date,
          due: deadlineDate(e.date),
          shifted: isShifted(e),
          title: e.title,
          detail: e.detail,
          miss: e.miss,
          link: e.link,
          who: e.who.slice()
        };
      })
      .sort(function (a, b) {
        if (a.due === b.due) return a.title < b.title ? -1 : 1;
        return a.due < b.due ? -1 : 1;
      });
  }

  function icsEscape(text) {
    return String(text)
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }

  // RFC 5545 lines are limited to 75 octets; continuations start with a space.
  function foldLine(line) {
    var out = [];
    var current = '';
    var bytes = 0;
    for (var i = 0; i < line.length; i += 1) {
      var ch = line[i];
      var size = BufferByteLength(ch);
      if (bytes + size > 73) {
        out.push(current);
        current = ' ' + ch;
        bytes = 1 + size;
      } else {
        current += ch;
        bytes += size;
      }
    }
    out.push(current);
    return out.join('\r\n');
  }

  function BufferByteLength(ch) {
    var code = ch.codePointAt(0);
    if (code < 0x80) return 1;
    if (code < 0x800) return 2;
    if (code < 0x10000) return 3;
    return 4;
  }

  function icsFor(profiles, options) {
    var opts = options || {};
    var stamp = opts.stamp || '20261210T000000Z';
    var name = opts.name || 'Federal tax deadlines';
    var out = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Debit Is Left//Tax Deadline Calendar//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:' + icsEscape(name),
      'X-WR-CALDESC:' + icsEscape('Federal filing, payment and continuing-education deadlines from Debit Is Left.'),
      'X-WR-TIMEZONE:UTC'
    ];
    eventsFor(profiles).forEach(function (e) {
      var start = e.due.replace(/-/g, '');
      var endDate = new Date(e.due + 'T00:00:00Z');
      endDate.setUTCDate(endDate.getUTCDate() + 1);
      out.push('BEGIN:VEVENT');
      out.push('UID:' + e.id + '@debitisleft.github.io');
      out.push('DTSTAMP:' + stamp);
      out.push('DTSTART;VALUE=DATE:' + start);
      out.push('DTEND;VALUE=DATE:' + toISODate(endDate).replace(/-/g, ''));
      out.push('SUMMARY:' + icsEscape(e.title));
      out.push('DESCRIPTION:' + icsEscape(e.detail + ' ' + e.miss + ' More: ' + e.link));
      out.push('URL:' + e.link);
      out.push('TRANSP:TRANSPARENT');
      out.push('BEGIN:VALARM');
      out.push('TRIGGER:-P7D');
      out.push('ACTION:DISPLAY');
      out.push('DESCRIPTION:' + icsEscape(e.title));
      out.push('END:VALARM');
      out.push('END:VEVENT');
    });
    out.push('END:VCALENDAR');
    return out.map(foldLine).join('\r\n') + '\r\n';
  }

  // The directory this page lives in: no query, no fragment, no index.html, and a
  // trailing slash. Both feed links and embed snippets are built from it, so a copy
  // of the page on another host points at its own files.
  function basePath(baseUrl) {
    var base = String(baseUrl || '').split('#')[0].split('?')[0].replace(/index\.html$/, '');
    if (base.charAt(base.length - 1) !== '/') base += '/';
    return base;
  }

  // Accepts an array or a comma-separated string, drops unknown keys and returns
  // them in the canonical profile order.
  function normalizeProfiles(profiles) {
    var wanted = Array.isArray(profiles) ? profiles
      : (profiles ? String(profiles).split(',') : []);
    wanted = wanted.map(function (p) { return String(p).trim(); });
    var out = [];
    PROFILES.forEach(function (p) {
      if (wanted.indexOf(p.key) !== -1) out.push(p.key);
    });
    return out;
  }

  // Subscribe URLs for one feed. `baseUrl` is the page URL the visitor is on, so a
  // white-label copy on another host produces links to its own feeds.
  function subscribeUrls(baseUrl, file, name) {
    var base = basePath(baseUrl);
    var url = base + 'ics/' + file;
    var enc = encodeURIComponent(url);
    return {
      url: url,
      webcal: 'webcal://' + url.replace(/^https?:\/\//, ''),
      google: 'https://calendar.google.com/calendar/render?cid=' + enc,
      outlook: 'https://outlook.live.com/calendar/0/addfromweb?url=' + enc +
        '&name=' + encodeURIComponent(name || 'Tax deadlines')
    };
  }

  // Address of the same page in embed mode. All profiles is the default, so the
  // parameter is only written when the set is narrower than that.
  function embedUrl(baseUrl, options) {
    var opts = options || {};
    var keys = normalizeProfiles(opts.profiles);
    var url = basePath(baseUrl) + '?embed=1';
    if (keys.length && keys.length < PROFILES.length) url += '&p=' + keys.join(',');
    return url;
  }

  // Copy-paste iframe for a firm's own site. Height is clamped so a typo cannot
  // produce a 40,000px frame, and the src is attribute-escaped.
  function embedSnippet(baseUrl, options) {
    var opts = options || {};
    var height = Math.round(Number(opts.height) || 760);
    if (!isFinite(height)) height = 760;
    height = Math.max(360, Math.min(2200, height));
    var src = embedUrl(baseUrl, opts).replace(/&/g, '&amp;');
    var title = String(opts.title || '2027 federal tax deadlines')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    return '<iframe src="' + src + '" width="100%" height="' + height + '"' +
      ' style="border:0;max-width:100%" loading="lazy" title="' + title + '"></iframe>';
  }

  function nextDeadline(profiles, fromDate) {
    var from = toISODate(fromDate || new Date());
    var list = eventsFor(profiles);
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].due >= from) return list[i];
    }
    return null;
  }

  function daysUntil(iso, fromDate) {
    var from = new Date(toISODate(fromDate || new Date()) + 'T00:00:00Z');
    var target = new Date(iso + 'T00:00:00Z');
    return Math.round((target - from) / 86400000);
  }

  return {
    HOLIDAYS: HOLIDAYS,
    PROFILES: PROFILES,
    EVENTS: EVENTS,
    toISODate: toISODate,
    isHoliday: isHoliday,
    deadlineDate: deadlineDate,
    eventsFor: eventsFor,
    icsEscape: icsEscape,
    icsFor: icsFor,
    basePath: basePath,
    normalizeProfiles: normalizeProfiles,
    subscribeUrls: subscribeUrls,
    embedUrl: embedUrl,
    embedSnippet: embedSnippet,
    nextDeadline: nextDeadline,
    daysUntil: daysUntil
  };
}));
