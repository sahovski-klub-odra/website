/**
 * How the news filters are organised (Novosti page).
 *
 * The articles keep their own categories (from WordPress / the CMS). Categories listed in a group are
 * not shown in the main row; instead the group appears there, and opening it shows its categories as a
 * second row. A group's page (/novosti/kategorija/<group>/) lists every article of all its categories.
 * Categories that are in no group (e.g. a new one added in the CMS) appear in the main row by themselves.
 */
export interface NewsGroup {
  slug: string;
  name: string;
  /** label of the "all of this group" chip in the second row */
  allLabel: string;
  /** category slugs (slugified names) that belong to this group */
  members: string[];
}

export const NEWS_GROUPS: NewsGroup[] = [
  {
    slug: 'otvaranja',
    name: 'Otvaranja',
    allLabel: 'Sva otvaranja',
    members: [
      'sicilijanska-obrana', 'spanjolska', 'caro-kann', 'damin-gambit', 'slavenska-obrana', 'francuska-obrana',
      'grunfeldova-obrana', 'holandska-obrana', 'kraljev-gambit', 'kraljeva-indijska-obrana', 'katalonsko-otvaranje',
      'nimcoviceva-indijska', 'retijevo-otvaranje', 'damina-indijska', 'pirceva-obrana', 'ruska-obrana', 'sokolsky-1-b4',
      'aljehinova-obrana', 'benoni', 'becka-partija', 'bogo-indijska-obrana', 'englesko-otvaranje', 'larsenovo-otvaranje-1-b3', 'londonski-sustav', 'lovceva-partija', 'moderna-obrana', 'otvaranje-damina-pjesaka', 'partija-cetiri-skakaca', 'ponziani', 'skandinavska-obrana', 'talijanska-partija', 'skotska-partija',
    ],
  },
  {
    // the group has the same address as the old "Arhiva starih članaka" category and also contains its articles
    slug: 'arhiva-starih-clanaka',
    name: 'Arhiva starih članaka',
    allLabel: 'Cijela arhiva',
    members: [
      'arhiva-starih-clanaka', 'vijesti-svijet', 'najava', 'domaca-zadaca', 'mec-za-prvaka-svijeta',
      'arhiva-partija-sahovska-otvaranja', 'intervju', 'kviz', 'problemi', 'kako-se-snaci-na-stranici', 'alati',
      'sahovska-skola-testovi', 'crtice',
    ],
  },
];

/** Order of the main row; anything not listed follows, most articles first. */
export const MAIN_ORDER = ['klupske-vijesti', 'tag:i-ekipa-seniori', 'tag:ii-ekipa-seniori', 'vijesti-hr', 'otvaranja', 'arhiva-starih-clanaka'];

export const groupOf = (categorySlug: string) => NEWS_GROUPS.find((g) => g.members.includes(categorySlug));
export const groupBySlug = (slug: string) => NEWS_GROUPS.find((g) => g.slug === slug);
