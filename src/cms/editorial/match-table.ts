/**
 * "Tablica ligaškog meča" – fill in boards in a form, the CMS writes the HTML table in the exact format of
 * the existing first-team reports (rehype-match-tables.mjs styles it: titles and results in gold, Odra
 * highlighted). Editing an existing table opens the same form again (fromBlock parses it back).
 */
export interface Board {
  t1?: string; p1?: string; r1?: string; // home: title, player "Prezime, Ime", rating
  res?: string;
  t2?: string; p2?: string; r2?: string; // away
}
export interface Match {
  home?: string;
  away?: string;
  score?: string;
  boards?: Board[];
}

export const RESULTS = ['1-0', '½-½', '0-1', '+:-', '-:+', '0-0'];
const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').trim();
const unesc = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

/** points for the home side from one board result */
function homePoints(res = ''): [number, number] | null {
  const r = res.replace(/\s/g, '').replace(/[–:]/g, '-');
  if (r === '1-0' || r === '+--' || r === '+-') return [1, 0];
  if (r === '0-1' || r === '--+' || r === '-+') return [0, 1];
  if (r === '½-½' || r === '1/2-1/2') return [0.5, 0.5];
  if (r === '0-0' || r === '---' || r === '--') return [0, 0];
  return null;
}
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : `${Math.floor(n) || ''}½`.replace(/^½$/, '½'));

/** final score from the boards, e.g. "3½-2½"; empty if any board has no result yet */
export function computeScore(boards: Board[] = []): string {
  if (!boards.length) return '';
  let h = 0;
  let a = 0;
  for (const b of boards) {
    const p = homePoints(b.res);
    if (!p) return '';
    h += p[0];
    a += p[1];
  }
  return `${fmt(h)}-${fmt(a)}`;
}

const player = (p?: string, r?: string) => [esc(p), esc(r)].filter(Boolean).join(' ');

export function matchToHtml(m: Match): string {
  const boards = (m.boards ?? []).filter((b) => b && (b.p1 || b.p2 || b.res));
  const score = esc(m.score) || computeScore(boards);
  const head = `<tr><td>Pl.</td><td></td><td><strong>${esc(m.home) || 'ŠK Odra'}</strong></td><td>–</td><td></td><td><strong>${esc(m.away) || 'Protivnik'}</strong></td><td><b>${score}</b></td></tr>`;
  const rows = boards
    .map((b, i) => `<tr><td>${i + 1}.</td><td>${esc(b.t1)}</td><td>${player(b.p1, b.r1)}</td><td>–</td><td>${esc(b.t2)}</td><td>${player(b.p2, b.r2)}</td><td>${esc(b.res)}</td></tr>`)
    .join('');
  return `<table><tbody>${head}${rows}</tbody></table>`;
}

export const MATCH_PATTERN = /^<table><tbody><tr><td>Pl\.<\/td><td><\/td><td><strong>([^<]*)<\/strong><\/td><td>–<\/td><td><\/td><td><strong>([^<]*)<\/strong><\/td><td><b>([^<]*)<\/b><\/td><\/tr>((?:<tr>(?:<td>[^<]*<\/td>){7}<\/tr>)*)<\/tbody><\/table>/m;

const splitPlayer = (s: string): [string, string] => {
  const m = unesc(s).trim().match(/^(.*?)\s+(\d{3,4})$/);
  return m ? [m[1], m[2]] : [unesc(s).trim(), ''];
};

export function htmlToMatch(m: RegExpMatchArray): Match {
  const boards: Board[] = [...(m[4] || '').matchAll(/<tr>((?:<td>[^<]*<\/td>){7})<\/tr>/g)].map((r) => {
    const c = [...r[1].matchAll(/<td>([^<]*)<\/td>/g)].map((x) => unesc(x[1]).trim());
    const [p1, r1] = splitPlayer(c[2]);
    const [p2, r2] = splitPlayer(c[5]);
    return { t1: c[1], p1, r1, res: c[6], t2: c[4], p2, r2 };
  });
  return { home: unesc(m[1]), away: unesc(m[2]), score: unesc(m[3]), boards };
}

/** empty boards for a new table (6 boards = 3. liga) */
export const emptyBoards = (n = 6): Board[] => Array.from({ length: n }, () => ({ t1: '', p1: '', r1: '', res: '', t2: '', p2: '', r2: '' }));
