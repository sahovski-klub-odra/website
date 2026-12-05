/**
 * Automatic SEO helpers for the CMS (no AI service, no API key – everything runs in the editor's browser).
 * Pure functions, unit-tested in tests/cms-editorial.test.ts.
 */

export const SITE_SUFFIX = ' | ŠK Odra';
export const DESC_MAX = 158;
export const TITLE_MAX = 60; // what Google usually shows, including " | ŠK Odra"

const MAP: Record<string, string> = { đ: 'd', Đ: 'd', ß: 'ss', æ: 'ae', ø: 'o', œ: 'oe', ł: 'l' };

/** "Božićni turnir 2026." → "bozicni-turnir-2026" (same rules as the CMS slug settings) */
export function slugify(s: string): string {
  return String(s || '')
    .replace(/[đĐßæøœł]/g, (c) => MAP[c] ?? c)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/, '');
}

/** article Markdown → readable plain text (no chess games, tables, images, HTML or Markdown syntax) */
export function plainText(md: string): string {
  let s = String(md || '').replace(/\r\n?/g, '\n');
  s = s.replace(/```[\s\S]*?(```|$)/g, '\n'); // pgn / fen / code blocks
  s = s.replace(/<table[\s\S]*?<\/table>/gi, '\n');
  s = s.replace(/^\s*\|.*\|\s*$/gm, ''); // Markdown tables
  s = s.replace(/<[^>]+>/g, ' ');
  s = s.replace(/!\[[^\]]*\]\([^)]*\)/g, ' '); // images
  s = s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1'); // links → their text
  s = s.replace(/^\s{0,3}#{1,6}\s+/gm, '').replace(/^\s*>\s?/gm, '').replace(/^\s*[-*+]\s+/gm, '');
  s = s.replace(/(\*\*|__|\*|_|~~|`)/g, '');
  s = s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
  return s
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n');
}

/** paragraphs that are only labels ("Seniori – I. ekipa, 7.kolo") or very short are skipped for the description */
const isLabel = (p: string) => p.length < 45 && /(seniori|kadeti|juniori|ekipa|kolo|liga)/i.test(p) && !/[.!?]$/.test(p);

/** cut text at a word boundary to at most max characters, adding … when it was cut */
export function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const at = cut.lastIndexOf(' ');
  return `${(at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[\s,;:–-]+$/, '')}…`;
}

/** meta description from the start of the article (about 150–158 characters) */
export function autoDescription(md: string, max = DESC_MAX): string {
  const paras = plainText(md).split('\n\n').filter((p) => !isLabel(p));
  let out = '';
  for (const p of paras) {
    out = out ? `${out} ${p}` : p;
    if (out.length >= 110) break;
  }
  return clip(out, max);
}

/** SEO title suggestion: the article title, shortened when it would not fit in Google's line with " | ŠK Odra" */
export function seoTitleSuggestion(title: string): string {
  const t = String(title || '').replace(/\s+/g, ' ').trim();
  return clip(t, TITLE_MAX - SITE_SUFFIX.length);
}

/** alt text suggestion for the featured photo – built only from what the editor wrote, never invented */
export function altSuggestion(d: { title?: string; imageCaption?: string }): string {
  if (d.imageCaption?.trim()) return clip(d.imageCaption, 120);
  if (d.title?.trim()) return `Fotografija uz članak „${clip(d.title, 90)}”`;
  return '';
}

export interface CheckItem {
  ok: boolean;
  label: string;
  hint?: string;
  optional?: boolean;
}

/** compact pre-publish checklist; optional items never block saving */
export function checklist(d: Record<string, unknown>): CheckItem[] {
  const s = (k: string) => String(d[k] ?? '').trim();
  const list = (k: string) => (Array.isArray(d[k]) ? (d[k] as unknown[]).filter(Boolean) : []);
  return [
    { ok: !!s('title'), label: 'Naslov' },
    { ok: plainText(s('body')).length > 40, label: 'Tekst članka' },
    { ok: list('categories').length > 0, label: 'Kategorija', hint: 'npr. Klupske vijesti' },
    { ok: !!s('image'), label: 'Naslovna fotografija', optional: true, hint: 'neobavezno, ali kartica i dijeljenje izgledaju bolje' },
    { ok: !s('image') || !!s('imageAlt'), label: 'Opis naslovne fotografije', optional: true, hint: 'za slabovidne i Google' },
    { ok: true, label: 'SEO opis', hint: s('description') ? 'upisan' : 'nastaje automatski iz teksta pri spremanju' },
    { ok: !!s('author'), label: 'Autor članka', optional: true },
  ];
}

/** text to paste into ChatGPT / Claude / Gemini – the editor copies the answer back into the fields */
export function aiPrompt(d: { title?: string; body?: string; image?: string; imageCaption?: string }): string {
  const text = clip(plainText(d.body ?? ''), 3500);
  return [
    'Ti si urednik web stranice Šahovskog kluba Odra (Zagreb). Na hrvatskom jeziku predloži SEO podatke za članak ispod.',
    'Vrati točno ovaj oblik, bez dodatnog teksta:',
    'SEO naslov: (do 50 znakova, bez naziva kluba na kraju)',
    'Kratki opis: (140–158 znakova, prirodna rečenica, bez izmišljanja činjenica)',
    'Adresa: (mala slova, bez dijakritika, riječi odvojene crticom)',
    'Ključne riječi: (5–8 izraza odvojenih zarezom)',
    d.image ? 'Opis naslovne fotografije: (što se vjerojatno vidi, samo ako to proizlazi iz teksta; inače napiši „nije moguće odrediti”)' : '',
    '',
    `Naslov: ${d.title ?? ''}`,
    d.imageCaption ? `Potpis fotografije: ${d.imageCaption}` : '',
    '',
    'Tekst:',
    text,
  ]
    .filter((l, i, a) => l !== '' || a[i - 1] !== '')
    .join('\n');
}
