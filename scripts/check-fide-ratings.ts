/**
 * Monthly FIDE rating check for src/data/members.json (run by .github/workflows/fide-ratings.yml).
 *   tsx scripts/check-fide-ratings.ts [--dry-run] [--label "2. u mjesecu"]
 * For every member with a FIDE ID the profile https://ratings.fide.com/profile/<ID> is read (Lichess's copy of the
 * FIDE list if FIDE does not answer) and standard / rapid / blitz ratings that differ are updated.
 * A rating is never removed automatically: if FIDE shows "Not rated" where we have a rating, it is only reported.
 * When every player could be checked, the "Popis ažuriran" date (members.json "updated") is set to today.
 */
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { fetchRatings, lastError, type Source } from './lib/fide-profile';
import { sanityCheck, type Change, type FideRatings, type Member } from './lib/fide-ratings';

const dry = process.argv.includes('--dry-run');
const labelArg = process.argv.indexOf('--label');
const label = labelArg > 0 ? process.argv[labelArg + 1] : 'provjera';

const path = new URL('../src/data/members.json', import.meta.url);
const raw = readFileSync(path, 'utf8');
const data = JSON.parse(raw) as { updated?: string; members: Member[] };
const withId = data.members.filter((m) => String(m.fideId ?? '').trim());

const fields = { rating: 'standard', ratingRapid: 'rapid', ratingBlitz: 'blitz' } as const;
const names = { rating: 'standard', ratingRapid: 'rapid', ratingBlitz: 'blitz' };
const changes: Change[] = [];
const notes: string[] = [];
const failed: string[] = [];
const sources: Record<Source, number> = { FIDE: 0, Lichess: 0 };
let fideDown = 0;

const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));
let todo = withId;
// up to three passes: players that could not be read (e.g. Lichess "too many requests") are tried again after a pause
for (let pass = 0; pass < 3 && todo.length; pass++) {
  if (pass) { console.log(`Ponovni pokušaj za ${todo.length} igrača nakon pauze…`); await sleep(120000); }
  const again: Member[] = [];
  for (const m of todo) {
    const id = String(m.fideId).trim();
    // once FIDE has failed for several players in a row it is down: go straight to Lichess for the rest
    const got = await fetchRatings(id, { skipFide: fideDown >= 3 });
    await sleep(3000); // be gentle with the servers (Lichess: one request at a time)
    if (!got) { again.push(m); continue; }
    if (got.source === 'FIDE') fideDown = 0; else fideDown++;
    sources[got.source]++;
    const r: FideRatings = got.r;
    for (const f of Object.keys(fields) as (keyof typeof fields)[]) {
      const from = (m[f] as number | null | undefined) ?? null;
      const to = r[fields[f]];
      if (from === to) continue;
      if (to === null) { notes.push(`${m.name}: ${names[f]} ${from} na našoj stranici, na FIDE-u „Not rated” – nije mijenjano`); continue; }
      changes.push({ name: m.name, field: f, from, to });
      m[f] = to;
    }
  }
  todo = again;
}
failed.push(...todo.map((m) => `${m.name} (${m.fideId})`));

const checked = withId.length - failed.length;
const problem = sanityCheck(withId.length, checked, changes);
const today = new Date().toISOString().slice(0, 10);
const complete = failed.length === 0 && !problem;

const summary = [
  `**FIDE rejtinzi – ${label} (${today})**`,
  '',
  `Igrača s FIDE ID-jem: ${withId.length}, provjereno: ${checked} (FIDE profil: ${sources.FIDE}, Lichess kopija FIDE liste: ${sources.Lichess})`,
  `Promijenjenih rejtinga: ${changes.length}`,
  ...changes.map((c) => `- ${c.name} (${names[c.field]}): ${c.from ?? '–'} → ${c.to}`),
  ...(notes.length ? ['', 'Napomene:', ...notes.map((n) => `- ${n}`)] : []),
  ...(failed.length ? ['', `Nije uspjelo provjeriti: ${failed.join(', ')}`, `Zadnje greške: ${JSON.stringify(lastError)}`] : []),
  ...(problem ? ['', `NIJE SPREMLJENO: ${problem}`] : []),
  '',
  complete ? `Datum „Popis ažuriran” postavljen na ${today}.` : 'Datum „Popis ažuriran” nije promijenjen jer provjera nije potpuna.',
].join('\n');
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
// one-line result as an annotation, visible on the run page
console.log(`::notice title=FIDE rejtinzi (${label})::provjereno ${checked}/${withId.length} (FIDE ${sources.FIDE}, Lichess ${sources.Lichess}), promjena ${changes.length}${failed.length ? `, neuspjelo ${failed.length} ${JSON.stringify(lastError)}` : ''}${changes.length ? ': ' + changes.map((c) => `${c.name} ${names[c.field]} ${c.from ?? '–'}→${c.to}`).join('; ') : ''}`);

if (problem) process.exit(1);
if (!dry) {
  if (complete) data.updated = today;
  if (changes.length || complete) writeFileSync(path, JSON.stringify(data, null, 2) + (raw.endsWith('\n') ? '\n' : ''));
}
// a check that could not reach any player at all is a failure (GitHub sends an e-mail)
if (checked === 0) process.exit(1);
