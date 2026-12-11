/*
 * 2027 federal income tax bracket engine.
 *
 * Source of every number in DATA: IRS news release IR-2026-133 (Nov. 5, 2026) and
 * Revenue Procedure 2026-35, section 3.01 (tax rate schedules) and section 3.15
 * (standard deduction). https://www.irs.gov/pub/irs-drop/rp-26-35.pdf
 *
 * Nothing here is inferred or inflated forward: if the IRS has not published it,
 * it is not in this file. Taxable income is the only input; credits, itemized
 * deductions beyond an explicit override, self-employment tax and NIIT are out of
 * scope and are disclosed on the page.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TaxBrackets = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var YEAR = 2027;

  var STATUSES = {
    single: { label: 'Single', stdDeduction: 16600 },
    mfj: { label: 'Married filing jointly', stdDeduction: 33200 },
    mfs: { label: 'Married filing separately', stdDeduction: 16600 },
    hoh: { label: 'Head of household', stdDeduction: 24925 }
  };

  // [rate, upper bound of the bracket] in ascending order; the last bound is null
  // for "no upper limit".
  var SCHEDULES = {
    single: [[10, 12800], [12, 52025], [22, 109125], [24, 208325], [32, 264550], [35, 661375], [37, null]],
    mfj:    [[10, 25600], [12, 104050], [22, 218250], [24, 416650], [32, 529100], [35, 793650], [37, null]],
    mfs:    [[10, 12800], [12, 52025], [22, 109125], [24, 208325], [32, 264550], [35, 396825], [37, null]],
    hoh:    [[10, 18250], [12, 69650], [22, 109100], [24, 208300], [32, 264550], [35, 661350], [37, null]]
  };

  var OTHER_2027 = {
    childTaxCreditMax: 2300,
    childTaxCreditRefundable: 1800,
    standardDeduction2026: { single: 16100, mfj: 32200, mfs: 16100, hoh: 24150 }
  };

  function normalizeStatus(status) {
    var key = String(status == null ? '' : status).trim().toLowerCase();
    var aliases = {
      'single': 'single', 'unmarried': 'single', 's': 'single',
      'mfj': 'mfj', 'married': 'mfj', 'joint': 'mfj', 'married-joint': 'mfj', 'married filing jointly': 'mfj',
      'mfs': 'mfs', 'separate': 'mfs', 'married-separate': 'mfs', 'married filing separately': 'mfs',
      'hoh': 'hoh', 'head': 'hoh', 'head of household': 'hoh'
    };
    return aliases[key] || 'single';
  }

  function statusLabel(status) {
    return STATUSES[normalizeStatus(status)].label;
  }

  function standardDeduction(status) {
    return STATUSES[normalizeStatus(status)].stdDeduction;
  }

  // Normalized ladder: [{rate, floor, ceiling|null}] from 0 up.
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

  function cleanAmount(value) {
    var n = typeof value === 'number' ? value : parseFloat(String(value == null ? '' : value).replace(/[^0-9.\-]/g, ''));
    if (!isFinite(n) || n < 0) return 0;
    return Math.round(n * 100) / 100;
  }

  // Gross income -> taxable income. An explicit deduction overrides the standard
  // deduction (used by the "my number is already taxable" toggle and by itemizers).
  function taxableIncome(gross, status, opts) {
    var income = cleanAmount(gross);
    var deduction = opts && opts.alreadyTaxable ? 0 : standardDeduction(status);
    if (opts && typeof opts.deduction === 'number' && isFinite(opts.deduction) && opts.deduction >= 0) {
      deduction = cleanAmount(opts.deduction);
    }
    return Math.max(0, Math.round((income - deduction) * 100) / 100);
  }

  // Total tax on a taxable amount, computed bracket by bracket.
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
    return Math.round(tax * 100) / 100;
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

  // Per-bracket slice: how much of the taxable income sits in each rate, and the
  // tax that slice produces.
  function layers(taxable, status) {
    var amount = cleanAmount(taxable);
    var out = [];
    var rows = ladder(status);
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var top = row.ceiling == null ? amount : Math.min(amount, row.ceiling);
      var slice = Math.max(0, top - row.floor);
      out.push({
        rate: row.rate,
        floor: row.floor,
        ceiling: row.ceiling,
        amount: Math.round(slice * 100) / 100,
        tax: Math.round(slice * (row.rate / 100) * 100) / 100
      });
    }
    return out;
  }

  // How much more taxable income fits before the next rate starts.
  function roomToNext(taxable, status) {
    var amount = cleanAmount(taxable);
    var rows = ladder(status);
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (row.ceiling != null && amount < row.ceiling) {
        return {
          amount: Math.round((row.ceiling - amount) * 100) / 100,
          threshold: row.ceiling,
          nextRate: rows[i + 1] ? rows[i + 1].rate : null
        };
      }
    }
    return { amount: null, threshold: null, nextRate: null };
  }

  // Tax on the next slice of income, crossing bracket boundaries correctly.
  function costOfNext(taxable, status, slice) {
    var amount = cleanAmount(taxable);
    var extra = cleanAmount(slice == null ? 1000 : slice);
    if (extra === 0) return 0;
    return Math.round((taxFromTaxable(amount + extra, status) - taxFromTaxable(amount, status)) * 100) / 100;
  }

  function effectiveRate(tax, gross) {
    var income = cleanAmount(gross);
    if (!income) return 0;
    return Math.round((cleanAmount(tax) / income) * 10000) / 100; // percent, 2dp
  }

  // Everything the page needs for one person, in one object.
  function explain(gross, status, opts) {
    var key = normalizeStatus(status);
    var income = cleanAmount(gross);
    var taxable = taxableIncome(income, key, opts);
    var tax = taxFromTaxable(taxable, key);
    var band = marginalRate(taxable, key);
    var stack = layers(taxable, key);
    var room = roomToNext(taxable, key);
    return {
      year: YEAR,
      status: key,
      statusLabel: STATUSES[key].label,
      gross: income,
      deduction: opts && opts.alreadyTaxable ? 0 : (opts && typeof opts.deduction === 'number' ? cleanAmount(opts.deduction) : standardDeduction(key)),
      taxable: taxable,
      tax: tax,
      afterTax: Math.round((income - tax) * 100) / 100,
      effectiveRate: effectiveRate(tax, income),
      marginalRate: band,
      layers: stack,
      roomToNext: room,
      nextThousand: costOfNext(taxable, key, 1000),
      // The rate the last dollar is taxed at, when taxable income is above zero.
      topSlice: stack.filter(function (l) { return l.amount > 0; }).slice(-1)[0] || stack[0]
    };
  }

  function money(value) {
    var n = cleanAmount(value);
    var rounded = Math.round(n);
    return '$' + rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function pct(value) {
    var n = typeof value === 'number' ? value : parseFloat(value);
    if (!isFinite(n)) n = 0;
    return (Math.round(n * 100) / 100).toString().replace(/\.0+$/, '') + '%';
  }

  return {
    YEAR: YEAR,
    STATUSES: STATUSES,
    OTHER_2027: OTHER_2027,
    normalizeStatus: normalizeStatus,
    statusLabel: statusLabel,
    standardDeduction: standardDeduction,
    ladder: ladder,
    taxableIncome: taxableIncome,
    taxFromTaxable: taxFromTaxable,
    marginalRate: marginalRate,
    layers: layers,
    roomToNext: roomToNext,
    costOfNext: costOfNext,
    effectiveRate: effectiveRate,
    explain: explain,
    money: money,
    pct: pct
  };
}));
