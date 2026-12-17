// Sanity check on the built page: no dead variable, versioned script, expected markup.
import { readFileSync } from 'node:fs';

const s = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const checks = {
  'dead base var removed': !s.includes("var base = 'ics/'"),
  'script version bumped': s.includes('calendar.js?v=20261217a'),
  'compact embed styles': s.includes('html.embed .detail { display:none; }') && s.includes('html.embed .embed-more { display:block; }'),
  'embed shows next six': s.includes('slice(0, 6)') && s.includes('embed-more-link'),
  'embed default height 1060': s.includes('value="1060" selected'),
  'subscribe helper wired': s.includes('C.subscribeUrls(baseUrl'),
  'intro copy present': s.includes('live subscription, not a download'),
  'four link types': ['Google Calendar', 'Outlook', 'Apple / other', 'Download'].every((t) => s.includes(t)),
  'embed panel present': s.includes('id="embed-panel"') && s.includes('id="embed-code"'),
  'embed scope selector': s.includes('id="embed-scope"') && s.includes('value="employer"'),
  'embed uses engine': s.includes('C.embedSnippet(') && s.includes('C.embedUrl('),
  'embed mode styles': s.includes('html.embed #embed-panel'),
  'attribution line': s.includes('free to embed'),
  'miss line rendered': s.includes("miss.className = 'miss'") && s.includes("e.miss"),
  'no stray CRLF': !s.includes('\r\n'),
};
let bad = 0;
for (const [name, ok] of Object.entries(checks)) {
  if (!ok) bad += 1;
  console.log((ok ? 'ok   ' : 'FAIL ') + name);
}
process.exit(bad ? 1 : 0);
