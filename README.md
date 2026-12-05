# Lagree Tervező – webapp (iPad, iPhone, Mac)

Óratervező Lagree edzőknek, teljesen magyar felülettel. Böngészőben fut, és a kezdőképernyőre téve úgy működik, mint egy app (internet nélkül is). Ingyenes, nem jár le, nincs szükség fizetős fiókra.

- **iPad** (elsősorban erre optimalizálva, álló és fekvő helyzetben), **iPhone 14 és újabb**, **Mac** (Safari, Chrome), Windows is.
- **Apple Pencil**: minden szövegmezőbe kézzel írhatsz (iPadOS Kézírás / Scribble), és a vázlatokon és edzéseken van külön kézírásos jegyzetlap (nyomásérzékeny toll, kiemelő, radír, visszavonás, tenyér-kiszűrés).

## Fülek

**Heti nézet**
- Hétfő–vasárnap órarács (0–24 óra), a hét lapozható (nyilak, „Ma”, Macen a ← → billentyűk is).
- Üres helyre koppintva új edzés jön létre az adott félórára; a „+ Új edzés” gombbal is.
- Edzésenként: megnevezés, helyszín, nap, kezdés és vége (gyorsgombok: 45/50/55/60/90 perc), jegyzet, kézírásos jegyzet, hetente ismétlés (max. 26 hét).
- Az edzésbe betölthető egy mentett óravázlat (a kedvencek elöl). Lila blokk = van vázlat, narancs = még nincs.
- Az edzés nyomva tartva (egérrel simán) áthelyezhető másik napra / időpontra, az alsó széle húzásával a hossza állítható.
- „Heti menü”: napokra bontott lista a hét edzéseiről és a betöltött vázlatok gyakorlataival; kinyomtatható / PDF.
- Másolás a következő hétre, törlés.

**Óravázlataim**
- Mentett vázlatok, csillaggal kedvencnek jelölhetők, „Kedvencek” szűrő, keresés, rendezés.
- Szerkesztő: gyakorlatok hozzáadása a könyvtárból (több egyszerre, a kiválasztás sorrendjében), sorrend húzással, idő 15 mp-es lépésekben, megjegyzés gyakorlatonként, kezdési időpontok, teljes idő, megoszlás kategóriánként, jegyzet, kézírásos jegyzet, hogy mely edzésekbe van beosztva.
- Másolat, törlés, nyomtatás / PDF.

**Gyakorlatok**
- 205 Lagree gyakorlat 8 kategóriában, ékezet nélkül is működő keresés (név, magyar név, izom, variáció).
- Szűrés kategóriára, szintre (alap / közép / haladó) és a gépen elfoglalt helyre.
- Részletek: leírás, kiinduló helyzet, rugó, célzott izmok, variációk; egy gombbal vázlathoz adható.

**Beállítások**
- Biztonsági mentés fájlba és visszaállítás (hozzáadás vagy teljes csere) – így vihető át az adat iPadről Macre és vissza.
- Ujjal rajzolás be/ki, az órarács kezdő órája, tárhely, adatok törlése.

## Adatok

Minden adat helyben, az adott eszköz böngészőjében tárolódik (IndexedDB). Eszközök között nincs automatikus szinkron: a Beállítások → *Mentés fájlba* / *Visszaállítás fájlból* gombokkal vihető át. iPaden és iPhone-on tedd a kezdőképernyőre, mert így a Safari nem törli az adatokat hosszabb kihagyás után sem.

## Közzététel ingyen

Az app sima statikus fájlokból áll (nincs szerver, nincs fordítás). A mappa tartalmát kell feltölteni egy ingyenes tárhelyre:

**A) Netlify Drop (a leggyorsabb, kb. 2 perc)**
1. Csomagold ki a `lagree-web.zip`-et.
2. Nyisd meg a https://app.netlify.com/drop oldalt, és húzd rá a kicsomagolt `lagree-web` mappát.
3. Regisztrálj ingyen (e-mail vagy Google), és „Claim”-eld az oldalt, különben egy óra múlva törlődik. A webcímet a Site settings alatt átnevezheted (pl. `lagree-tervezo.netlify.app`).
4. Frissítéskor ugyanitt a *Deploys* fülön húzd rá az új mappát.

**B) GitHub Pages (ha később automatikusan szeretnéd kapni a frissítéseket)**
1. Ingyenes GitHub-fiók, új **Public** repó (pl. `lagree-tervezo`).
2. *Add file → Upload files*: húzd be a kicsomagolt mappa **tartalmát** (az `index.html` legyen a gyökérben), Commit.
3. *Settings → Pages → Deploy from a branch → main / (root) → Save*. Pár perc múlva elérhető: `https://<felhasználónév>.github.io/lagree-tervezo/`.

Utána iPaden / iPhone-on Safariban: Megosztás → *Főképernyőhöz adás*. Macen Safariban: Fájl → *Hozzáadás a Dockhoz* (vagy Chrome-ban a címsor telepítés ikonja).

Helyben kipróbálni egy egyszerű webszerverrel lehet (a fájl dupla kattintással nem működik, mert a böngésző letiltja a modulokat `file://` alól), pl. `npx serve lagree-web`.

## Szerkezet

```
index.html, manifest.webmanifest, sw.js   – app váz, telepíthetőség, offline gyorsítótár
css/app.css                                – megjelenés (világos / sötét mód, iPad / iPhone / Mac elrendezés)
js/app.js                                  – fülek, útvonalak
js/store.js                                – helyi adattárolás, mentés / visszaállítás
js/exercises.js                            – gyakorlat-adatbázis betöltése, keresés
js/ink.js                                  – kézírásos jegyzetlap (Apple Pencil)
js/print.js                                – nyomtatás / PDF
js/views/…                                 – heti nézet, edzés-szerkesztő, vázlatok, gyakorlatok, beállítások
data/exercises.json                        – a beépített gyakorlatok (ugyanaz, mint az iOS-appban)
```

Új verzió kiadásakor a `sw.js` elején a `VERSION` értékét növelni kell, hogy a telepített appok is frissüljenek (a következő megnyitáskor töltődik be az új verzió).
