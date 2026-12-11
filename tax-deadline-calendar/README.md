# 2027 Tax Deadline Calendar

A free reference tool: every 2027 federal filing and payment date, filtered to the
person filing, with downloadable `.ics` feeds that carry a 7-day reminder.

- Live: https://debitisleft.github.io/tools/tax-deadline-calendar/
- Deployed under the tools hub repo (`debitisleft/tools`), directory `tax-deadline-calendar/`.

## Why it exists

The December content cluster (EA CE rules, PTIN renewal) answers "what do I owe the
regulator this month". It does not answer "when is this due, all year, for me". A
calendar subscription is the one free format that keeps working after the visit: the
event reappears four times a year with our link in the description.

## Structure

- `calendar.js` - engine. Event data, holiday table, business-day shifting (26 USC
  7503), profile filtering, and RFC 5545 generation. UMD: `window.TaxCalendar` in the
  browser, `module.exports` in Node.
- `index.html` - the page. Profile chips, next-deadline countdown, month-grouped list,
  per-profile feed links, and an embed generator for firms. No network calls, no
  accounts; the selection is stored in `localStorage` only.
- `scripts/build-ics.mjs` - writes the six static feeds in `ics/` from the engine, so
  the page, the feeds and the tests cannot drift.
- `tests/calendar.test.js` - 17 tests: shifting rules, data integrity, ICS structure,
  line folding, UID stability, next-deadline logic, profile normalization, embed URLs
  and snippet escaping.

## Embed mode

`?embed=1` renders the same page as a widget for another site: header, profile chips,
notes and the generator are hidden, the list keeps its month groups, and the feed row
is reduced to the one feed matching the scope. `?embed=1&p=employer` narrows it to a
single profile; no `p` means everything. An attribution line is the only requirement.

`Engine.embedSnippet(baseUrl, {profiles, height, title})` returns the copy-paste
iframe. It shares `basePath()` with `subscribeUrls()`, so a white-label or embedded
copy points at its own `ics/` directory, and a query string on the page URL cannot
break it. Height is clamped to 360-2200 px.

The page's "Put this calendar on your site" panel renders the live widget in an
iframe, so an editor sees exactly what their readers will see before pasting.

## Rules encoded

- A statutory date on a Saturday, Sunday or federal holiday moves to the next business
  day. The page shows the statutory date in parentheses when that happens.
- Holidays covered: the federal set plus Emancipation Day (the IRS closes for it, which
  is why April 15 moves in years where it collides).
- Deadlines: Q4 estimates, 1099-NEC/MISC and W-2 delivery, 941/940, entity returns,
  March 31 e-filing, 1040/1120/FBAR, quarterly estimates, extended returns, and the EA
  annual CE minimum (31 CFR 10.6(e)(2)).

## Build and verify

```powershell
node tests\calendar.test.js
node scripts\build-ics.mjs ics
```

`.ics` files are stored with CRLF line endings. The tools repo has
`.gitattributes` with `*.ics -text`; without it, `core.autocrlf` rewrites them to LF
on commit and the files stop being RFC 5545 compliant.

## Updating for a new year

1. Add the next year's events and holidays to `calendar.js`; keep prior events only if
   the page still needs them.
2. Bump `ICS_STAMP` when rebuilding feeds so clients refresh cached copies:
   `$env:ICS_STAMP="20270105T000000Z"; node scripts\build-ics.mjs ics`
3. Bump the `?v=` query on the page's `calendar.js` script tag.
4. Re-run the tests, redeploy, and resubmit the URL to IndexNow.

## Limits

Not tax advice. Federal only - state dates differ. The tool does not compute amounts,
and an extension to file is not an extension to pay.
