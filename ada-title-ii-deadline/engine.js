// ADA Title II web/mobile accessibility rule compliance-deadline finder.
// Dates: DOJ Interim Final Rule published April 20, 2026 (effective April 20,
// 2026), extending the April 24, 2024 final rule (28 CFR Part 35, Subpart H).
//   - Public entities with a total population of 50,000 or more:
//     compliance date April 26, 2027 (extended from April 24, 2026).
//   - Public entities with a total population of less than 50,000, and all
//     special district governments: April 26, 2028 (extended from April 26, 2027).
// Population is the entity's 2020 decennial Census population; an entity that
// is part of a larger entity uses the larger entity's population (ADA.gov,
// "First Steps Toward Complying..."). Technical standard: WCAG 2.1 Level AA.
// Sources read 2026-12-16: ada.gov/resources/web-rule-first-steps,
// ada.gov fact sheet 2024-03-08 (updated with the IFR), ada.gov/assets/pdfs/2026-ifr.pdf.
(function (root) {
  'use strict';

  var LARGE_DATE = '2027-04-26';
  var SMALL_DATE = '2028-04-26';
  var POP_THRESHOLD = 50000;
  var STANDARD = 'WCAG 2.1 Level AA';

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

  // kind: 'general' (state, city, county, school district, public university or
  // other general public entity) or 'special-district'.
  // population: the population for the rule (2020 decennial Census). Required
  // for 'general'; ignored for 'special-district' (always 2028).
  // fromISO: date to count remaining days from (defaults handled by caller).
  function deadlineFor(kind, population, fromISO) {
    if (kind !== 'general' && kind !== 'special-district') return { error: 'unknown-kind' };
    var pop = null;
    if (kind === 'general') {
      pop = Number(population);
      if (!isFinite(pop) || pop < 0 || Math.floor(pop) !== pop) return { error: 'population' };
    }
    var large = kind === 'general' && pop >= POP_THRESHOLD;
    var dateISO = large ? LARGE_DATE : SMALL_DATE;
    var days = fromISO ? daysBetween(fromISO, dateISO) : null;
    if (fromISO && days === null) return { error: 'from-date' };
    return {
      kind: kind,
      population: pop,
      tier: large ? 'large' : 'small',
      dateISO: dateISO,
      daysRemaining: days,
      standard: STANDARD
    };
  }

  var api = {
    LARGE_DATE: LARGE_DATE,
    SMALL_DATE: SMALL_DATE,
    POP_THRESHOLD: POP_THRESHOLD,
    STANDARD: STANDARD,
    daysBetween: daysBetween,
    deadlineFor: deadlineFor
  };
  root.TitleII = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
