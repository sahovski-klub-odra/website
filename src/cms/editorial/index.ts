/**
 * Editorial tools for Sveltia CMS (bundled with the chess components into public/admin/cms.js).
 * Only official Sveltia extension points are used (registerFieldType, registerEventListener,
 * registerEditorComponent, registerPreviewTemplate/Style), so CMS updates do not break them.
 *
 *  • "odra-section" field  – section heading in the article form (Osnovno / Sadržaj / Objava i SEO)
 *  • "odra-seo" field      – Google preview, automatic SEO suggestions, checklist, "Kopiraj upit za AI"
 *  • preSave hook          – fills an empty SEO description from the text; never overwrites what was typed
 *  • "Tablica ligaškog meča" in the editor toolbar
 *  • "Novi članak" page with article templates (templates.ts)
 *  • live preview of the article (preview.ts)
 */
import { autoDescription, seoTitleSuggestion, altSuggestion, checklist, aiPrompt, slugify, SITE_SUFFIX, DESC_MAX, TITLE_MAX } from './seo';
import { MATCH_PATTERN, matchToHtml, htmlToMatch, computeScore, emptyBoards, RESULTS, type Match } from './match-table';
import { TEMPLATES } from './templates';
import { STATS_URL } from '../../lib/stats';
import { registerPreview } from './preview';
import type { MiniReact } from './react-types';

type Imm = { toJS: () => unknown; get: (k: string) => unknown; set: (k: string, v: unknown) => Imm; delete: (k: string) => Imm; getIn: (p: string[]) => unknown };
interface CmsApi {
  React: MiniReact;
  registerFieldType: (name: string, control: unknown, preview?: unknown, schema?: unknown) => void;
  registerEventListener: (l: { name: string; handler: (a: { entry: Imm; author?: { login?: string; name?: string } }) => unknown }) => void;
  registerEditorComponent: (def: Record<string, unknown>) => void;
  registerPreviewTemplate: (n: string, c: unknown) => void;
  registerPreviewStyle: (s: string, o?: Record<string, unknown>) => void;
}

export const BLOG = 'blog-hr';
/** internal form-only fields (headings, SEO panel): never written to the article file */
export const UI_FIELDS = /^_odra_/;

