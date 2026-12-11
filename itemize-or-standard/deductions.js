/*
 * 2026 federal standard-vs-itemized deduction engine.
 *
 * Every number in DATA comes from a published source, not a projection:
 *  - Standard deduction and additional amounts for age 65+/blind:
 *    Revenue Procedure 2025-32, sections 4.14(1) and 4.14(3).
 *  - 2026 rate schedules: Revenue Procedure 2025-32, section 4.01.
 *  - State and local tax (SALT) cap, phase-down and floor:
 *    26 U.S.C. 164(b)(6) and (b)(7), as amended by Public Law 119-21
 *    (July 4, 2025). The 2026 amount is $40,400; the phase-down reduces it by
 *    30% of modified AGI above $505,000, never below $10,000.
 *  - Medical expense floor: 26 U.S.C. 213(a), 7.5% of AGI.
 *  - Charitable cash limit: 26 U.S.C. 170(b)(1)(G), 60% of AGI.
 *  - Home mortgage interest debt limit: 26 U.S.C. 163(h)(3)(F), $750,000.
 *
 * Out of scope and disclosed on the page: credits, above-the-line adjustments,
 * the qualified business income deduction, the alternative minimum tax, state
 * conformity, non-cash charitable limits, and the allocation rules for a shared
 * mortgage between two filers.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Deductions = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var YEAR = 2026;

  var STATUSES = {
    single: {
      label: 'Single',
      standard: 16100,
      additional: 2050,
      saltCap: 40400,
      saltThreshold: 505000,
      saltFloor: 10000,
      mortgageLimit: 750000,
      maxAdditionalUnits: 1
    },
    mfj: {
      label: 'Married filing jointly',
      standard: 32200,
      additional: 1650,
      saltCap: 40400,
      saltThreshold: 505000,
      saltFloor: 10000,
      mortgageLimit: 750000,
      maxAdditionalUnits: 2
    },
    mfs: {
      label: 'Married filing separately',
      standard: 16100,
      additional: 1650,
      saltCap: 20200,
      saltThreshold: 252500,
      saltFloor: 5000,
      mortgageLimit: 375000,
      maxAdditionalUnits: 1
    },
    hoh: {
      label: 'Head of household',
      standard: 24150,
      additional: 2050,
      saltCap: 40400,
      saltThreshold: 505000,
      saltFloor: 10000,
      mortgageLimit: 750000,
      maxAdditionalUnits: 1
    }
  };

  // 2026 ordinary-income rate schedules: [rate, upper bound of the bracket].
  // The last bound is null for "no upper limit". Rev. Proc. 2025-32, 4.01.
  var SCHEDULES = {
    single: [[10, 12400], [12, 50400], [22, 105700], [24, 201775], [32, 256225], [35, 640600], [37, null]],
    mfj:    [[10, 24800], [12, 100800], [22, 211400], [24, 403550], [32, 512450], [35, 768700], [37, null]],
    mfs:    [[10, 12400], [12, 50400], [22, 105700], [24, 201775], [32, 256225], [35, 384350], [37, null]],
    hoh:    [[10, 17700], [12, 67450], [22, 105700], [24, 201750], [32, 256200], [35, 640600], [37, null]]
  };

  // SALT caps written into the statute, for the comparison table on the page.
  var SALT_HISTORY = [
    { year: 2025, cap: 40000, threshold: 500000, floor: 10000 },
    { year: 2026, cap: 40400, threshold: 505000, floor: 10000 },
    { year: 2027, cap: 40804, threshold: 510050, floor: 10000, note: '101% of the 2026 amount by statute' }
  ];

  var LIMITS = {
    medicalFloorPct: 7.5,
    charitableAgiPct: 60
  };

  function normalizeStatus(status) {
    var key = String(status == null ? '' : status).trim().toLowerCase();
    var aliases = {
      single: 'single', unmarried: 'single', s: 'single',
      mfj: 'mfj', married: 'mfj', joint: 'mfj', 'married-joint': 'mfj', 'married filing jointly': 'mfj',
      mfs: 'mfs', separate: 'mfs', 'married-separate': 'mfs', 'married filing separately': 'mfs',
      hoh: 'hoh', head: 'hoh', 'head of household': 'hoh'
    };
    return aliases[key] || 'single';
  }

  function statusLabel(status) {
    return STATUSES[normalizeStatus(status)].label;
  }

  function cleanAmount(value) {
    var n = typeof value === 'number' ? value : parseFloat(String(value == null ? '' : value).replace(/[^0-9.\-]/g, ''));
    if (!isFinite(n) || n < 0) return 0;
    return Math.round(n * 100) / 100;
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  // Standard deduction including the per-person additions for age 65+ and
  // blindness. Units are counted per qualifying person, capped at the number of
  // return-relevant people (2 for a joint return, 1 otherwise).
  function standardDeduction(status, opts) {
    var cfg = STATUSES[normalizeStatus(status)];
    var aged = opts && opts.aged65 ? parseInt(opts.aged65, 10) : 0;
    var blind = opts && opts.blind ? parseInt(opts.blind, 10) : 0;
    if (!isFinite(aged) || aged < 0) aged = 0;
    if (!isFinite(blind) || blind < 0) blind = 0;
    var units = Math.min(aged + blind, cfg.maxAdditionalUnits);
    return {
      base: cfg.standard,
      units: units,
      perUnit: cfg.additional,
      extra: round2(units * cfg.additional),
      total: round2(cfg.standard + units * cfg.additional)
    };
  }

  // The SALT cap after the phase-down. 30% of modified AGI above the threshold,
  // with an absolute floor. Modified AGI is approximated by AGI here.
  function saltLimit(status, agi) {
    var cfg = STATUSES[normalizeStatus(status)];
    var income = cleanAmount(agi);
    var excess = Math.max(0, income - cfg.saltThreshold);
    var reduction = round2(excess * 0.30);
    var cap = round2(Math.max(cfg.saltFloor, cfg.saltCap - reduction));
    return {
      cap: cfg.saltCap,
      threshold: cfg.saltThreshold,
      floor: cfg.saltFloor,
      excess: round2(excess),
      reduction: reduction,
      allowed: cap,
      phasedDown: reduction > 0,
      atFloor: cap === cfg.saltFloor
    };
  }

  // Mortgage interest is deductible only on acquisition debt up to the limit, so
  // interest on the part of the balance above it is disallowed proportionally.
  function mortgageAllowed(status, interestPaid, averageBalance) {
    var cfg = STATUSES[normalizeStatus(status)];
    var paid = cleanAmount(interestPaid);
    var balance = cleanAmount(averageBalance);
    if (paid === 0) return { paid: 0, allowed: 0, limit: cfg.mortgageLimit, disallowed: 0, limited: false };
    if (balance <= cfg.mortgageLimit) {
      return { paid: paid, allowed: paid, limit: cfg.mortgageLimit, disallowed: 0, limited: false };
    }
    var share = cfg.mortgageLimit / balance;
    var allowed = round2(paid * share);
    return {
      paid: paid,
      allowed: allowed,
      limit: cfg.mortgageLimit,
      disallowed: round2(paid - allowed),
      limited: true,
      sharePct: round2(share * 100)
    };
  }

  // Full Schedule A build for one filer.
  function itemized(status, input) {
    var cfg = STATUSES[normalizeStatus(status)];
    var src = input || {};
    var agi = cleanAmount(src.agi);

    var stateIncome = cleanAmount(src.stateIncome);
    var propertyTax = cleanAmount(src.propertyTax);
    var otherSalt = cleanAmount(src.otherSalt);
    var saltEntered = round2(stateIncome + propertyTax + otherSalt);
    var salt = saltLimit(status, agi);
    var saltAllowed = Math.min(saltEntered, salt.allowed);

    var mortgage = mortgageAllowed(status, src.mortgageInterest, src.mortgageBalance);

    var charitableEntered = cleanAmount(src.charitable);
    var charitableCeiling = round2(agi * (LIMITS.charitableAgiPct / 100));
    var charitableAllowed = Math.min(charitableEntered, charitableCeiling);

    var medicalEntered = cleanAmount(src.medical);
    var medicalFloor = round2(agi * (LIMITS.medicalFloorPct / 100));
    var medicalAllowed = Math.max(0, round2(medicalEntered - medicalFloor));

    var otherEntered = cleanAmount(src.other);
    var otherAllowed = otherEntered;

    var total = round2(saltAllowed + mortgage.allowed + charitableAllowed + medicalAllowed + otherAllowed);
    var enteredTotal = round2(saltEntered + mortgage.paid + charitableEntered + medicalEntered + otherEntered);

    return {
      agi: agi,
      salt: {
        stateIncome: stateIncome,
        propertyTax: propertyTax,
        otherSalt: otherSalt,
        entered: saltEntered,
        allowed: round2(saltAllowed),
        cappedBy: round2(Math.max(0, saltEntered - saltAllowed)),
        limit: salt
      },
      mortgage: mortgage,
      charitable: {
        entered: charitableEntered,
        allowed: charitableAllowed,
        ceiling: charitableCeiling,
        cappedBy: round2(charitableEntered - charitableAllowed)
      },
      medical: {
        entered: medicalEntered,
        floor: medicalFloor,
        allowed: medicalAllowed,
        absorbedByFloor: round2(Math.min(medicalEntered, medicalFloor))
      },
      other: { entered: otherEntered, allowed: otherAllowed },
      enteredTotal: enteredTotal,
      total: total,
      disallowed: round2(Math.max(0, enteredTotal - total))
    };
  }

  function ladder(status) {
    var rows = SCHEDULES[normalizeStatus(status)];
    var out = [];
    var floor = 0;
    for (var i = 0; i < rows.length; i++) {
      out.push({ rate: rows[i][0], floor: floor, ceiling: rows[i][1] });
      if (rows[i][1] != null) floor = rows[i][1];
    }
    return out;
  }

  function taxFromTaxable(taxable, status) {
    var amount = cleanAmount(taxable);
    var rows = ladder(status);
    var tax = 0;
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (amount <= row.floor) break;
      var top = row.ceiling == null ? amount : Math.min(amount, row.ceiling);
      tax += (top - row.floor) * (row.rate / 100);
    }
    return round2(tax);
  }

  function marginalRate(taxable, status) {
    var amount = cleanAmount(taxable);
    var rows = ladder(status);
    var rate = rows[0].rate;
    for (var i = 0; i < rows.length; i++) {
      if (amount > rows[i].floor) rate = rows[i].rate;
    }
    return rate;
  }

  // The whole comparison for one filer.
  function compare(input) {
    var src = input || {};
    var key = normalizeStatus(src.status);
    var agi = cleanAmount(src.agi);

    var std = standardDeduction(key, { aged65: src.aged65, blind: src.blind });
    var details = itemized(key, src);

    var useItemized = details.total > std.total;
    var best = useItemized ? details.total : std.total;
    var gap = round2(Math.abs(details.total - std.total));

    var taxableStd = Math.max(0, round2(agi - std.total));
    var taxableItem = Math.max(0, round2(agi - details.total));
    var taxStd = taxFromTaxable(taxableStd, key);
    var taxItem = taxFromTaxable(taxableItem, key);

    // Extra charity that would flip the answer, limited by the 60%-of-AGI ceiling.
    var charityRoom = round2(Math.max(0, details.charitable.ceiling - details.charitable.allowed));
    var canTieByCharity = !useItemized && gap <= charityRoom;

    return {
      year: YEAR,
      status: key,
      statusLabel: STATUSES[key].label,
      agi: agi,
      standard: std,
      itemized: details,
      useItemized: useItemized,
      winner: useItemized ? 'itemized' : 'standard',
      deduction: best,
      gap: gap,
      taxableStandard: taxableStd,
      taxableItemized: taxableItem,
      taxStandard: taxStd,
      taxItemized: taxItem,
      taxSaved: round2(taxStd - taxItem),
      marginalRate: marginalRate(taxableStd, key),
      // Deducting an extra dollar is worth the marginal rate, but only up to the
      // point where taxable income reaches zero.
      valueOfNextDollar: taxableStd > 0 ? marginalRate(taxableStd, key) : 0,
      // Extra charitable giving that would make itemizing exactly break even,
      // when the 60%-of-AGI ceiling leaves room for it.
      charityToTie: useItemized ? 0 : (canTieByCharity ? gap : null),
      charityRoom: charityRoom,
      saltHeadroom: round2(Math.max(0, details.salt.limit.allowed - details.salt.allowed)),
      statusLabelLong: STATUSES[key].label
    };
  }

  function money(value) {
    var n = cleanAmount(value);
    var sign = n < 0 ? '-' : '';
    var rounded = Math.round(Math.abs(n));
    return sign + '$' + rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function money2(value) {
    var n = cleanAmount(value);
    var sign = n < 0 ? '-' : '';
    var abs = Math.abs(n);
    var whole = Math.floor(abs);
    var cents = Math.round((abs - whole) * 100);
    if (cents === 100) { whole += 1; cents = 0; }
    var s = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return sign + '$' + s + (cents ? '.' + (cents < 10 ? '0' + cents : cents) : '');
  }

  function pct(value) {
    var n = typeof value === 'number' ? value : parseFloat(value);
    if (!isFinite(n)) n = 0;
    return (Math.round(n * 100) / 100).toString().replace(/\.0+$/, '') + '%';
  }

  return {
    YEAR: YEAR,
    STATUSES: STATUSES,
    SCHEDULES: SCHEDULES,
    SALT_HISTORY: SALT_HISTORY,
    LIMITS: LIMITS,
    normalizeStatus: normalizeStatus,
    statusLabel: statusLabel,
    standardDeduction: standardDeduction,
    saltLimit: saltLimit,
    mortgageAllowed: mortgageAllowed,
    itemized: itemized,
    ladder: ladder,
    taxFromTaxable: taxFromTaxable,
    marginalRate: marginalRate,
    compare: compare,
    money: money,
    money2: money2,
    pct: pct
  };
}));
