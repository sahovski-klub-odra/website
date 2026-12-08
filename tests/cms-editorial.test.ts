/**
 * Unit tests for the CMS editorial tools (src/cms/editorial):
 *  - automatic SEO: slug, plain text, description, title and alt suggestions, checklist
 *  - "Tablica ligaškog meča": HTML in the exact format of existing articles, and back again
 *  - the browser preview renders Markdown with the website's own plugins
 * Run with: npm test
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { slugify, plainText, autoDescription, seoTitleSuggestion, altSuggestion, checklist, aiPrompt, clip } from '../src/cms/editorial/seo';
import { matchToHtml, htmlToMatch, computeScore, MATCH_PATTERN } from '../src/cms/editorial/match-table';
import { renderMarkdown } from '../src/cms/editorial/markdown';
import { TEMPLATES } from '../src/cms/editorial/templates';

test('slugify follows the CMS slug rules (ASCII, no diacritics, đ → d)', () => {
  assert.equal(slugify('Đurđevački šahovski turnir 2026.'), 'durdevacki-sahovski-turnir-2026');
  assert.equal(slugify('ŠK Odra – ŠK Polet 3:3'), 'sk-odra-sk-polet-3-3');
  assert.equal(slugify('  '), '');
});

test('plainText drops chess games, tables, images and Markdown syntax', () => {
  const md = '**Seniori – I. ekipa, 7.kolo**\n\nOve nedjelje [pobijedili](https://x.y) smo.\n\n<table><tbody><tr><td>Pl.</td></tr></tbody></table>\n\n![a](./a.jpg)\n\n```pgn\n1. e4 *\n```\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\nKraj.';
  const t = plainText(md);
  assert.match(t, /Ove nedjelje pobijedili smo\./);
  assert.doesNotMatch(t, /e4|Pl\.|a\.jpg|\|/);
});

test('autoDescription skips the team/round label line and stays within 158 characters', () => {
  const md = `**Seniori – I. ekipa, 7.kolo**\n\n${'Ove nedjelje odigrali smo napet i kvalitetan meč protiv vrlo jake ekipe iz Siska. '.repeat(4)}`;
  const d = autoDescription(md);
  assert.ok(d.startsWith('Ove nedjelje'), d);
  assert.ok(d.length <= 158, String(d.length));
  assert.ok(d.endsWith('…'));
  assert.equal(autoDescription(''), '');
});

test('clip, SEO title and alt suggestions', () => {
  assert.equal(clip('kratko', 20), 'kratko');
  assert.ok(seoTitleSuggestion('Ekipno brzopotezno prvenstvo Hrvatske 2026. – izvještaj s turnira u Zagrebu').length <= 50);
  assert.equal(altSuggestion({ imageCaption: 'Ekipa nakon meča' }), 'Ekipa nakon meča');
  assert.equal(altSuggestion({ title: 'Turnir' }), 'Fotografija uz članak „Turnir”');
});

test('checklist: required items fail when missing, optional ones never block', () => {
  const empty = checklist({});
  assert.equal(empty.find((c) => c.label === 'Naslov')?.ok, false);
  assert.equal(empty.find((c) => c.label === 'Naslovna fotografija')?.optional, true);
  const full = checklist({ title: 'A', body: 'x'.repeat(60), categories: ['Klupske vijesti'], image: './a.jpg', imageAlt: 'b', author: 'Ivan M' });
  assert.ok(full.every((c) => c.ok));
});

test('AI prompt is Croatian and contains the article, never a key', () => {
  const p = aiPrompt({ title: 'Naslov', body: 'Tekst članka.' });
  assert.match(p, /hrvatskom jeziku/);
  assert.match(p, /Naslov: Naslov/);
  assert.match(p, /Tekst članka\./);
});

test('match table: same HTML as the existing first-team articles, and it parses back', () => {
  const m = {
    home: 'ŠK Odra',
    away: 'ŠK Polet',
    boards: [
      { t1: 'MK', p1: 'Karlić, Zvjezdan', r1: '2015', res: '½-½', t2: 'MK', p2: 'Barlović, Tomislav', r2: '2035' },
      { t1: 'MK', p1: 'Ljubičić, Mario', r1: '2125', res: '1-0', t2: 'II', p2: 'Domić, Vito', r2: '2035' },
      { t1: '', p1: 'Roška, Branislav', r1: '2118', res: '+:-', t2: 'I', p2: 'Hadviger, Lucijan', r2: '1967' },
    ],
  };
  const html = matchToHtml(m);
  assert.ok(html.startsWith('<table><tbody><tr><td>Pl.</td><td></td><td><strong>ŠK Odra</strong></td><td>–</td><td></td><td><strong>ŠK Polet</strong></td><td><b>2½-½</b></td></tr>'), html);
  assert.ok(html.includes('<tr><td>1.</td><td>MK</td><td>Karlić, Zvjezdan 2015</td><td>–</td><td>MK</td><td>Barlović, Tomislav 2035</td><td>½-½</td></tr>'));
  const back = htmlToMatch(html.match(MATCH_PATTERN)!);
  assert.equal(back.away, 'ŠK Polet');
  assert.deepEqual(back.boards?.[2], { t1: '', p1: 'Roška, Branislav', r1: '2118', res: '+:-', t2: 'I', p2: 'Hadviger, Lucijan', r2: '1967' });
});

test('match table parses a real published article without changes', () => {
  const md = readFileSync(new URL('../src/content/blog/hr/sk-odra-sk-polet-33/index.md', import.meta.url), 'utf8');
  const m = md.match(MATCH_PATTERN);
  assert.ok(m, 'table found');
  assert.equal(matchToHtml(htmlToMatch(m)), m[0]);
});

test('computeScore adds up board results', () => {
  assert.equal(computeScore([{ res: '1-0' }, { res: '½-½' }, { res: '0-1' }, { res: '1-0' }, { res: '½-½' }, { res: '½-½' }]), '3½-2½');
  assert.equal(computeScore([{ res: '1-0' }, { res: '' }]), '');
});

test('preview renders Markdown with the website plugins (badges, match table classes, chess viewer)', () => {
  const md = '**Seniori – I. ekipa, 7.kolo**\n\nTekst.\n\n' + matchToHtml({ home: 'ŠK Odra', away: 'ŠD Sisak', boards: [{ t1: 'MK', p1: 'A, B', r1: '2000', res: '1-0', t2: 'NM', p2: 'C, D', r2: '1900' }] }) + '\n\n```pgn\n[White "A"]\n[Black "B"]\n\n1. e4 e5 *\n```\n';
  const r = renderMarkdown(md);
  assert.deepEqual(r.badges, ['Seniori', 'Prva ekipa', '7. kolo']);
  assert.match(r.html, /class="chess-table"/);
  assert.match(r.html, /cell-title">NM</);
  assert.match(r.html, /class="pgn-viewer not-prose"/);
  assert.doesNotMatch(r.html, /Seniori – I\. ekipa/);
});

test('every template is plain Markdown without HTML the editor would drop', () => {
  for (const t of TEMPLATES) assert.doesNotMatch(t.body(), /<table/, t.id);
});

import { initials } from '../src/lib/initials';
test('member initials keep the Croatian digraphs Lj, Nj, Dž whole', () => {
  assert.equal(initials('Mario Ljubičić'), 'MLJ');
  assert.equal(initials('Njegoslav Džaja'), 'NJDŽ');
  assert.equal(initials('Ivan Vraneša'), 'IV');
  assert.equal(initials('Luka Dzaja'), 'LD');
  assert.equal(initials('Ivana'), 'I');
});