function register(CMS: CmsApi) {
  const React = CMS.React;
  const h = React.createElement;

  /* ---------- section heading ---------- */
  function Section(props: { field?: Imm }) {
    const hint = props.field?.get?.('odra_text') as string | undefined;
    return h('div', { className: 'odra-section' }, hint ? h('p', null, hint) : null);
  }
  CMS.registerFieldType('odra-section', Section, () => null);

  /* ---------- SEO panel ---------- */
  function Seo(props: { entry?: Imm }) {
    const d = ((props.entry?.getIn?.(['data']) as Imm | undefined)?.toJS?.() ?? {}) as Record<string, unknown>;
    const [copied, setCopied] = React.useState('');
    const title = String(d.title ?? '').trim();
    const seoTitle = String(d.seoTitle ?? '').trim() || seoTitleSuggestion(title);
    const desc = String(d.description ?? '').trim();
    const auto = autoDescription(String(d.body ?? ''));
    const slug = String(d.slug ?? '').trim() || slugify(title);
    const site = new URL('../', location.href.split('#')[0]);
    const url = `${site.host}${site.pathname}novosti/${slug || '…'}/`;
    const fullTitle = `${seoTitle || 'Naslov članka'}${SITE_SUFFIX}`;
    const copy = (text: string, what: string) => {
      navigator.clipboard?.writeText(text).then(() => {
        setCopied(what);
        setTimeout(() => setCopied(''), 2500);
      });
    };
    const count = (n: number, max: number) => h('span', { className: n > max ? 'odra-count over' : 'odra-count' }, `${n}/${max}`);
    const sugg = (label: string, value: string, key: string) =>
      value
        ? h('div', { className: 'odra-sugg' },
            h('span', null, label), h('q', null, value),
            h('button', { type: 'button', onClick: () => copy(value, key) }, copied === key ? 'Kopirano ✓' : 'Kopiraj'))
        : null;
    const checks = checklist(d);
    return h('div', { className: 'odra-seo' },
      h('div', { className: 'odra-serp', 'aria-label': 'Ovako bi članak mogao izgledati u Googleu' },
        h('div', { className: 'odra-serp-url' }, url),
        h('div', { className: 'odra-serp-title' }, fullTitle),
        h('div', { className: 'odra-serp-desc' }, desc || auto || 'Opis nastaje automatski iz prvih rečenica teksta.'),
      ),
      h('div', { className: 'odra-meta' },
        h('span', null, 'SEO naslov ', count(fullTitle.length, TITLE_MAX)),
        h('span', null, 'Opis ', count((desc || auto).length, DESC_MAX)),
        h('span', null, desc ? 'opis upisan ručno' : 'opis: automatski pri spremanju')),
      h('div', { className: 'odra-suggs' },
        !d.seoTitle && title.length + SITE_SUFFIX.length > TITLE_MAX ? sugg('Prijedlog SEO naslova', seoTitle, 't') : null,
        !desc ? sugg('Prijedlog opisa', auto, 'd') : null,
        d.image && !d.imageAlt ? sugg('Prijedlog opisa fotografije', altSuggestion(d as { title?: string; imageCaption?: string }), 'a') : null),
      h('ul', { className: 'odra-checks', 'aria-label': 'Provjera prije objave' },
        checks.map((c) => h('li', { key: c.label, className: c.ok ? 'ok' : c.optional ? 'opt' : 'todo' },
          h('i', { 'aria-hidden': true }, c.ok ? '✓' : c.optional ? '–' : '!'), c.label, c.hint ? h('small', null, ` – ${c.hint}`) : null))),
      h('div', { className: 'odra-ai' },
        h('button', { type: 'button', onClick: () => copy(aiPrompt(d as { title?: string; body?: string }), 'ai') }, copied === 'ai' ? 'Upit kopiran ✓' : 'Kopiraj upit za AI'),
        h('small', null, 'Zalijepite u ChatGPT, Claude ili Gemini i prijedloge prepišite u polja. Ne treba nikakav ključ ni pretplata.')),
    );
  }
  CMS.registerFieldType('odra-seo', Seo, () => null);

  /* ---------- before saving: fill what can be filled, drop form-only fields ---------- */
  CMS.registerEventListener({
    name: 'preSave',
    handler: ({ entry }) => {
      let data = entry.get('data') as Imm;
      if (!data || typeof data.get !== 'function') return undefined;
      for (const k of Object.keys((data.toJS() as Record<string, unknown>) ?? {})) if (UI_FIELDS.test(k)) data = data.delete(k);
      const body = String(data.get('body') ?? '');
      if (data.get('title') !== undefined && !String(data.get('description') ?? '').trim()) {
        const d = autoDescription(body);
        if (d) data = data.set('description', d);
      }
      return data;
    },
  });

  /* ---------- match table ---------- */
  const boardFields = [
    { name: 't1', label: 'Titula (domaćin)', widget: 'string', required: false, hint: 'MK, FM, I, II…' },
    { name: 'p1', label: 'Igrač domaćina', widget: 'string', required: false, hint: 'Prezime, Ime' },
    { name: 'r1', label: 'Rejting', widget: 'string', required: false },
    { name: 'res', label: 'Rezultat', widget: 'select', options: RESULTS, required: false },
    { name: 't2', label: 'Titula (gost)', widget: 'string', required: false },
    { name: 'p2', label: 'Igrač gosta', widget: 'string', required: false, hint: 'Prezime, Ime' },
    { name: 'r2', label: 'Rejting', widget: 'string', required: false },
  ];
  CMS.registerEditorComponent({
    id: 'match-table',
    label: 'Tablica ligaškog meča',
    icon: 'scoreboard',
    fields: [
      { name: 'home', label: 'Domaćin', widget: 'string', default: 'ŠK Odra', hint: 'Samo ime kluba, bez mjesta' },
      { name: 'away', label: 'Gost', widget: 'string', default: '' },
      { name: 'score', label: 'Konačni rezultat (neobavezno)', widget: 'string', required: false, hint: 'Ostavite prazno – zbraja se iz ploča, npr. 3½-2½' },
      { name: 'boards', label: 'Ploče', label_singular: 'ploču', widget: 'list', collapsed: true, required: false, fields: boardFields, default: emptyBoards(6), summary: '{{fields.p1}} – {{fields.p2}}  {{fields.res}}' },
    ],
    pattern: MATCH_PATTERN,
    fromBlock: (m: RegExpMatchArray) => htmlToMatch(m),
    toBlock: (d: Match = {}) => matchToHtml(d),
    toPreview: (d: Match = {}) => {
      const boards = (d.boards ?? []).filter((b) => b && (b.p1 || b.p2 || b.res));
      const score = d.score || computeScore(boards) || '–';
      const rows = boards.map((b, i) => `<tr><td>${i + 1}.</td><td class="t">${b.t1 ?? ''}</td><td>${b.p1 ?? ''} <small>${b.r1 ?? ''}</small></td><td class="t">${b.t2 ?? ''}</td><td>${b.p2 ?? ''} <small>${b.r2 ?? ''}</small></td><td class="r">${b.res ?? ''}</td></tr>`).join('');
      return `<div class="odra-mt"><table><thead><tr><th>Pl.</th><th></th><th>${d.home || 'ŠK Odra'}</th><th></th><th>${d.away || 'Gost'}</th><th class="r">${score}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    },
  });

  /* ---------- "Novi članak" page: pick a template ---------- */
  const newUrl = (t: (typeof TEMPLATES)[number]) => {
    const q = new URLSearchParams();
    const body = t.body();
    if (body) q.set('body', body);
    if (t.tags) q.set('tags', t.tags);
    if (t.categories) q.set('categories', t.categories);
    const qs = q.toString().replace(/\+/g, '%20');
    return `#/collections/${BLOG}/new${qs ? `?${qs}` : ''}`;
  };
  function NewArticle() {
    return h('div', { className: 'odra-new' },
      h('h1', null, 'Novi članak'),
      h('p', { className: 'odra-new-lead' }, 'Odaberite vrstu članka. Otvara se obrazac s pripremljenim tekstom – dijelove u [uglatim zagradama] zamijenite svojim, a nepotrebno obrišite.'),
      h('ul', { className: 'odra-new-grid' },
        TEMPLATES.map((t) => h('li', { key: t.id },
          h('a', { href: newUrl(t) },
            h('span', { className: 'material-symbols-outlined', 'aria-hidden': true }, t.icon),
            h('strong', null, t.label),
            h('small', null, t.description))))),
      h('h2', null, 'Objava u 6 koraka'),
      h('ol', { className: 'odra-new-steps' },
        h('li', null, h('b', null, 'Naslov'), ' – adresa članka nastaje iz njega.'),
        h('li', null, h('b', null, 'Naslovna fotografija'), ' – učitajte ili odaberite; smanjuje se automatski (WebP).'),
        h('li', null, h('b', null, 'Kategorija i oznake'), ' – odaberite s popisa (npr. Klupske vijesti, I. ekipa seniori).'),
        h('li', null, h('b', null, 'Tekst'), ' – zalijepite ili napišite; tablice, partije i fotografije su u alatnoj traci.'),
        h('li', null, h('b', null, 'Pregled'), ' – desno se vidi članak kao na stranici (Računalo / Mobitel / Cijela stranica).'),
        h('li', null, h('b', null, 'Spremi'), ' – članak se objavljuje za 1–3 minute (oznaka dolje desno pokazuje kad je gotovo). Ako je uključeno „Skica”, spremljeno je, ali nije vidljivo.')),
      h('p', { className: 'odra-new-note' }, 'SEO opis nastaje automatski iz teksta ako polje ostane prazno. U odjeljku ③ je pregled u Googleu, provjera prije objave i gumb „Kopiraj upit za AI”.'),
    );
  }
  /* ---------- "Statistika": opens the GoatCounter dashboard ---------- */
  function Stats() {
    return h('div', { className: 'odra-new' },
      h('h1', null, 'Statistika posjeta'),
      h('p', { className: 'odra-new-lead' }, 'Posjeti stranice broje se GoatCounterom – bez kolačića i bez osobnih podataka. Vidi se broj posjeta po danu, najčitanije stranice i članci, odakle posjetitelji dolaze (Google, Facebook, WhatsApp…) te uređaji i zemlje.'),
      h('p', null, h('a', { href: STATS_URL, target: '_blank', rel: 'noopener', className: 'odra-stats-btn' }, 'Otvori statistiku ↗')),
      h('p', { className: 'odra-new-note' }, 'Za ulaz treba prijava u GoatCounter račun. Brojanje radi od 10. prosinca 2026. – za starije razdoblje podataka nema.'),
    );
  }

  // the coach's CMS (/admin/trener/) has no news collection
  if (!/\/trener\/?$/.test(location.pathname)) {
    const reg = (CMS as unknown as { registerCustomPage?: (d: Record<string, unknown>) => void }).registerCustomPage;
    reg?.({ id: 'novi-clanak', label: 'Novi članak', icon: 'note_add', component: NewArticle });
    reg?.({ id: 'statistika', label: 'Statistika', icon: 'monitoring', component: Stats });
  }

  registerPreview(CMS, BLOG);
}

const w = window as unknown as { CMS?: CmsApi };
if (w.CMS) register(w.CMS);
