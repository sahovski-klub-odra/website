/**
 * Article templates – the "Novi članak" page in the CMS opens a new article with this starting text
 * (Sveltia fills fields from the address: …/new?body=…&tags=…). Plain Markdown for the existing article
 * system: nothing new to render, every part can be deleted or rewritten. Placeholders are in [brackets].
 */
export interface Template {
  id: string;
  label: string;
  icon: string;
  description: string;
  tags?: string;
  categories?: string;
  body: () => string;
}

const TABLE_NOTE = '[Tablica s pločama: u alatnoj traci teksta Umetni → Tablica ligaškog meča. Zatim obrišite ovaj redak.]';

const pgnBlock = '```pgn\n[Event "[Natjecanje]"]\n[Site "sahovski-klub.com"]\n[Date "[GGGG.MM.DD]"]\n[Round "[kolo]"]\n[White "[Bijeli]"]\n[Black "[Crni]"]\n[Result "[1-0]"]\n\n[zalijepite poteze]\n```';

export const TEMPLATES: Template[] = [
  {
    id: 'tpl-news',
    label: 'Klupska vijest',
    icon: 'article',
    description: 'Obična vijest: naslov, fotografija i tekst. Najbrži put do objave.',
    body: () => '',
  },
  {
    id: 'tpl-league',
    label: 'Ligaški meč',
    icon: 'sports_score',
    description: 'Izvještaj s meča ekipe: oznaka ekipe i kola, opis partija, tablica s pločama, partija u prilogu.',
    tags: 'I. ekipa seniori',
    body: () => [
      '**Seniori – I. ekipa, [broj].kolo**',
      '',
      'Ove nedjelje odigrali smo [pobjedu/remi/poraz] protiv [protivnik]. [Uvod: tijek meča, atmosfera.]',
      '',
      '[Ime] je [opis partije].',
      '',
      '[Ime] je [opis partije].',
      '',
      TABLE_NOTE,
      '',
      '[Partija koju donosimo u prilogu – po želji, inače obrišite blok ispod.]',
      '',
      pgnBlock,
    ].join('\n'),
  },
  {
    id: 'tpl-tournament',
    label: 'Turnir',
    icon: 'emoji_events',
    description: 'Naziv, mjesto, datum, broj sudionika, naši igrači, poredak i fotografije.',
    body: () => [
      '[Naziv turnira] održan je [datum] u [mjesto]. Nastupilo je [broj] igrača, a ŠK Odru su predstavljali [imena].',
      '',
      '## Rezultati',
      '',
      '| Mj. | Igrač | Klub | Bodovi |',
      '| --- | --- | --- | --- |',
      '| 1. | [Prezime, Ime] | [Klub] | [7] |',
      '| 2. | [Prezime, Ime] | [Klub] | [6,5] |',
      '| 3. | [Prezime, Ime] | [Klub] | [6] |',
      '',
      '[Komentar nastupa naših igrača.]',
      '',
      '## Fotografije',
      '',
      '[Umetnite fotografije gumbom za sliku – više fotografija jednu ispod druge postaje galerija.]',
    ].join('\n'),
  },
  {
    id: 'tpl-youth',
    label: 'Mladi i juniori',
    icon: 'child_care',
    description: 'Natjecanje, dobna kategorija, rezultati, sudionici, trener i fotografije.',
    body: () => [
      '**Kadeti**',
      '',
      '[Natjecanje] za [dobna kategorija, npr. do 12 godina] održano je [datum] u [mjesto]. Za ŠK Odru nastupili su [imena], a vodio ih je trener [ime].',
      '',
      '## Rezultati',
      '',
      '| Mj. | Igrač | Kategorija | Bodovi |',
      '| --- | --- | --- | --- |',
      '| [1.] | [Prezime, Ime] | [U12] | [5] |',
      '',
      '[Pohvale, dojmovi trenera, plan za iduća natjecanja.]',
    ].join('\n'),
  },
  {
    id: 'tpl-homework',
    label: 'Domaća zadaća',
    icon: 'school',
    description: 'Zadaća za polaznike šahovske škole – prikazuje se pod Škola šaha → Zadaća (Nove zadaće). Kad zastari, oznaku promijenite u Stare zadaće.',
    categories: 'Domaća zadaća',
    tags: 'Nove zadaće',
    body: () => [
      '[Za koju skupinu i do kada: npr. mlađa skupina, do petka.]',
      '',
      '## Zadatak 1',
      '',
      '[Opis zadatka. Poziciju dodajte gumbom Umetni → Dodaj šahovski dijagram.]',
      '',
      '## Zadatak 2',
      '',
      '[Opis zadatka.]',
      '',
      '[Rješenja donesite na idući trening.]',
    ].join('\n'),
  },
  {
    id: 'tpl-announcement',
    label: 'Najava ili obavijest',
    icon: 'campaign',
    description: 'Kratko: što, kada, gdje i kako se prijaviti. Za turnire, promjene rasporeda i obavijesti.',
    body: () => [
      '[Kratka obavijest: što, kada i gdje.]',
      '',
      '- **Datum:** [dan, datum]',
      '- **Vrijeme:** [sat]',
      '- **Mjesto:** [prostor, adresa]',
      '- **Prijave:** [kome i do kada]',
      '',
      '[Dodatne informacije.]',
    ].join('\n'),
  },
  {
    id: 'tpl-photos',
    label: 'Foto-izvještaj',
    icon: 'photo_library',
    description: 'Kratki uvod i galerija fotografija s opisima.',
    body: () => [
      '[Kratki uvod: događaj, datum, tko je bio.]',
      '',
      '[Umetnite fotografije gumbom za sliku jednu ispod druge – na stranici postaju galerija. Opis fotografije upišite u polje „naslov” slike.]',
    ].join('\n'),
  },
];
