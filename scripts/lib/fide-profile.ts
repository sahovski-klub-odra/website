/**
 * FIDE ratings per player, read the way a person would: from the player's FIDE profile page
 *   https://ratings.fide.com/profile/<FIDE ID>
 * If the FIDE server does not answer (it often refuses GitHub's servers), the same monthly FIDE ratings are
 * read from Lichess, which mirrors the official FIDE list: https://lichess.org/api/fide/player/<FIDE ID>
 */
import type { FideRatings } from './fide-ratings';

const num = (s: unknown) => {
  const v = Number(String(s ?? '').trim());
  return Number.isInteger(v) && v > 0 ? v : null;
};

/** Ratings from the HTML of a FIDE profile page; null if the page is not the profile of `id`. */
export function parseFideProfile(html: string, id: string): FideRatings | null {
  const pid = html.match(/class="profile-info-id\s*"\s*>\s*(\d+)/)?.[1];
  if (pid !== id) return null;
  const block = (cls: string) => html.match(new RegExp(`profile-${cls} profile-game[^>]*>[\\s\\S]*?<p>([^<]*)</p>`))?.[1] ?? '';
  return { standard: num(block('standart')), rapid: num(block('rapid')), blitz: num(block('blitz')) };
}

/** Ratings from the Lichess FIDE mirror (JSON: { id, name, standard?, rapid?, blitz? }). */
export function parseLichessFide(json: unknown, id: string): FideRatings | null {
  const j = json as { id?: number | string; standard?: number; rapid?: number; blitz?: number } | null;
  if (!j || String(j.id) !== id) return null;
  return { standard: num(j.standard), rapid: num(j.rapid), blitz: num(j.blitz) };
}

/** Last failure per host, for the run report. */
export const lastError: Record<string, string> = {};

async function get(url: string, ms: number): Promise<Response | null> {
  const host = new URL(url).host;
  // a 429 is retried once after a minute; if Lichess still refuses, the player is tried again in the next pass
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, {
        signal: AbortSignal.timeout(ms),
        headers: { 'user-agent': 'SK-Odra-website/1.0 (+https://sahovski-klub.com; monthly club rating check)', accept: '*/*' },
      });
      if (r.ok) return r;
      lastError[host] = `HTTP ${r.status}`;
      // Lichess asks API users to wait a full minute after "429 Too Many Requests"
      if (r.status === 429) { await new Promise((res) => setTimeout(res, 61000)); continue; }
      return null;
    } catch (e) {
      lastError[host] = (e as Error).name === 'TimeoutError' ? 'timeout' : String((e as Error).message ?? e).slice(0, 80);
      return null;
    }
  }
  return null;
}

export type Source = 'FIDE' | 'Lichess';

/** Tries the FIDE profile (twice), then Lichess. */
export async function fetchRatings(id: string, opts: { fideTimeout?: number; skipFide?: boolean } = {}): Promise<{ r: FideRatings; source: Source } | null> {
  if (!opts.skipFide) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await get(`https://ratings.fide.com/profile/${id}`, opts.fideTimeout ?? 20000);
      const r = res && parseFideProfile(await res.text(), id);
      if (r) return { r, source: 'FIDE' };
    }
  }
  const res = await get(`https://lichess.org/api/fide/player/${id}`, 20000);
  // Lichess only lists players who have at least one FIDE rating: 404 = no standard, rapid or blitz rating
  if (!res && lastError['lichess.org'] === 'HTTP 404') {
    delete lastError['lichess.org'];
    return { r: { standard: null, rapid: null, blitz: null }, source: 'Lichess' };
  }
  if (res) {
    const r = parseLichessFide(await res.json().catch(() => null), id);
    if (r) return { r, source: 'Lichess' };
  }
  return null;
}
