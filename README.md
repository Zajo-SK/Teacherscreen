# TeacherScreen

Webová aplikácia pre učiteľov – interaktívna tabuľa s modulárnymi widgetmi (časovač, náhodný výber žiaka, skupiny, semafor, bodovanie…). Beží v prehliadači, funguje **bez registrácie a bez servera**, obrazovky sa automaticky ukladajú do prehliadača (IndexedDB) a aplikáciu možno nainštalovať ako PWA a používať aj offline. Rozhranie je v slovenčine.

Technológie: React 19, TypeScript (strict), Vite, Tailwind CSS 4, zustand, zod, idb, Vitest + Testing Library, Playwright. Voliteľný backend: Supabase (PostgreSQL + RLS).

## Rýchly štart

```bash
npm install
npm run dev          # vývojový server na http://localhost:5173
```

## Lokálny vývoj na vlastnom PC (Windows) s Claude Code

V PowerShelli stačí jeden príkaz – nainštaluje Git, Node.js a Claude Code (ak chýbajú), naklonuje projekt do
`Dokumenty\Teacherscreen`, nainštaluje závislosti a prehliadač pre testy:

```powershell
irm https://raw.githubusercontent.com/Zajo-SK/Teacherscreen/main/scripts/setup-windows.ps1 | iex
```

Potom v priečinku projektu:

```powershell
npm run dev        # aplikácia na http://localhost:5173
claude             # nová lokálna session s Claude Code (pokyny pre Claude sú v CLAUDE.md)
claude --teleport  # pokračovať v existujúcej cloudovej session z claude.ai/code
```

`claude --teleport` treba spustiť v priečinku projektu, s čistým stavom gitu a prihláseným rovnakým účtom claude.ai.

## Príkazy

| Príkaz | Účel |
|---|---|
| `npm run dev` | vývojový server |
| `npm run build` | typová kontrola + produkčná zostava do `dist/` |
| `npm run preview` | lokálne spustenie produkčnej zostavy |
| `npm run typecheck` | kontrola TypeScript |
| `npm test` | unit/komponentové testy + test RLS politík (Vitest) |
| `npm run test:e2e` | end-to-end testy (Playwright, Chromium) |
| `npm run icons` | znovu vygeneruje PWA ikony z `public/favicon.svg` |

E2E testy si samy zostavia aplikáciu a spustia `vite preview` (port 4173; port 4174 pre zostavu s nedostupným backendom). Na počítači bez stiahnutého prehliadača spustite raz `npx playwright install chromium`; v prostredí s vlastným Chromium nastavte `CHROMIUM_PATH=/cesta/k/chromium`.

## Prehľad štruktúry

```
src/
  types.ts                 dátový model (Screen, WidgetInstance, Deck…), SCHEMA_VERSION
  lib/                     čistá logika: countdown (časovač), groups, random, screenOps (zarovnanie,
                           vrstvy…), schema (validácia a import/export), geometry, qr, image…
  widgets/                 registry.ts + defs/*.tsx – každý widget je samostatný súbor
  templates/               10 školských šablón s reálnym obsahom
  store/useApp.ts          stav aplikácie, história (späť/znova), schránka, akcie
  storage/                 IndexedDB adaptér, záložné úložisko v pamäti, automatické ukladanie
  components/Stage.tsx     pracovná plocha (škálovanie, presun, zmena veľkosti, výber)
  editor/                  dolný sklenený dock (WidgetBar: widgety a hry, pozadie, prepínač obrazoviek, späť/znova), plávajúci panel vlastností (Inspector), nástroje usporiadania (ArrangeTools), filmstrip, skratky
  pages/                   Home, Editor, Present
  backend/                 voliteľný Supabase klient, účty, zdieľanie, administrácia
  i18n/                    slovenčina + mechanizmus na doplnenie ďalších jazykov
supabase/migrations/       SQL schéma a RLS politiky
tests/unit, tests/e2e      automatizované testy
```

## Ako to funguje

