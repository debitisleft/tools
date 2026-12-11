// Sanity check on the built page: no dead variable, versioned script, expected markup.
import { readFileSync } from 'node:fs';

const s = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const checks = {
  'dead base var removed': !s.includes("var base = 'ics/'"),
  'script version bumped': s.includes('calendar.js?v=20261211b'),
  'subscribe helper wired': s.includes('C.subscribeUrls(baseUrl'),
  'intro copy present': s.includes('live subscription, not a download'),
  'four link types': ['Google Calendar', 'Outlook', 'Apple / other', 'Download'].every((t) => s.includes(t)),
  'no stray CRLF': !s.includes('\r\n'),
};
let bad = 0;
for (const [name, ok] of Object.entries(checks)) {
  if (!ok) bad += 1;
  console.log((ok ? 'ok   ' : 'FAIL ') + name);
}
process.exit(bad ? 1 : 0);
