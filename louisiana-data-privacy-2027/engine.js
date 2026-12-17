// Louisiana Data Privacy Act (LDPA) applicability screen.
// La. R.S. 51:1780.1-1780.5, Act No. 502 of the 2026 Regular Session
// (Senate Bill No. 386), effective January 1, 2027 (Act 502, Section 2).
// Thresholds: R.S. 51:1780.2(A) -- one or more of:
//   (1) annual gross revenues in excess of $25 million;
//   (2) annually buys, receives for commercial purposes, sells, or shares
//       for commercial purposes the personal information of 75,000 or
//       more consumers, households, or devices; or
//   (3) derives 50% or more of annual revenues from selling consumers'
//       personal information.
// Entity-level exemptions in R.S. 51:1780.2(B): state agencies and
// political subdivisions; GLBA financial institutions and affiliates;
// HIPAA covered entities and business associates; nonprofit
// organizations; public and private institutions of higher education;
// electric public utilities; registered public opinion pollsters.
// Data-level exemptions also exist in R.S. 51:1780.2(C) and are not
// decided by this screen.
// This engine applies the thresholds as entered. It does not decide
// whether an organization "does business in Louisiana", whether a
// particular exemption applies in full, or whether any specific data
// is exempt. Read 2026-12-17 against the enrolled Act 502 text and
// multiple firm/vendor summaries of R.S. 51:1780.2(A)-(B).
(function (root) {
  'use strict';

  var EFFECTIVE_DATE = '2027-01-01';
  var REVENUE_LIMIT = 25000000;     // more than $25 million
  var VOLUME_LIMIT = 75000;         // 75,000 or more
  var SALES_SHARE_LIMIT = 50;       // 50% or more

  var EXEMPT_ENTITIES = [
    'nonprofit',
    'government',
    'glba',
    'hipaa',
    'education',
    'utility',
    'pollster'
  ];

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

  function isAmount(n) {
    return typeof n === 'number' && isFinite(n) && n >= 0;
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

  function asEntity(v) {
    if (v === null || v === undefined || v === '') return 'unknown';
    if (v === 'for-profit' || v === 'unknown') return v;
    if (EXEMPT_ENTITIES.indexOf(v) >= 0) return v;
    return null;
  }

  function threshold(value, limit, kind, label) {
    // kind: 'gt' for "in excess of"; 'gte' for "at or above"
    if (value === null) return { known: false, met: null, value: null, limit: limit, kind: kind, label: label };
    return { known: true, met: kind === 'gt' ? value > limit : value >= limit, value: value, limit: limit, kind: kind, label: label };
  }

  // doesBusiness: true | false | null (not sure)
  // entityType: 'for-profit' | 'unknown' | one of EXEMPT_ENTITIES
  // revenue: annual gross revenues in USD (all geographies), or null
  // volume: annual consumers/households/devices count, or null
  // salesShare: percent (0-100) of annual revenues from selling personal
  //             information, or null
  // fromISO: date used for the days-to-effective-date count.
  function assessmentFor(doesBusiness, entityType, revenue, volume, salesShare, fromISO) {
    if (fromISO !== null && fromISO !== undefined && fromISO !== '' && daysBetween(fromISO, EFFECTIVE_DATE) === null) {
      return { error: 'from-date' };
    }
    if (!isYesNo(doesBusiness)) return { error: 'doesBusiness' };
    var business = asBool(doesBusiness);
    var entity = asEntity(entityType);
    if (entity === null) return { error: 'entityType' };
    if (revenue !== null && revenue !== undefined && revenue !== '' && !isAmount(revenue)) {
      return { error: 'revenue' };
    }
    if (volume !== null && volume !== undefined && volume !== '' && !isCount(volume)) {
      return { error: 'volume' };
    }
    if (salesShare !== null && salesShare !== undefined && salesShare !== '' &&
        (!isAmount(salesShare) || salesShare > 100)) {
      return { error: 'salesShare' };
    }

    var rev = isAmount(revenue) ? revenue : null;
    var vol = isCount(volume) ? volume : null;
    var share = isAmount(salesShare) ? salesShare : null;
    var exemptEntity = EXEMPT_ENTITIES.indexOf(entity) >= 0;
    var entityUnknown = entity === 'unknown';

    var thresholds = {
      revenue: threshold(rev, REVENUE_LIMIT, 'gt', 'Annual gross revenues over $25 million'),
      volume: threshold(vol, VOLUME_LIMIT, 'gte', '75,000+ consumers, households, or devices'),
      sales: threshold(share, SALES_SHARE_LIMIT, 'gte', '50%+ of annual revenues from selling personal information')
    };
    var triggers = [];
    if (thresholds.revenue.met === true) triggers.push('revenue');
    if (thresholds.volume.met === true) triggers.push('volume');
    if (thresholds.sales.met === true) triggers.push('sales');

    var unknownThresholds = [];
    if (thresholds.revenue.known === false) unknownThresholds.push('revenue');
    if (thresholds.volume.known === false) unknownThresholds.push('volume');
    if (thresholds.sales.known === false) unknownThresholds.push('sales');

    var r = {
      doesBusiness: business,
      entityType: entity,
      exemptEntity: exemptEntity,
      entityUnknown: entityUnknown,
      revenue: rev,
      volume: vol,
      salesShare: share,
      effectiveDate: EFFECTIVE_DATE,
      daysRemaining: fromISO ? daysBetween(fromISO, EFFECTIVE_DATE) : null,
      thresholds: thresholds,
      triggers: triggers,
      unknownThresholds: unknownThresholds,
      missing: [],
      outcome: null,
      reason: null
    };

    // Exempt entity categories in R.S. 51:1780.2(B).
    if (exemptEntity) {
      r.outcome = 'exempt-entity';
      r.reason = 'exempt-entity';
      return r;
    }

    // Not doing business in Louisiana cannot meet the coverage gate.
    if (business === false) {
      r.outcome = 'not-covered';
      r.reason = 'no-business';
      return r;
    }

    // Any one threshold is enough. It is not limited to Louisiana revenue.
    if (triggers.length > 0) {
      if (business === null) r.missing.push('doesBusiness');
      if (entityUnknown) r.missing.push('entityType');
      if (r.missing.length) {
        r.outcome = 'undecided';
        r.reason = 'threshold-met-context-missing';
      } else {
        r.outcome = 'covered';
        r.reason = 'threshold-met';
      }
      return r;
    }

    // No known threshold is met. Unknown thresholds keep the answer open.
    if (unknownThresholds.length > 0) {
      r.outcome = 'undecided';
      r.reason = 'thresholds-missing';
      r.missing = unknownThresholds.slice();
      return r;
    }

    // All three known and below their lines: below the coverage gate
    // regardless of entity type or whether the business touches Louisiana.
    r.outcome = 'not-covered';
    r.reason = 'below-thresholds';
    return r;
  }

  var api = {
    EFFECTIVE_DATE: EFFECTIVE_DATE,
    REVENUE_LIMIT: REVENUE_LIMIT,
    VOLUME_LIMIT: VOLUME_LIMIT,
    SALES_SHARE_LIMIT: SALES_SHARE_LIMIT,
    EXEMPT_ENTITIES: EXEMPT_ENTITIES,
    daysBetween: daysBetween,
    assessmentFor: assessmentFor
  };
  root.LouisianaDataPrivacyAct = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