* **Súradnicový systém.** Každá obrazovka má virtuálnu plochu (16:9 = 1920×1080, 16:10 = 1920×1200, 4:3 = 1600×1200). Widgety majú pozíciu a veľkosť v týchto jednotkách; plocha sa škáluje transformáciou, takže zmena veľkosti okna widgety nepresúva ani nestráca. Pri zmene pomeru strán sa rozloženie prepočíta pomerovo. **Veľkosť obsahu** (lupa v hornom menu, 100 % až 50 %) zväčší virtuálnu plochu (napr. 50 % = 3840×2160), takže widgety aj ich ovládanie sú pomerne menšie a na plochu sa zmestí viac; uloží sa ako `zoom` obrazovky a platí aj pri prezentovaní.
* **Časovače.** Zdrojom pravdy je absolútny čas ukončenia (`endsAt`) uložený v konfigurácii widgetu; zobrazenie sa len periodicky prepočítava z hodín. Presnosť nezávisí od frekvencie prekresľovania, časovač prežije prepnutie obrazovky aj obnovenie stránky.
* **Nový widget.** Súbor v `src/widgets/defs/` s definíciou (`schema`, `Component`, `Settings`) + jeden riadok v `registry.ts` + preklady. Editor sa nemení.
* **Ukladanie.** Zmeny sa po 300 ms ukladajú do IndexedDB (stav „Uložené“ v hornej lište), pri skrytí stránky sa ukladá okamžite. Každá obrazovka nesie `schemaVersion`; migrácie sa pridávajú do `MIGRATIONS` v `src/lib/schema.ts`.
* **Import/export.** JSON súbor s vlastnou validáciou (zod schémy widgetov): neznáme widgety sa vynechajú, súradnice sa opravia, pozadie povolí len bezpečné hodnoty (žiadne `url()`, SVG ani skripty), súbory z novšej verzie sa odmietnu. Export obrazovky štandardne **neobsahuje zoznamy žiakov**.
* **Súkromie.** Mená žiakov ostávajú v zariadení: pri nahrávaní do cloudu sa zo všetkých widgetov odstraňujú. Zoznam mien sa v widgetoch na obrazovke nezobrazuje (iba aktuálne vybraný/skupiny).

## Vzhľad a používanie

* **Knižnica pozadí:** 36 originálnych ilustrácií (prelievanie, vlny, tvary, krajina, vzory, školské) vo výbere pozadia obrazovky (panel vpravo, keď nie je vybraný žiadny widget). Generujú sa v kóde ako SVG (`src/lib/backgrounds.ts`) – bez licenčných obmedzení, bez sťahovania z internetu, fungujú offline a obrazovka nesie len ID.
* **Fotky z internetu:** v tom istom paneli tlačidlo *Fotky z internetu* – vybrané fotografie z Wikimedia Commons (kategória „Featured pictures“, iba voľné licencie CC0 / verejná doména / CC BY / CC BY‑SA, bez NC/ND) podľa tém (krajina, hory, more…). Nepotrebuje kľúč; vyžaduje internet. Vybraná fotka sa zmenší na 1920 px a uloží do obrazovky (funguje potom offline) a pri CC BY(-SA) sa v rohu zobrazuje autor a licencia. Dopyty idú priamo z prehliadača na wikimedia.org. Vyhľadávanie a CORS som overil len na simulovanej odpovedi (z vývojového prostredia nie je prístup na internet) – pozri obmedzenia.
* **Nastavenia widgetu:** vyberte widget a kliknite na modré koliesko priamo na widgete. Zarovnanie, vrstvy, kopírovanie a odstránenie sú v paneli nastavení v sekcii **Usporiadanie** (nad plochou nie je žiadna lišta, aby nezakrývala widgety). Bez vybraného widgetu panel nastavuje pozadie a pomer strán.
* **Roll‑up menu:** kategórie widgetov vľavo a sekcie panelu vpravo (nastavenia, farby, poloha, pozadie…) sa dajú zbaliť; stav sa pamätá.
* **Tvorca skupín:** pri každej triede (alebo widgete) sa dajú nastaviť pravidlá „nesmú byť spolu“ a „musia byť spolu“; po rozdelení možno žiakov presúvať ťahaním (myš, prst) alebo šípkami vľavo/vpravo, porušenie pravidla sa zvýrazní. Ak sa pravidlá nedajú splniť, aplikácia to oznámi (pri väčších skupinách upozorní, že nie sú rovnako veľké).
* **Neprítomní žiaci:** vo widgetoch Náhodný výber a Rozdeľovač skupín je tlačidlo **👥 Prítomní n/m** (a rovnaká sekcia v nastaveniach) s posuvníkmi pre každého žiaka. Vypnutý žiak sa preskočí pri losovaní a delení; zoznam triedy sa nemení a stav platí len pre daný widget (tlačidlo „Všetci prítomní“ ho vymaže).
* **Náhodné číslo:** nový widget – rozsah, počet čísel naraz, voliteľne bez opakovania.
* **Popisky ikon:** pri nabehnutí myšou, pri fokuse klávesnicou aj pri dlhom stlačení prstom sa zobrazí, čo ikona robí.
* **Hry (súťaže pre 1 až 4 hráčov):** tlačidlo **Hry** v doku otvorí ponuku so súťažnými hrami. Každý hráč má na tabuli vlastnú zónu s vlastnými otázkami; správna odpoveď ho posunie, zlá ho na chvíľu zdrží a vyhráva ten, kto prvý dosiahne cieľ. Hry: **Dráha** (zvieratká bežia do cieľa), **Balóny** (každá správna odpoveď jeden balón prasktne), **Naplň nádobu** a **Preťahovanie lanom** (2 hráči, rozhoduje náskok). V paneli vlastností sa nastavuje počet hráčov, mená, predmet (matematika: sčítanie, odčítanie, doplň do 10/20, násobilka, porovnávanie; slovenčina: prvé písmeno, počet slabík, i/í a y/ý), rozsah čísel a koniec hry: buď počet úloh do cieľa, alebo **na čas** (30–120 s; správna odpoveď +2 body, chybná −1 bod, dá sa nastaviť; body nejdú pod 0, vyhráva najviac bodov, pri zhode je remíza). Výhry sa pamätajú. Pravidlá sú v `src/lib/race.ts`, otázky v `src/lib/games.ts` (obe čisté a testované), vzhľad v `src/widgets/games/`. Slovenské slová a delenie na slabiky sú vybrané tak, aby boli jednoznačné; pred nasadením v škole odporúčame skontrolovať obsah učiteľom slovenčiny.
* **Zmenšovanie widgetov:** pod predvolenou veľkosťou sa widget zmenší ako celok (tlačidlá, písmo, medzery aj ikony spolu); pri väčšej veľkosti má viac miesta (`src/lib/uiScale.ts`).
* **Úvodná prehliadka:** raz pre každého používateľa na domovskej stránke a v editore; znova ju spustíte v Nastaveniach.

