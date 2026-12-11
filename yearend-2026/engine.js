/* 2026 year-end tax checklist engine.
   Pure functions, no DOM. Amounts verified against IRS primary sources:
   - Rev. Proc. 2025-32 (standard deduction, capital-gain breakpoints)
   - IRS news release + Notice 2025-67 (401(k)/IRA limits for 2026)
   - Rev. Proc. 2025-19 (HSA limits for 2026)
*/
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YearEnd = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var YEAR = 2026;

  var DEADLINES = {
    dec31: '2026-12-31',
    jan15: '2027-01-15',
    apr01: '2027-04-01',
    apr15: '2027-04-15'
  };

  var LIMITS = {
    deferral: 24500,
    catchup50: 8000,
    catchup6063: 11250,
    ira: 7500,
    iraCatchup: 1100,
    hsaSelf: 4400,
    hsaFamily: 8750,
    hsaCatchup55: 1000,
    ltcgZero: { single: 49450, mfj: 98900, mfs: 49450, hoh: 66200 },
    ltcg15: { single: 545500, mfj: 613700, mfs: 306850, hoh: 579600 }
  };

  var SOURCES = {
    deferral: 'https://www.irs.gov/newsroom/401k-limit-increases-to-24500-for-2026-ira-limit-increases-to-7500',
    ira: 'https://www.irs.gov/retirement-plans/plan-participant-employee/retirement-topics-ira-contribution-limits',
    hsa: 'https://www.irs.gov/publications/p969',
    rmd: 'https://www.irs.gov/retirement-plans/retirement-plan-and-ira-required-minimum-distributions-faqs',
    charity: 'https://www.irs.gov/charities-non-profits/charitable-organizations/charitable-contribution-deductions',
    gains: 'https://www.irs.gov/taxtopics/tc409',
    wash: 'https://www.irs.gov/publications/p550',
    fsa: 'https://www.irs.gov/publications/p969',
    solo401k: 'https://www.irs.gov/retirement-plans/one-participant-401k-plans',
    sep: 'https://www.irs.gov/retirement-plans/plan-sponsor/simplified-employee-pension-plan-sep',
    estimates: 'https://www.irs.gov/forms-pubs/about-form-1040-es',
    records: 'https://www.irs.gov/publications/p526'
  };

  var OUR = {
    itemize: { url: 'https://debitisleft.github.io/tools/itemize-or-standard/', label: 'Itemize-or-standard calculator' },
    calendar: { url: 'https://debitisleft.github.io/tools/tax-deadline-calendar/', label: '2027 tax deadline calendar' },
    brackets: { url: 'https://debitisleft.github.io/tools/tax-bracket-explorer/', label: 'Tax bracket explorer' }
  };

  var STATUS_LABEL = {
    single: 'single',
    mfj: 'married filing jointly',
    mfs: 'married filing separately',
    hoh: 'head of household'
  };

  function money(n) {
    return '$' + Number(n).toLocaleString('en-US');
  }

  function deferralLimit(age) {
    var a = Number(age) || 0;
    if (a >= 60 && a <= 63) return LIMITS.deferral + LIMITS.catchup6063;
    if (a >= 50) return LIMITS.deferral + LIMITS.catchup50;
    return LIMITS.deferral;
  }

  function deferralBreakdown(age) {
    var a = Number(age) || 0;
    if (a >= 60 && a <= 63) return LIMITS.deferral + ' plus the ' + money(LIMITS.catchup6063) + ' catch-up for ages 60-63';
    if (a >= 50) return LIMITS.deferral + ' plus the ' + money(LIMITS.catchup50) + ' catch-up at 50 and over';
    return money(LIMITS.deferral) + ' under 50';
  }

  function iraLimit(age) {
    var a = Number(age) || 0;
    return a >= 50 ? LIMITS.ira + LIMITS.iraCatchup : LIMITS.ira;
  }

  function hsaLimit(coverage, age) {
    var base = coverage === 'family' ? LIMITS.hsaFamily : LIMITS.hsaSelf;
    var a = Number(age) || 0;
    return a >= 55 ? base + LIMITS.hsaCatchup55 : base;
  }

  function daysUntil(dateStr, todayStr) {
    var a = Date.UTC.apply(null, dateStr.split('-').map(function (p, i) { return i === 1 ? Number(p) - 1 : Number(p); }));
    var b = Date.UTC.apply(null, todayStr.split('-').map(function (p, i) { return i === 1 ? Number(p) - 1 : Number(p); }));
    return Math.round((a - b) / 86400000);
  }

  function buildPlan(input, todayStr) {
    var i = input || {};
    var status = STATUS_LABEL[i.status] ? i.status : 'single';
    var age = Number(i.age);
    if (!isFinite(age) || age < 16 || age > 110) age = 40;
    var today = todayStr || new Date().toISOString().slice(0, 10);
    var items = [];

    function add(item) {
      item.days = daysUntil(item.deadline, today);
      items.push(item);
    }

    // ---- December 31, 2026 ----
    if (i.workplacePlan) {
      add({
        id: 'deferral',
        phase: 'Dec 31, 2026',
        deadline: DEADLINES.dec31,
        rank: 1,
        title: 'Top off your 2026 workplace deferrals',
        why: '401(k), 403(b), governmental 457 and TSP deferrals come out of payroll, so your last December paycheck is the last one that counts. Employer contributions do not use this limit.',
        amount: deferralBreakdown(age),
        action: 'Check year-to-date deferrals in the plan portal and raise your percentage for the remaining pay dates.',
        source: SOURCES.deferral,
        sourceLabel: 'IRS: 2026 retirement plan limits'
      });
    }

    if (age >= 73) {
      var firstYear = age === 73;
      add({
        id: 'rmd',
        phase: firstYear ? 'Dec 31, 2026 / Apr 1, 2027' : 'Dec 31, 2026',
        deadline: firstYear ? DEADLINES.apr01 : DEADLINES.dec31,
        rank: 2,
        title: 'Take your 2026 required minimum distribution',
        why: firstYear
          ? '2026 is your first RMD year (age 73), so the law lets you take it as late as April 1, 2027. Waiting means two distributions land in 2027, which can push you into a higher bracket and raise next year\u2019s IRMAA. Taking it now avoids the stack.'
          : 'RMDs are required each year once you reach 73 (75 if you were born in 1960 or later). A missed RMD is taxed at 25% on the shortfall, reduced to 10% if corrected within the correction window.',
        amount: null,
        action: 'Ask each plan and IRA custodian for the 2026 required amount, or calculate it from the prior December 31 balance and the Uniform Lifetime Table.',
        source: SOURCES.rmd,
        sourceLabel: 'IRS: RMD FAQs'
      });
    }

    add({
      id: 'charity',
      phase: 'Dec 31, 2026',
      deadline: DEADLINES.dec31,
      rank: 3,
      title: 'Finish charitable gifts \u2014 and check whether they beat the standard deduction',
      why: 'A gift counts in 2026 if the card is charged by December 31 or a check is mailed and postmarked by that date. If your itemized total is close to the standard deduction, bunching two years of giving into one \u2014 or routing it through a donor-advised fund \u2014 can clear the bar in the year it matters.',
      amount: null,
      action: 'Run your numbers through the itemize-or-standard calculator before you make the last gift of the year.',
      link: OUR.itemize,
      source: SOURCES.charity,
      sourceLabel: 'IRS: charitable contribution deductions'
    });

    if (i.fsa) {
      add({
        id: 'fsa',
        phase: 'Dec 31, 2026',
        deadline: DEADLINES.dec31,
        rank: 4,
        title: 'Spend or roll over your FSA balance',
        why: 'Most health and dependent-care FSAs are use-it-or-lose-it on December 31. Many plans offer a grace period or a small carryover instead \u2014 the plan document says which, and unused money is forfeited, not refunded.',
        amount: null,
        action: 'Check the plan summary for a grace period or carryover, then book eligible appointments, glasses or dependent-care costs before the deadline.',
        source: SOURCES.fsa,
        sourceLabel: 'IRS Publication 969'
      });
    }

    if (i.investments) {
      add({
        id: 'gains',
        phase: 'Dec 31, 2026',
        deadline: DEADLINES.dec31,
        rank: 5,
        title: 'Check your 0% capital-gains room before year-end',
        why: 'Long-term gains are taxed at 0% up to ' + money(LIMITS.ltcgZero[status]) + ' of taxable income for ' + STATUS_LABEL[status] + ', then 15% up to ' + money(LIMITS.ltcg15[status]) + '. Losses can offset gains, but a loss is disallowed when you buy the same or a substantially identical security within 30 days before or after the sale.',
        amount: '0% up to ' + money(LIMITS.ltcgZero[status]) + ' of taxable income',
        action: 'Estimate taxable income for the year, then decide whether to realize gains at 0% or harvest losses \u2014 trades must execute by December 31.',
        source: SOURCES.gains,
        sourceLabel: 'IRS Topic 409: capital gains and losses'
      });
    }

    if (i.selfEmployed) {
      add({
        id: 'solo401k',
        phase: 'Dec 31, 2026',
        deadline: DEADLINES.dec31,
        rank: 6,
        title: 'Set up 2026 solo 401(k) deferrals before year-end',
        why: 'Employee deferrals into a one-participant 401(k) need the plan and your deferral election in place before December 31. Employer contributions have until your return due date, and a SEP-IRA can be opened that late too \u2014 so a SEP is not a December decision.',
        amount: 'Deferral limit ' + money(LIMITS.deferral) + ' + catch-up, shared with any W-2 plan',
        action: 'If you want 2026 deferrals, confirm the plan is adopted and the election is signed this month.',
        source: SOURCES.solo401k,
        sourceLabel: 'IRS: one-participant 401(k) plans'
      });
    }

    // ---- January 15, 2027 ----
    if (i.selfEmployed || i.investments) {
      add({
        id: 'estimates',
        phase: 'Jan 15, 2027',
        deadline: DEADLINES.jan15,
        rank: 1,
        title: 'Pay the fourth-quarter estimated tax',
        why: 'Calendar-year filers owe the Q4 estimate on January 15, 2027, covering income from September 1 through December 31. Missing it triggers an underpayment penalty computed on Form 2210, and the penalty applies even when you are owed a refund.',
        amount: null,
        action: 'Compare 2026 payments with the safe harbor (100% of 2025 tax, or 110% if 2025 AGI was over $150,000) and pay the shortfall.',
        source: SOURCES.estimates,
        sourceLabel: 'IRS: Form 1040-ES'
      });
    }

    // ---- April 15, 2027 ----
    add({
      id: 'ira',
      phase: 'Apr 15, 2027',
      deadline: DEADLINES.apr15,
      rank: 1,
      title: 'Fund a 2026 IRA',
      why: 'IRA contributions for 2026 can be made until April 15, 2027, even if you file earlier. Deductibility phases out when you or your spouse is covered by a workplace plan; Roth contributions have their own income limits.',
      amount: money(iraLimit(age)) + (age >= 50 ? ' including the ' + money(LIMITS.iraCatchup) + ' catch-up' : ''),
      action: 'Decide traditional versus Roth before contributing \u2014 the choice is about this year\u2019s rate versus the rate you expect in retirement.',
      source: SOURCES.ira,
      sourceLabel: 'IRS: IRA contribution limits'
    });

    if (i.hsa && i.hsa !== 'none') {
      add({
        id: 'hsa',
        phase: 'Apr 15, 2027',
        deadline: DEADLINES.apr15,
        rank: 2,
        title: 'Top up your health savings account',
        why: 'HSA contributions for 2026 can be made until the filing deadline, and the account must be paired with an HSA-eligible high-deductible plan for the months you contribute. Money goes in tax-free, grows tax-free and comes out tax-free for qualified medical costs.',
        amount: money(hsaLimit(i.hsa, age)) + (age >= 55 ? ' including the ' + money(LIMITS.hsaCatchup55) + ' age-55 catch-up' : '') + (i.hsa === 'family' ? ' (family coverage)' : ' (self-only coverage)'),
        action: 'Check the months of eligibility \u2014 a mid-year switch to a non-HDHP plan prorates the limit.',
        source: SOURCES.hsa,
        sourceLabel: 'IRS Publication 969'
      });
    }

    if (i.selfEmployed) {
      add({
        id: 'sep',
        phase: 'Apr 15, 2027',
        deadline: DEADLINES.apr15,
        rank: 3,
        title: 'Make the employer retirement contribution',
        why: 'A SEP-IRA can be opened and funded up to the 2026 return due date, including extensions. Employer contributions are deductible to the business but do not reduce self-employment tax, so they do not replace the Q4 estimate.',
        amount: null,
        action: 'Set the contribution from net self-employment income; the SEP worksheet caps it near 20% of net earnings after the self-employment tax deduction.',
        source: SOURCES.sep,
        sourceLabel: 'IRS: SEP plans'
      });
    }

    add({
      id: 'records',
      phase: 'Apr 15, 2027',
      deadline: DEADLINES.apr15,
      rank: 9,
      title: 'Assemble the year\u2019s records',
      why: 'A written receipt is required for any single gift of $250 or more, and noncash gifts over $500 need Form 8283. Keep HSA statements, 1099s and estimated-payment confirmations with the return.',
      amount: null,
      action: 'Start a folder now, while the statements are still easy to find.',
      source: SOURCES.records,
      sourceLabel: 'IRS Publication 526'
    });

    items.sort(function (a, b) {
      if (a.deadline !== b.deadline) return a.deadline < b.deadline ? -1 : 1;
      return a.rank - b.rank;
    });

    return {
      today: today,
      daysToYearEnd: daysUntil(DEADLINES.dec31, today),
      items: items,
      groups: group(items)
    };
  }

  function group(items) {
    var order = [];
    var map = {};
    items.forEach(function (it) {
      if (!map[it.phase]) {
        map[it.phase] = { phase: it.phase, deadline: it.deadline, items: [] };
        order.push(it.phase);
      }
      map[it.phase].items.push(it);
    });
    return order.map(function (p) { return map[p]; });
  }

  return {
    YEAR: YEAR,
    LIMITS: LIMITS,
    DEADLINES: DEADLINES,
    deferralLimit: deferralLimit,
    deferralBreakdown: deferralBreakdown,
    iraLimit: iraLimit,
    hsaLimit: hsaLimit,
    daysUntil: daysUntil,
    buildPlan: buildPlan,
    money: money
  };
});
