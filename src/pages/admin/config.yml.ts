/**
 * CMS configuration, generated at build time so the repository name and site URL
 * are always correct (GITHUB_REPOSITORY is set automatically inside GitHub Actions).
 */
import type { APIContext } from 'astro';
import site from '../../data/site.json';
import { trainingCollectionYaml } from '../../lib/cms/training-config';

/** Optional separate repository that holds only the training schedule (coach permissions, see docs/CMS.md). */
export const scheduleRepo = () => process.env.SCHEDULE_REPO || '';

export function GET({ site: siteUrl }: APIContext) {
  const repo = process.env.GITHUB_REPOSITORY || site.repository;
  const branch = process.env.CMS_BRANCH || 'main';
  const authUrl = process.env.CMS_AUTH_URL; // optional OAuth helper (Cloudflare Worker), see docs/CMS.md
  const base = import.meta.env.BASE_URL;
  const url = new URL(base, siteUrl).href;

  const trainingCollection = trainingCollectionYaml();
  const img = 'accept: "image/jpeg,image/png,image/webp,image/gif"';
  // form-only helpers (section headings, SEO panel) – names start with _odra_, the preSave hook in
  // src/cms/editorial/index.ts removes them, so they are never written to the article file
  const section = (n: number, label: string, text = '') =>
    `      - { label: "${label}", name: _odra_s${n}, widget: odra-section, required: false${text ? `, odra_text: "${text}"` : ''} }`;
  const blog = (lang: 'hr', label: string) => `
  - name: blog-${lang}
    label: "${label}"
    label_singular: "Članak"
    description: "Članci i izvještaji. Predlošci: ikona „Novi članak” gore lijevo."
    icon: newspaper
    folder: src/content/blog/${lang}
    path: "{{slug}}/index"
    media_folder: ""
    public_folder: ""
    create: true
    # folder (and, unless "Adresa" is filled in, the web address) comes from the title: "Božićni turnir" → bozicni-turnir
    slug: "{{slug}}"
    identifier_field: title
    summary: "{{draft | ternary('[SKICA] ', '')}}{{title}}"
    thumbnail: image
    sortable_fields:
      fields: [pubDate, title]
      default: { field: pubDate, direction: descending }
    view_filters:
      - { label: "Skice (neobjavljeno)", field: draft, pattern: true }
      - { label: "Prva ekipa seniori", field: tags, pattern: "^I\\\\. ekipa seniori$" }
      - { label: "Druga ekipa seniori", field: tags, pattern: "^II\\\\. ekipa seniori$" }
      - { label: "Klupske vijesti", field: categories, pattern: "^Klupske vijesti$" }
    view_groups:
      - { label: "Godina", field: pubDate, pattern: "\\\\d{4}" }
      - { label: "Status (skica / objavljeno)", field: draft }
      - { label: "Autor", field: author }
    fields:
${section(1, '① Osnovno', 'Naslov, fotografija, kategorija i oznake – sve ostalo se popunjava automatski ili je neobavezno.')}
      - { label: "Naslov", name: title, widget: string, hint: "Npr. ŠK Odra – ŠK Polet 3:3. Adresa članka nastaje iz naslova." }
      - { label: "Naslovna fotografija", name: image, widget: image, ${img}, required: false, hint: "Prikazuje se iznad teksta i na karticama – ne umećite je ponovno u tekst. Fotografije se pri uploadu automatski smanjuju i pretvaraju u WebP." }
      - { label: "Opis naslovne fotografije (za slabovidne i Google)", name: imageAlt, widget: string, required: false, hint: "Što se vidi na fotografiji, npr. Igrači za pločama na turniru u Maloj Mlaki. Prijedlog je u odjeljku ③." }
      - { label: "Kratki opis", name: description, widget: text, required: false, hint: "1–2 rečenice za kartice i Google (do ~158 znakova). Ostavite prazno – pri spremanju nastaje automatski iz teksta." }
      - { label: "Kategorija", name: categories, widget: relation, collection: data, file: taxonomy, value_field: "categories.*", search_fields: ["categories.*"], display_fields: ["categories.*"], multiple: true, required: false, default: ["Klupske vijesti"], dropdown_threshold: 0, hint: "Obično Klupske vijesti. Nova kategorija: Raspored, članovi… → Kategorije, oznake i autori." }
      - { label: "Oznake", name: tags, widget: relation, collection: data, file: taxonomy, value_field: "tags.*", search_fields: ["tags.*"], display_fields: ["tags.*"], multiple: true, required: false, default: [], dropdown_threshold: 0, hint: "Npr. I. ekipa seniori za izvještaje prve ekipe. Upišite dio riječi za pretragu. Nova oznaka dodaje se u Kategorije, oznake i autori." }
      - { label: "Autor članka", name: author, widget: relation, collection: data, file: taxonomy, value_field: "authors.*", search_fields: ["authors.*"], display_fields: ["authors.*"], required: false, dropdown_threshold: 0, hint: "Tko je napisao tekst (ne mora biti osoba koja ga unosi). Prikazuje se ispod članka kao „Članak napisao”." }
${section(2, '② Sadržaj', 'Tekst članka. U alatnoj traci (Umetni): Tablica ligaškog meča, Tablica, Šahovska partija, Dijagram. Desno je pregled članka. Predlošci za nove članke: ikona „Novi članak” gore lijevo.')}
      - { label: "Tekst", name: body, widget: markdown, hint: "Fotografije: gumb za sliku (više fotografija jednu ispod druge = galerija; naslov slike = potpis). YouTube: poveznica u zasebnom retku. Tablice i partije: gumbi u alatnoj traci – bez pisanja koda." }
      - { label: "Rješenja zadaće (samo za Domaću zadaću)", name: solutions, widget: object, required: false, collapsed: true, hint: "Rješenja se ne vide do zadanog vremena. Stranica se osvježava svako jutro oko 4 h, pa se rješenja pojave idućeg jutra nakon tog vremena (ili odmah pri sljedećem spremanju bilo kojeg članka).", fields: [
          { label: "Prikaži rješenja od", name: unlockAt, widget: datetime, format: "YYYY-MM-DDTHH:mm:ssZ", hint: "Npr. dan treninga u 21:00." },
          { label: "Rješenja (redom kao zadaci)", name: items, widget: list, field: { label: "Rješenje", name: item, widget: string }, hint: "Jedan redak po zadatku, npr. Zadatak 1: 1. Dh7#" }
        ] }
      - { label: "Potpis ispod naslovne fotografije (neobavezno)", name: imageCaption, widget: string, required: false }
      - { label: "Album u galeriji (neobavezno)", name: album, widget: relation, collection: albums, value_field: "{{slug}}", search_fields: [title], display_fields: [title], required: false, hint: "Fotografije iz članka prikazuju se i u odabranom albumu galerije (datoteke se ne kopiraju)." }
${section(3, '③ Objava i SEO')}
      - { label: "Pregled u Googleu i provjera", name: _odra_seo, widget: odra-seo, required: false }
      - { label: "Skica (ne objavljuj)", name: draft, widget: boolean, default: false, required: false, hint: "Uključeno = spremljeno, ali nije vidljivo na stranici. Za objavu isključite i spremite." }
      - { label: "Datum objave", name: pubDate, widget: datetime, format: "YYYY-MM-DDTHH:mm:ssZ", default: "{{now}}", hint: "Za stariji događaj upišite stvarni datum – članak se svrstava po datumu. Budući datum = zakazana objava (stranica se osvježava svako jutro)." }
      - { label: "SEO naslov (neobavezno)", name: seoTitle, widget: string, required: false, hint: "Samo ako naslov u Googleu treba biti kraći ili drukčiji (do ~50 znakova; „| ŠK Odra” dodaje se automatski)." }
      - { label: "Adresa (neobavezno)", name: slug, widget: string, required: false, pattern: ["^([a-z0-9]+(-[a-z0-9]+)*)?$", "Samo mala slova bez dijakritika, brojke i crtice, npr. bozicni-turnir-2026"], hint: "Ostavite prazno – adresa nastaje iz naslova. Ne mijenjajte kod objavljenih članaka (stare poveznice prestaju raditi)." }`;

  const yml = `# Generated at build time by src/pages/admin/config.yml.ts – edit that file, not this output.
backend:
  name: github
  repo: ${repo}
  branch: ${branch}${authUrl ? `\n  base_url: ${authUrl}` : ''}
  # the "GitHub" button works only with the OAuth helper (CMS_AUTH_URL); without it, offer the token only
  auth_methods: ${authUrl ? '[oauth, token]' : '[token]'}
  commit_messages:
    create: "Novo: {{collection}} „{{slug}}”"
    update: "Izmjena: {{collection}} „{{slug}}”"
    delete: "Brisanje: {{collection}} „{{slug}}”"
    uploadMedia: "Upload: {{path}}"
    deleteMedia: "Brisanje datoteke: {{path}}"

# optional fields left empty are not written as '' into the files
output:
  omit_empty_optional_fields: true

site_url: ${url}
display_url: ${url}
logo:
  src: ${url}favicon.svg
media_folder: public/images/uploads
public_folder: /images/uploads
# Photos are converted in the browser before upload: WebP, at most 2400 px, quality 85.
# (No AVIF anywhere on the site – some services that display or share the site do not accept it.)
media_libraries:
  default:
    config:
      max_file_size: 26214400
      transformations:
        raster_image: { format: webp, quality: 85, width: 2400, height: 2400 }
# web addresses from titles: lower case, no diacritics ("Đurđevački šahovski turnir" → durdevacki-sahovski-turnir)
slug:
  encoding: ascii
  clean_accents: true
  sanitize_replacement: "-"

collections:${blog('hr', 'Novosti')}

  - name: albums
    label: "Galerija – albumi"
    label_singular: "Album"
    description: "Foto-albumi na stranici Galerija."
    icon: photo_library
    thumbnail: cover
    folder: src/content/gallery
    path: "{{slug}}/index"
    media_folder: ""
    public_folder: ""
    create: true
    slug: "{{year}}-{{slug}}"
    sortable_fields: [date, title]
    fields:
      - { label: "Naziv albuma", name: title, widget: string }
      - { label: "Datum", name: date, widget: datetime, format: "YYYY-MM-DD", time_format: false, default: "{{now}}" }
      - { label: "Opis", name: description, widget: text, required: false }
      - { label: "Godina ili sezona (neobavezno)", name: season, widget: string, required: false, hint: "npr. 2024. ili 2023./2024. Prikazuje se uz naziv albuma." }
      - { label: "Kategorija", name: category, widget: string, required: false, hint: "npr. Turniri, Liga, Mladi, Druženja. Na stranici Galerija albumi se mogu filtrirati po kategoriji. Pazite da istu kategoriju pišete uvijek jednako." }
      - { label: "Naslovna fotografija", name: cover, widget: image, accept: "image/jpeg,image/png,image/webp,image/gif", required: false, hint: "Ako je prazno, koristi se prva fotografija." }
      - { label: "Dodaj više fotografija odjednom", name: images, widget: image, accept: "image/jpeg,image/png,image/webp,image/gif", multiple: true, required: false, hint: "Browse → Upload → označite sve fotografije (Ctrl/Shift ili Cmd) → Insert. Za opis pojedine fotografije koristite popis ispod." }
      - label: "Fotografije s opisom"
        name: photos
        widget: list
        collapsed: true
        required: false
        summary: "{{fields.caption}}"
        hint: "Uklonjena fotografija nestaje sa stranice nakon spremanja."
        fields:
          - { label: "Fotografija", name: image, widget: image, accept: "image/jpeg,image/png,image/webp,image/gif" }
          - { label: "Opis", name: caption, widget: string, required: false }
          - { label: "Istakni na naslovnici", name: featured, widget: boolean, required: false, default: false, hint: "Istaknute fotografije prikazuju se prve u izmjeni fotografija na naslovnici; ostatak se automatski popunjava najnovijima." }
      - { label: "Skica (ne objavljuj)", name: draft, widget: boolean, default: false, required: false }

  - divider: true

  - name: data
    label: "Raspored, članovi, postavke"
    description: "Raspored treninga, popis članova, videozapisi, kategorije/oznake/autori i podaci o klubu."
    icon: tune
    editor: { preview: false }
    files:
      - name: taxonomy
        label: "Kategorije, oznake i autori"
        file: src/data/taxonomy.json
        fields:
          - { label: "Napomena", name: _napomena, widget: hidden }
          - { label: "Kategorije", name: categories, widget: list, required: false, hint: "Popis za izbor kategorije u članku. Postojeće ne preimenujte – o njima ovise adrese kategorija i filtri na Novostima." }
          - { label: "Oznake", name: tags, widget: list, required: false, hint: "Popis za izbor oznaka u članku. Pišite dosljedno, npr. „I. ekipa seniori”." }
          - { label: "Autori", name: authors, widget: list, required: false, hint: "Imena kako se autori potpisuju ispod članka, npr. Ivan M." }
${scheduleRepo() ? '' : trainingCollection}
      - name: faq
        label: "Česta pitanja (Škola šaha i Kontakt)"
        file: src/data/faq.json
        fields:
          - label: "Pitanja"
            name: items
            widget: list
            collapsed: true
            required: false
            summary: "{{fields.q}}"
            hint: "Prikazuju se na stranicama Škola šaha i Kontakt, ovim redom. Poveznica: [tekst](/raspored/). E-mail adrese i brojevi telefona sami postaju poveznice."
            fields:
              - { label: "Pitanje", name: q, widget: string }
              - { label: "Odgovor", name: a, widget: text }
      - name: faq_en
        label: "Česta pitanja – ENGLESKI (/en/)"
        file: src/data/faq.en.json
        fields:
          - label: "Questions"
            name: items
            widget: list
            collapsed: true
            required: false
            summary: "{{fields.q}}"
            hint: "Engleska verzija čestih pitanja za stranice /en/chess-school/ i /en/contact/. Poveznica: [text](/en/schedule/)."
            fields:
              - { label: "Question", name: q, widget: string }
              - { label: "Answer", name: a, widget: text }
      - name: funfacts_en
        label: "Jeste li znali? – ENGLESKI (Did you know?)"
        file: src/data/fun-facts.en.json
        fields:
          - { label: "Facts", name: facts, widget: list, required: false, hint: "Engleske zanimljivosti za početnu stranicu /en/. Ne moraju odgovarati hrvatskima jedna-na-jednu." }
      - name: funfacts
        label: "Jeste li znali? (zanimljivosti)"
        file: src/data/fun-facts.json
        fields:
          - { label: "Zanimljivosti", name: facts, widget: list, required: false, hint: "Jedna zanimljivost po stavci. Na početnoj stranici svaki put se prikaže nasumična. Pišite samo provjerene činjenice." }
      - name: members
        label: "Članovi kluba"
        file: src/data/members.json
        fields:
          - { label: "Popis ažuriran (GGGG-MM-DD)", name: updated, widget: string, required: false }
          - label: "Članovi"
            name: members
            widget: list
            collapsed: true
            required: false
            summary: "{{fields.name}}"
            hint: "Svi članovi prikazuju se zajedno u odjeljku Igrači, abecedno po prezimenu (posjetitelji mogu sortirati i po rejtingu)."
            fields:
              - { label: "Ime i prezime", name: name, widget: string }
              - label: "Titula"
                name: title
                widget: select
                required: false
                default: ""
                options: ["", GM, IM, FM, CM, WGM, WIM, WFM, WCM, NM, MK, KM]
              - { label: "Kategorija (MK, I, II, III, IV, V, vk)", name: category, widget: string, required: false }
              - { label: "FIDE rejting – standard", name: rating, widget: number, value_type: int, required: false }
              - { label: "FIDE rejting – ubrzani (rapid)", name: ratingRapid, widget: number, value_type: int, required: false }
              - { label: "FIDE rejting – brzopotezni (blitz)", name: ratingBlitz, widget: number, value_type: int, required: false }
              - { label: "FIDE ID", name: fideId, widget: string, required: false, hint: "Broj s ratings.fide.com – otvara FIDE profil." }
              - { label: "Matični broj (MB)", name: registrationNumber, widget: string, required: false }
              - { label: "Godište", name: birthYear, widget: number, value_type: int, required: false }
              - { label: "Fotografija", name: image, widget: image, accept: "image/jpeg,image/png,image/webp,image/gif", required: false, media_folder: /public/images/members, public_folder: /images/members }
              - { label: "Kratka biografija", name: bio, widget: text, required: false }
              - { label: "Prikaži na stranici", name: active, widget: boolean, default: true }

      - name: videos
        label: "Videozapisi"
        file: src/data/videos.json
        fields:
          - label: "Videozapisi"
            name: videos
            widget: list
            collapsed: true
            required: false
            summary: "{{fields.title}}"
            fields:
              - { label: "Naslov", name: title, widget: string }
              - { label: "Opis", name: description, widget: text, required: false }
              - { label: "YouTube poveznica", name: youtube, widget: string }
              - { label: "Datum (GGGG-MM-DD)", name: date, widget: string, required: false }

      - name: site
        label: "Postavke kluba i kontakt"
        file: src/data/site.json
        fields:
          - { label: "Naziv kluba", name: name, widget: string }
          - { label: "Kratki naziv", name: shortName, widget: string }
          - { label: "Logo – prvi redak", name: logoLine1, widget: string }
          - { label: "Logo – drugi redak", name: logoLine2, widget: string }
          - { label: "Uvodni tekst na naslovnici (ispod naslova)", name: tagline, widget: text, required: false }
          - { label: "O klubu", name: about, widget: text }
          - label: "Adresa"
            name: address
            widget: object
            fields:
              - { label: "Ulica i broj", name: street, widget: string, required: false }
              - { label: "Poštanski broj", name: postalCode, widget: string, required: false }
              - { label: "Naselje / kvart", name: locality, widget: string, required: false }
              - { label: "Grad", name: city, widget: string, required: false }
              - { label: "Država", name: country, widget: string, required: false }
          - { label: "Naziv prostora (npr. Društveni dom Mala Mlaka)", name: venue, widget: string, required: false }
          - { label: "E-pošta kluba", name: email, widget: string, required: false }
          - { label: "Telefon kluba", name: phone, widget: string, required: false }
          - label: "Kontakt osobe"
            name: contacts
            widget: list
            collapsed: true
            required: false
            summary: "{{fields.name}} – {{fields.phone}}"
            fields:
              - { label: "Ime i prezime", name: name, widget: string }
              - { label: "Uloga", name: role, widget: string, required: false }
              - { label: "Telefon", name: phone, widget: string, required: false }
              - { label: "E-pošta", name: email, widget: string, required: false }
          - { label: "OIB", name: oib, widget: string, required: false }
          - label: "Karta (Google Maps)"
            name: map
            widget: object
            hint: "Na google.com/maps potražite adresu → Podijeli → Ugradi kartu → kopirajte samo adresu iz atributa src (počinje s https://www.google.com/maps/embed). Ako je prazno, karta se traži po adresi kluba."
            fields:
              - { label: "Adresa ugrađene karte (iframe src)", name: googleEmbed, widget: string, required: false }
              - { label: "Geografska širina (npr. 45.7)", name: lat, widget: number, value_type: float, required: false }
              - { label: "Geografska dužina (npr. 15.9)", name: lon, widget: number, value_type: float, required: false }
              - { label: "Uvećanje", name: zoom, widget: number, value_type: int, default: 16 }
          - label: "Društvene mreže"
            name: social
            widget: object
            fields:
              - { label: "Facebook", name: facebook, widget: string, required: false }
              - { label: "Instagram", name: instagram, widget: string, required: false }
              - { label: "YouTube", name: youtube, widget: string, required: false }
              - { label: "Lichess (tim)", name: lichess, widget: string, required: false }
              - { label: "Chess.com (klub)", name: chesscom, widget: string, required: false }
          - label: "Kontakt obrazac"
            name: contactForm
            widget: object
            fields:
              - { label: "Servis", name: provider, widget: select, options: [none, formspree, web3forms, custom], default: none }
              - { label: "Adresa obrasca (endpoint)", name: endpoint, widget: string, required: false }
              - { label: "Pristupni ključ (Web3Forms)", name: accessKey, widget: string, required: false }
          - { label: "GitHub repozitorij", name: repository, widget: string, required: false }
          - { label: "Stara WordPress adresa", name: wordpressUrl, widget: string, required: false }
`;
  return new Response(yml, { headers: { 'Content-Type': 'text/yaml; charset=utf-8' } });
}