## Klávesové skratky (editor)

`Ctrl+Z` späť · `Ctrl+Y`/`Ctrl+Shift+Z` znova · `Ctrl+C/X/V` kopírovať/vystrihnúť/vložiť · `Ctrl+D` duplikovať · `Ctrl+A` vybrať všetko · `Ctrl+L` uzamknúť · `Delete` odstrániť (s tlačidlom „Vrátiť“) · šípky posun (Shift = 10) · `[` `]` vrstvy · `P`/`F5`/`F` celá obrazovka.
**Jeden živý režim:** samostatný režim prezentovania neexistuje, tabuľa je vždy živá (widgety sa ovládajú aj presúvajú na mieste). Na celej obrazovke (`F`) sa ovládanie po 3,5 s nečinnosti skryje a vráti sa pohybom myši alebo dotykom. Starý odkaz `#/present/<id>` otvorí rovnakú tabuľu. Pri presúvaní widget zaskakuje k okrajom a stredom ostatných widgetov (pomocné čiary); `Alt` zaskakovanie vypne.

## Účty, synchronizácia a triedy

Učiteľ sa registruje **prezývkou (nick) a heslom** – bez e‑mailu. Po prihlásení na ľubovoľnom zariadení sa jeho plochy automaticky synchronizujú (po každej zmene, pri obnovení pripojenia, pri návrate na kartu a každých 90 s). Bez účtu aplikácia funguje naplno lokálne.

* **Plochy:** nahrávajú sa a sťahujú automaticky. Pri úprave tej istej plochy na dvoch zariadeniach sa nič nestratí – lokálna verzia sa zachová ako kópia „(lokálna verzia)“. Zmazanie sa prenáša medzi zariadeniami.
* **Triedy (zoznamy žiakov):** tlačidlo **Triedy** na domovskej stránke. Triedu (napr. 5.A) vyberiete vo widgetoch *Náhodný výber žiaka* a *Rozdeľovač skupín*; úprava zoznamu sa prejaví vo všetkých widgetoch. Triedy sú uložené lokálne; **na server sa posielajú len po výslovnom zapnutí** voľby „Synchronizovať zoznamy tried“ v účte (predvolene vypnuté). Vidí ich iba vlastník (RLS), nie administrátor ani iní učitelia; dajú sa kedykoľvek zmazať zo servera. Mená žiakov v plochách sa na server neposielajú nikdy – plocha nesie iba odkaz na triedu.
* **Spoločný počítač:** „Odhlásiť a odstrániť dáta z tohto zariadenia“ dokončí synchronizáciu a vymaže lokálne plochy a triedy. Ak sa na zariadení s cudzími lokálnymi dátami prihlási iný učiteľ, dáta sa nenahrajú automaticky – aplikácia sa opýta (pridať do účtu / odstrániť).
* **Heslo sa nedá obnoviť e‑mailom** (účet nemá e‑mail). Zabudnuté heslo vám resetuje administrátor školy v *Správe školy*.

## Backend (Supabase) – nastavenie

Bez konfigurácie sa žiadne cloudové prvky nezobrazujú a knižnica Supabase sa ani nestiahne.

1. Na supabase.com vytvorte (bezplatný) projekt.
2. V *SQL Editor* spustite postupne `supabase/migrations/0001_init.sql`, `0002_class_lists.sql`, `0003_admin.sql` a `0004_class_rules.sql` (pravidlá skupín v cloude; bez nej sa pravidlá synchronizujú len lokálne).
3. *Authentication → Providers → Email*: ponechajte zapnuté, ale **vypnite „Confirm email“** (prezývka nemá skutočný e‑mail, nič sa nikam neposiela).
4. *Project Settings → API*: skopírujte *Project URL* a verejný kľúč *anon*.
   * lokálne: `.env` podľa `.env.example` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`);
   * GitHub Pages: v repozitári *Settings → Secrets and variables → Actions → **Variables*** pridajte `VITE_SUPABASE_URL` a `VITE_SUPABASE_ANON_KEY` a spustite workflow znova. (Anon kľúč je verejný z princípu – dáta chráni RLS. Kľúč `service_role` sem **nikdy** nevkladajte.)
5. Prvého administrátora určíte v SQL: `update public.profiles set role = 'admin' where email = 'prezyvka@teacherscreen.example.com';` (interný e‑mail = prezývka + `@teacherscreen.example.com`). Ďalších spravuje administrátor v aplikácii (`#/admin`).

**Administrátor školy** (stránka *Správa školy*, `#/admin`) môže: vidieť všetky účty s počtom plôch a tried, meniť roly a právo zdieľať, **resetovať heslá** (nastaví dočasné heslo a odhlási používateľa zo všetkých zariadení; učiteľ si ho potom zmení v účte), **zmazať účet** (so všetkými jeho plochami a triedami na serveri; vyžaduje napísať prezývku), **spravovať triedy** ľubovoľného učiteľa (upraviť zoznam, premenovať, zmazať) a prezerať **záznam akcií** (každý reset, zmazanie a zásah do tried sa zapisuje a nedá sa zmeniť). Súkromné plochy učiteľov administrátor nevidí – iba ich počet. Funkcie bežia ako databázové funkcie s kontrolou roly (bez Edge Functions a bez tajných kľúčov vo frontende). Seba samého administrátor zmazať ani resetovať nemôže.

Roly: **návštevník** (bez účtu – plná lokálna funkčnosť), **učiteľ** (vlastné plochy a triedy, kópie školských šablón, zdieľanie podľa oprávnenia), **administrátor školy** (školské šablóny, role a právo zdieľať, predvolené hodnoty).

Bezpečnosť: všetky tabuľky majú RLS. Súkromné plochy vidí iba vlastník (a príjemcovia zdieľania); triedy vlastník a administrátor školy (so záznamom akcií). Zdieľanie s učiteľom (podľa prezývky) má oprávnenie `view`/`edit`; odkazy sú náhodné tokeny s expiráciou 30 dní a dajú sa zrušiť. Politiky a administrátorské funkcie overuje `tests/unit/rls.test.ts` na skutočnej PostgreSQL (PGlite; náhrada pgcrypto je len stub, reálne hashovanie hesiel v Supabase je overené iba manuálne). Klientsku synchronizáciu (registrácia, prihlásenie dvoch zariadení, zmeny, mazanie) overuje `tests/e2e/sync.spec.ts` proti lokálnej náhrade Supabase (`tests/e2e/fake-supabase.mjs`). Požiadavky na server majú 10 s limit a pri výpadku sa zobrazí zrozumiteľná správa; lokálna práca nie je dotknutá.

## Nasadenie

**GitHub Pages (hotové):** workflow `.github/workflows/pages.yml` aplikáciu po každom pushi do `main` otestuje, zostaví a publikuje. Jednorazovo v repozitári zapnite *Settings → Pages → Source: GitHub Actions*. Adresa bude `https://<používateľ>.github.io/Teacherscreen/` (HTTPS, PWA a offline fungujú).

`npm run build` vytvorí statickú aplikáciu v `dist/` (hash routing – netreba prepisovanie URL). Nahrajte ju na ľubovoľný hosting alebo školský server **cez HTTPS** (service worker a inštalácia PWA vyžadujú HTTPS alebo `localhost`).

* **nginx:** `root /var/www/teacherscreen;` + `location / { try_files $uri /index.html; }`. Pre `sw.js` a `index.html` odporúčame `Cache-Control: no-cache`, pre `assets/` dlhú cache.
* **Apache:** skopírujte `dist/` do `DocumentRoot`.
* **Statické hostingy** (GitHub Pages, Netlify, Cloudflare Pages, …): publikujte `dist/`. Pri podadresári funguje predvolená relatívna základná cesta.
* **Rýchle sprístupnenie v škole:** `npm run build && npx vite preview --host 0.0.0.0 --port 8080` a učitelia otvoria `http://<adresa-servera>:8080` (pre inštaláciu PWA a offline režim je potrebné HTTPS, napr. reverzný proxy s certifikátom).

Aktualizácie: po nasadení novej verzie sa učiteľovi zobrazí oznámenie „Aktualizovať“ – aplikácia sa nikdy nereštartuje uprostred hodiny sama.

Offline: po prvom načítaní sa aplikácia aj dáta dajú používať bez internetu. Cloudové funkcie (prihlásenie, školské šablóny, zdieľanie) offline nefungujú a aplikácia to oznámi.

## Stav funkcií

Implementované a otestované: všetkých 31 widgetov vrátane 4 súťažných hier (text, hodiny, časovač, stopky, semafor, náhodný výber, skupiny, bodovacia tabuľa, kocky, obrázok, QR kód, pracovné pokyny, anketa, kreslenie, vizuálny časovač); presun/zmena veľkosti/viacnásobný výber/zarovnanie/vrstvy/zámok/kopírovanie/duplikovanie/obnova odstráneného; späť/znova; automatické ukladanie; viac obrazoviek, zostavy, poradie, kopírovanie widgetov medzi obrazovkami; 10 šablón; export/import JSON a záloha všetkých dát; živá tabuľa bez samostatného prezentovania; sklenený vzhľad; svetlý/tmavý režim; PWA + offline; voliteľný backend (účty, osobné obrazovky, školské šablóny, zdieľanie s učiteľom, zrušiteľné odkazy, administrácia).

Obmedzenia a nedokončené:
* **Hlasovanie z osobných zariadení žiakov nie je implementované.** Widget Anketa je lokálny (hlasy zapisuje učiteľ) a je tak aj označený; samostatný serverový modul by bol ďalšou etapou.
* Backend je overený na úrovni databázy (RLS testy v PGlite) a synchronizácia proti lokálnej náhrade Supabase, **nie však proti živej inštancii Supabase** – po prvom nastavení si prejdite registráciu a synchronizáciu na dvoch zariadeniach. Zdieľanie s učiteľom a odkazy majú iba databázové testy.
* **Fotky z Wikimedia Commons** nemohli byť v tomto prostredí overené proti živému serveru (bez prístupu na internet); testy používajú simulované odpovede. Ak by sa dopyt nepodaril, panel ukáže chybu a ostatné pozadia fungujú ďalej.
* Synchronizujú sa plochy a (voliteľne) triedy; zostavy (poradie plôch) sa medzi zariadeniami nesynchronizujú. Pri súčasnej úprave v dvoch oknách toho istého prehliadača platí „posledný zapísal vyhráva“.
* E2E testy bežia v Chromiu (vrátane emulácie iPadu a 4K); Firefox/Safari neboli v tomto prostredí k dispozícii.
* Škálovanie písma widgetov je v jednotkách virtuálnej plochy; na malých telefónoch je aplikácia použiteľná, ale určená je pre tablety, notebooky a veľké obrazovky.

## Jazyky

Aplikácia je dostupná v slovenčine, angličtine, nemčine, češtine, maďarčine, poľštine a ruštine. Jazyk sa volí v **Nastaveniach → Jazyk** (pri prvom spustení sa použije jazyk prehliadača). Slovenčina je zdrojový jazyk (`src/i18n/sk/`); ostatné preklady (`src/i18n/langs/`) vznikli strojovo a odporúča sa ich kontrola rodeným hovorcom. Test `tests/unit/i18n.test.ts` hlási chýbajúce kľúče aj nesúlad `{premenných}`.
