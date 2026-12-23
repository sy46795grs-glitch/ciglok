/* Ciglok, fertige Seite: Sprache, Öffnungsstatus, Höhepunkt und Ton. Ohne dieses Skript bleibt die Seite vollständig lesbar. */
(function () {
  'use strict';
  /* ---------- Rechnen (ohne Browser prüfbar: bau/r2-seite/pruef/test.js) ---------- */
  /* Satz für die Anzeige: Zahl und Einheit sowie „Çiğ Köfte“ bleiben zusammen, der gerade Apostroph zwischen Buchstaben wird der richtige. Die Daten in texte.js bleiben, wie sie sind. */
  const nb = s => String(s).replace(/(\d) (€|g|Uhr|am|pm)(?![\p{L}\d])/gu, '$1\u00a0$2').replace(/(çiğ) (köfte)/giu, '$1\u00a0$2').replace(/([\p{L}\d])'(?=\p{L})/gu, '$1’');
  /* Wer sagt es? Die Quelle steht im Fuß, nicht in der Karte: „Laut coolibri.“ fällt in der Anzeige weg */
  const ohneQuelle = s => s.replace(/^[^.]*coolibri[^.]*\.\s*/i, '');
  /* Sprache: ?l=tr vor #tr vor der gemerkten vor der des Browsers; Großschreibung egal, Unbekanntes zählt nicht, am Ende Englisch */
  const SPRACHEN = ['de', 'tr', 'en'];
  function sprachwahl(suche, anker, gemerkt, browser) {
    for (const w of [new URLSearchParams(suche || '').get('l'), (anker || '').replace(/^#/, ''), gemerkt, ...[].concat(browser || 'de').map(x => String(x).slice(0, 2))]) { const s = String(w || '').toLowerCase(); if (SPRACHEN.indexOf(s) >= 0) return s; }
    return 'en';
  }
  /* Zitate in der Sprache des Gastes zuerst, sonst bleibt die Reihenfolge */
  const zitatfolge = (Z, s) => Z.filter(q => q.lang === s).concat(Z.filter(q => q.lang !== s));
  /* Nachlauf nach der Zeit statt nach der Zahl der Bilder: gleich zäh bei 30, 60 und 120 Bildern je Sekunde */
  const nachlauf = (ist, ziel, dt, zug) => ist + (ziel - ist) * (1 - Math.exp(-dt * zug));
  /* Wo ein Punkt des Fotos (Anteil 0 bis 1) auf der Fläche liegt, wenn das Bild sie wie object-fit: cover füllt */
  function punktImBild(f, bb, bh, lx, ly, px, py) { const s = Math.max(f.width / bb, f.height / bh), w = bb * s, h = bh * s; return [f.left + (f.width - w) * lx + w * px, f.top + (f.height - h) * ly + h * py]; }
  if (typeof module === 'object' && module.exports) { module.exports = { nb, ohneQuelle, sprachwahl, zitatfolge, nachlauf, punktImBild }; return; }

  const C = window.CIGLOK, $ = i => document.getElementById(i), alle = (s, w) => [...(w || document).querySelectorAll(s)];
  if (!C) { document.documentElement.classList.remove('js'); return; }   /* ohne texte.js bleibt die deutsche Seite stehen, ohne tote Knöpfe */
  const g01 = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  let sprache = 'de';

  function status() {
    const T = C.T[sprache], am = d => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', month: 'numeric', day: 'numeric', hour: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(p => [p.type, p.value])), teil = am(new Date());
    /* An Weihnachten und zum Jahreswechsel sagt die Seite nie „geöffnet“, solange die Zeiten dafür nicht feststehen; am Abend davor gilt das schon für „morgen“ */
    const h = +teil.hour, tag = h < 21 ? teil : am(new Date(Date.now() + 864e5)), fest = ['24.12', '25.12', '26.12', '31.12', '1.1'].includes(+tag.day + '.' + +tag.month), satz = nb(fest ? T.fest : h < 10 ? T.before : h < 21 ? T.open : T.after);
    alle('.status').forEach(s => { s.hidden = false; s.classList.toggle('auf', !fest && h >= 10 && h < 21); s.lastElementChild.textContent = satz; });
  }
  /* Der Tonknopf heißt für Vorleser und Sprachsteuerung genau so, wie er beschriftet ist (kein aria-label). Die Beschriftung nennt die Handlung, deshalb kein aria-pressed: Zustand und Name zugleich zu wechseln, hieße „Ton ausschalten, gedrückt“. aus: tonAn, an: tonAus; klingt gut eine Sekunde lang nichts, weil das nötige Stück fehlt: tonLaedt */
  let tonLeer = false;
  function tonText() { const T = C.T[sprache], e = $('tonT'), s = $('ton').dataset.an !== 'true' ? T.tonAn : tonLeer ? T.tonLaedt : T.tonAus; if (e.textContent !== s) e.textContent = s; }
  const zeichen = { de: ['„', '“'], en: ['“', '”'], tr: ['“', '”'] };
  function setze(s) {
    sprache = s; const T = C.T[s]; document.documentElement.lang = s; document.title = nb(T.title);
    alle('[data-t]').forEach(e => { e.innerHTML = nb(T[e.dataset.t]); });
    alle('[data-alt]').forEach(e => { e.alt = T[e.dataset.alt]; });
    alle('[data-label]').forEach(e => { e.setAttribute('aria-label', T[e.dataset.label]); });
    alle('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === s));
    for (const m of C.MENU) {
      const z = document.querySelector('[data-m="' + m.id + '"]'), [n, k] = T.menu[m.id];
      z.querySelector('b').textContent = nb(n); z.querySelector('.name small').textContent = nb(k);
      if (m.p) z.querySelector('.preis').textContent = nb(m.p);
      if (m.v) m.v.forEach(([g, p]) => { const l = z.querySelector('[data-g="' + g + '"]'); l.firstElementChild.textContent = T.sizes[g]; l.lastElementChild.textContent = nb(p); });
    }
    alle('div', $('hinweise')).forEach((d, i) => { d.children[0].textContent = T.facts[i][0]; d.children[1].textContent = ohneQuelle(T.facts[i][1]); });
    const Z = zitatfolge(C.QUOTES, s);
    alle('blockquote', $('zitate')).forEach((b, i) => { const q = Z[i], [a, z] = zeichen[q.lang]; b.children[0].lang = q.lang; b.children[0].textContent = a + nb(q.t) + z; b.children[1].textContent = q.lang === s ? '' : nb(q[s] || ''); b.children[2].textContent = T.cite + ', ' + q.y; });
    tonText();
    status();
  }
  /* Wer über einen Sprachlink kam und umschaltet, behält beim Neuladen seine Wahl: Die Sprache kommt aus der Adresse heraus */
  const linkWeg = () => { try { const u = new URL(location.href); u.searchParams.delete('l'); if (SPRACHEN.indexOf(u.hash.slice(1).toLowerCase()) >= 0) u.hash = ''; if (u.href !== location.href) history.replaceState(history.state, '', u.href.replace(/#$/, '')); } catch (e) { /* ohne Verlauf bleibt die Adresse */ } };
  alle('[data-lang]').forEach(b => b.addEventListener('click', () => { setze(b.dataset.lang); linkWeg(); try { localStorage.setItem('ciglok-sprache', b.dataset.lang); } catch (e) { /* ohne Speicher nur für diesen Besuch */ } }));
  let wahl = null; try { wahl = localStorage.getItem('ciglok-sprache'); } catch (e) { /* gesperrt */ }
  setze(sprachwahl(location.search, location.hash, wahl, navigator.languages && navigator.languages.length ? navigator.languages : navigator.language));
  addEventListener('hashchange', () => { const s = location.hash.slice(1).toLowerCase(); if (SPRACHEN.indexOf(s) >= 0) setze(s); });   /* alte Sprachlinks: #de, #tr, #en */
  setInterval(status, 30000);

  /* Höhepunkt: Der Finger führt die Tropfen, die Flüssigkeit folgt zäh. Lädt erst, wenn man sich nähert, und ruht, wenn er nicht zu sehen ist. */
  const hp = $('hoehepunkt'), buehne = $('buehne'), cv = $('szene'), auftakt = $('auftakt'), ankunft = $('ankunft'), Q = new URLSearchParams(location.search);
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)'), spart = navigator.connection && navigator.connection.saveData;
  let S = null, laedt = false, sichtbar = false, nahe = false, lauf = 0, ist = -1, uhrzeit = 0, vor = 0, stufe = 1, mittel = 6, ruhe = 0, breitGeladen = false, zeitlos = false, fehler = 0;
  /* Ändert ein Teil seine Höhe, während man darin oder darunter liest, bleibt der Blick, wo er war */
  const haltePlatz = (teil, tu) => { const r = teil.getBoundingClientRect(); tu(); const n = teil.getBoundingClientRect(); if (r.bottom <= 0) scrollBy(0, n.bottom - r.bottom); else if (r.top < 0) scrollBy(0, n.top); else if (r.top < innerHeight * .5 && n.top !== r.top) scrollBy(0, n.top - r.top); };
  const still = () => { if (S && S.ende) S.ende(); S = null; cancelAnimationFrame(lauf); lauf = 0; ist = -1; haltePlatz(hp, () => hp.classList.remove('live', 'da')); auftakt.style.cssText = ankunft.style.cssText = ''; };
  const weg = () => { const r = hp.getBoundingClientRect(); return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - buehne.clientHeight))); };
  function groesse() {
    const b = buehne.clientWidth, h = buehne.clientHeight, d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(1.5e6 / (b * h))) * stufe, B = Math.round(b * d), H = Math.round(h * d);
    if (cv.width !== B || cv.height !== H) { cv.width = B; cv.height = H; }
  }
  function bild(n) {
    lauf = 0; if (!S || !sichtbar || document.hidden) return;
    const roh = n - vor, dt = Math.min(.05, roh / 1000), ziel = S.film(weg()); vor = n;
    ist = ist < 0 ? ziel : nachlauf(ist, ziel, dt, 8); uhrzeit += dt * S.takt(ist);
    /* Auflösung nach der Zeit, die das Zeichnen selbst braucht: Ein iPhone im Stromsparmodus zeigt nur 30 Bilder je Sekunde, das ist kein Grund für ein gröberes Bild */
    const anfang = performance.now(); S.zeichne(ist, uhrzeit); worte(ist); const dauer = performance.now() - anfang;
    mittel += (Math.min(60, dauer) - mittel) * .08; if (++ruhe > 40) { if (mittel > 13 && stufe > .5) { stufe = Math.max(.5, stufe * .85); ruhe = 0; groesse(); } else if (mittel < 7 && stufe < 1 && ruhe > 400) { stufe = Math.min(1, stufe * 1.08); ruhe = 0; groesse(); } }
    lauf = requestAnimationFrame(bild);
  }
  function worte(t) {
    const a = 1 - S.g(.45, 1.05, t), b = S.g(S.zeiten.TL + .1, S.zeiten.TL + 1, t);
    auftakt.style.opacity = a; auftakt.style.transform = 'translateY(' + (-14 * (1 - a)) + 'px)'; ankunft.style.opacity = b; ankunft.style.transform = 'translateY(' + 14 * (1 - b) + 'px)';
  }
  const los = () => { if (S && sichtbar && !lauf && !document.hidden) { vor = performance.now(); lauf = requestAnimationFrame(bild); } };
  const breitJetzt = () => buehne.clientWidth / Math.max(1, buehne.clientHeight) >= 1.3;
  const skript = (datei, da) => da() ? Promise.resolve() : new Promise((r, x) => { const s = document.createElement('script'); s.src = datei; s.onload = r; s.onerror = () => { s.remove(); x(Object.assign(new Error('Lädt nicht: ' + datei), { laden: true })); }; document.head.append(s); });
  async function hole() {
    if (laedt || S || zeitlos) return; laedt = true; let spaet = false, uhr = 0;
    try {
      const frist = new Promise((r, x) => { uhr = setTimeout(() => { spaet = true; x(new Error('Folge: zu langsam')); }, 8000); });
      const bauen = async () => {
        await skript('folge.js', () => window.CiglokSzene);
        const farbe = getComputedStyle(document.documentElement).getPropertyValue('--ciglok').match(/[0-9a-f]{2}/gi).map(x => parseInt(x, 16));
        const szene = ort => { const vorher = window.CIGLOK_FOLGE; if (ort) window.CIGLOK_FOLGE = ort; try { return window.CiglokSzene(cv, farbe); } finally { window.CIGLOK_FOLGE = vorher; } };
        groesse(); breitGeladen = breitJetzt(); const neu = await (breitGeladen ? szene('folge-breit/').catch(() => szene()) : szene());
        if (spaet || !hp.classList.contains('live')) { neu.ende(); return null; } return neu;
      };
      /* Kommt acht Sekunden lang kein Bild, steht statt einer schwarzen Bühne die ruhige Fassung da */
      const neu = await Promise.race([bauen(), frist]); if (!neu) return; S = neu; hp.classList.add('da'); if (!nahe && S.schlafe) S.schlafe();
      window.CIGLOK_BILD = (t, z) => { S.zeichne(t, z === undefined ? t : z); worte(t); }; if (sichtbar && ist < 0) worte(S.film(weg())); los();
    } catch (e) { zeitlos = true; fehler++; still(); if (Q.has('neu')) console.error('Szene', e); } finally { clearTimeout(uhr); laedt = false; }
    passt();   /* während des Ladens gedreht? Dann gleich die richtige Folge */
  }
  /* Das Handy wurde gedreht: Hochkant und quer haben je eine eigene Bildfolge */
  let drehung = 0;
  const passt = () => { if (S && breitJetzt() !== breitGeladen) { S.ende(); S = null; cancelAnimationFrame(lauf); lauf = 0; hole(); } };
  const gedreht = () => { groesse(); clearTimeout(drehung); drehung = setTimeout(passt, 300); };
  /* In einem eingebetteten Fenster wirkt der Abstand rootMargin nur, wenn die Wurzel ausdrücklich genannt ist: sonst lädt dort nichts voraus und das Weben startet nie */
  const wurzel = window.self !== window.top ? document : null;
  if (window.IntersectionObserver) {
    const bereit = () => hp.classList.contains('live'), an = () => { if (!ruhig.matches && !zeitlos) hp.classList.add('live'); }; an(); let vorne = false, hoch = false, stand = scrollY;
    /* Wer mit „Preise“ darüber hinwegspringt, lädt ihn nicht mit: erst, wenn er noch vor einem liegt oder man zurückscrollt */
    const holen = () => { if (vorne && bereit() && (hoch || hp.getBoundingClientRect().bottom > 0)) hole(); };
    addEventListener('scroll', () => { const d = scrollY - stand; stand = scrollY; if (d) hoch = d < 0; if (hoch && vorne && !S && !laedt) holen(); }, { passive: true });
    new IntersectionObserver(e => { vorne = e[e.length - 1].isIntersecting; holen(); }, { root: wurzel, rootMargin: '160% 0px' }).observe(hp);
    /* in der Nähe laden und entpacken, weiter weg Speicher freigeben */
    new IntersectionObserver(e => { nahe = e[e.length - 1].isIntersecting; if (S && S.schlafe) { if (nahe) S.wecke(); else S.schlafe(); } }, { root: wurzel, rootMargin: '60% 0px' }).observe(hp);
    new IntersectionObserver(e => { sichtbar = e[e.length - 1].isIntersecting; los(); }).observe(hp);
    /* Ein Funkloch schaltet die Szene nicht für den ganzen Besuch ab: Ist sie nicht im Bild, wird sie bis zu dreimal neu geholt, sofort wieder bei neuem Netz */
    const nochmal = () => { if (!zeitlos || laedt || ruhig.matches || fehler > 3) return; const r = hp.getBoundingClientRect(); if (r.top < innerHeight * 1.05 && r.bottom > 0) return; zeitlos = false; haltePlatz(hp, an); holen(); };
    let pause = 0; addEventListener('scroll', () => { const n = performance.now(); if (zeitlos && n - pause > 4000) { pause = n; nochmal(); } }, { passive: true }); addEventListener('online', () => { fehler = 0; nochmal(); });
    document.addEventListener('visibilitychange', los); addEventListener('resize', gedreht);
    ruhig.addEventListener('change', () => { if (ruhig.matches) still(); else { haltePlatz(hp, an); holen(); } });
  }

  /* Von Urfa nach İzmir: Der Finger webt. Ohne WebGL oder mit ruhiger Einstellung bleibt der Kelim-Streifen zwischen zwei Bildern.
     Ebenso bei langsamem Netz: Ist das Weben nicht fertig, wenn die Bahn gleich ins Bild kommt, gilt für diesen Durchgang die ruhige Fassung. Ein späteres Fertigwerden ändert unter den Augen nichts mehr; gewebt wird wieder, sobald alles davon unter dem Bildschirm liegt. */
  const bahn = $('bahn'), web = $('weben'), wort = bahn.querySelector('figcaption'); let W = null, webFertig = null, webTot = false, webLauf = 0, webIst = -1, webDa = false, webNah = false, webZeit = 0, webImBild = false, webLaedt = false, webMal = 0, webUhr = 0;
  const ruhebild = bahn, webt = () => document.body.classList.contains('webt'), webWort = p => { const s = g01(.80, .97, p); wort.style.opacity = s; wort.style.transform = 'translateY(' + 14 * (1 - s) + 'px)'; };
  /* Am Handy steht das Bild von Urfa schon im Übergang (seite.css, „Ein Bild“): Dort wird erst gewebt, wenn Moschee und Wasser ganz zu sehen waren */
  const einBild = matchMedia('(max-width: 59.99rem) and (min-height: 30.01rem)');
  const breit = matchMedia('(min-width: 60rem), (max-height: 30rem) and (orientation: landscape)');
  const nahtlos = () => einBild.matches || breit.matches;   /* quer und am Computer genauso: die Leinwand liegt genau auf dem unteren Teil des Bildes */
  const webWeg = () => { const r = bahn.getBoundingClientRect(), h = innerHeight, ab = nahtlos() ? -h * .16 : h * .25; return Math.min(1, Math.max(0, (ab - r.top) / Math.max(1, r.height - h * 1.2 + ab))); };
  const urfaBild = () => { const b = document.querySelector('img[data-alt="altG"]'); return b && b.currentSrc; };   /* dasselbe Bild wie auf der Seite, sonst lädt Urfa doppelt */
  const webAus = () => { W = null; cancelAnimationFrame(webLauf); webLauf = 0; webIst = -1; haltePlatz(bahn, () => document.body.classList.remove('webt')); wort.style.cssText = ''; };
  function webBild(n) {
    webLauf = 0; if (!W || !webDa || document.hidden) return; const z = webWeg(); const dt = Math.min(.05, Math.max(.001, (n - webZeit) / 1000)); webZeit = n; webIst = webIst < 0 ? z : nachlauf(webIst, z, dt, 15); if (Math.abs(z - webIst) < .0004) webIst = z;
    W(webIst); webWort(webIst); if (webIst !== z) webLauf = requestAnimationFrame(webBild);
  }
  const webLos = () => { if (W && webDa && !webLauf) { webZeit = performance.now(); webLauf = requestAnimationFrame(webBild); } };
  const webNimm = () => { if (W || !webFertig || !webt()) return; W = webFertig; W(webWeg()); webWort(webWeg()); webLos(); };
  function webAn() { if (ruhig.matches || webTot) return; document.body.classList.add('webt'); if (webFertig) webNimm(); else { wort.style.opacity = 1; if (webNah) webHole(); } }   /* bis es fertig ist, steht der Name über dem Bild */
  const webWieder = () => { if (webFertig && !webt() && !webImBild && ruhebild.getBoundingClientRect().top > innerHeight) webAn(); };
  async function webHole() {
    if (webLaedt || webTot || ruhig.matches) return; if (webFertig) return webNimm(); webLaedt = true; clearTimeout(webUhr);
    try {
      await skript('weben.js', () => window.CiglokWeben);
      const gross = breit.matches; const male = await window.CiglokWeben(web, { urfa: urfaBild() || (gross ? 'img/urfa-goel-breit-1280.webp' : 'img/urfa-goel-780.webp'), izmir: bahn.querySelector('img').currentSrc || (gross ? 'img/izmir-1433.webp' : 'img/izmir-720.webp'), kelim: 'img/kelim-weg-864.webp', lageU: gross ? [.84, 1] : [.5, einBild.matches ? 1 : .8], lageI: gross ? [.5, .73] : [.72, .6], nahtlos: nahtlos(), feld: () => { const a = web.getBoundingClientRect(), b = bahn.querySelector('img').getBoundingClientRect(); return [b.left - a.left, b.width]; } });
      webFertig = male; webMal = 0; window.CIGLOK_WEB = p => { male(p); wort.style.opacity = g01(.80, .97, p); };
      if (!webt()) webWieder(); else if (webImBild) webAus(); else webNimm();
    } catch (e) {   /* lädt nur gerade nicht: bald wieder versuchen; kein WebGL: für diesen Besuch aus */
      if (e && e.laden) webUhr = setTimeout(() => { if (webNah) webHole(); }, Math.min(15000, 1000 * Math.pow(2, webMal++))); else { webTot = true; webAus(); }
      if (Q.has('neu')) console.error('Weben', e);
    } finally { webLaedt = false; }
  }
  if (!spart && window.WebGL2RenderingContext && window.IntersectionObserver) {
    webAn();
    new IntersectionObserver(e => { webNah = e[e.length - 1].isIntersecting; if (webNah) webHole(); }, { root: wurzel, rootMargin: '160% 0px' }).observe(bahn);
    new IntersectionObserver(e => { webImBild = e[e.length - 1].isIntersecting; if (webImBild && webt() && !W) webAus(); }, { root: wurzel, rootMargin: '25% 0px' }).observe(bahn);
    addEventListener('scroll', webWieder, { passive: true }); addEventListener('online', () => { webMal = 0; if (webNah) webHole(); });
    new IntersectionObserver(e => { webDa = e[e.length - 1].isIntersecting; webLos(); }, { root: wurzel, rootMargin: '10% 0px' }).observe(bahn);
    addEventListener('scroll', webLos, { passive: true }); addEventListener('resize', webLos); web.addEventListener('webglcontextlost', () => { webTot = true; webAus(); }); ruhig.addEventListener('change', () => { if (ruhig.matches) webAus(); else haltePlatz(bahn, webAn); });
  }
  /* Lokma-Film: lädt erst in der Nähe, läuft nur im Bild; mit ruhiger Einstellung oder Datensparen bleibt das Standbild */
  const film = $('lokmafilm');
  if (window.IntersectionObserver && !spart) {
    let imBild = false; const spiel = () => { if (imBild && !ruhig.matches && !document.hidden) { const p = film.play(); if (p) p.catch(() => {}); } else film.pause(); };
    new IntersectionObserver(e => { if (e[e.length - 1].isIntersecting && !ruhig.matches) film.preload = 'auto'; }, { root: wurzel, rootMargin: '120% 0px' }).observe(film);
    new IntersectionObserver(e => { imBild = e[e.length - 1].isIntersecting; spiel(); }).observe(film); ruhig.addEventListener('change', spiel); document.addEventListener('visibilitychange', spiel);
  }
  /* Die Kelims von Karte und Fuß laden erst, wenn man sich nähert */
  const stoffe = alle('.karte, .fuss');
  if (window.IntersectionObserver) { const io = new IntersectionObserver(e => e.forEach(x => { if (x.isIntersecting) { x.target.classList.add('nah'); io.unobserve(x.target); } }), { root: wurzel, rootMargin: '120% 0px' }); stoffe.forEach(t => io.observe(t)); } else stoffe.forEach(t => t.classList.add('nah'));

  if (location.hash) { const z = document.querySelector(CSS.escape ? '#' + CSS.escape(location.hash.slice(1)) : location.hash); if (z) z.scrollIntoView(); }

  /* Kopfknöpfe weichen beim Lesen aus und kommen beim Zurückscrollen wieder; mit der Tastatur sind sie immer da, und solange Ton läuft, bleibt der Schalter dafür in Sicht */
  const kopf = $('kopf'), abText = $('karte'); let letzte = scrollY, sammel = 0;
  const kopfArt = () => { const b = hp.getBoundingClientRect(); kopf.classList.toggle('schmal', hp.classList.contains('live') && b.top < innerHeight * .4 && b.bottom > innerHeight * .5); kopf.classList.toggle('dicht', abText.getBoundingClientRect().top < 140); };
  addEventListener('scroll', kopfArt, { passive: true }); addEventListener('resize', kopfArt); kopfArt();
  /* Titel und Text weich ausblenden, bevor sie hinter die Knöpfe laufen; ist der Kopf weggeschoben, bleibt alles stehen */
  const taucher = [...document.querySelectorAll('.stadt figcaption, .stadt .satz, .sirup div, .sag, .ankunft')];
  const tauche = () => { const u = kopf.getBoundingClientRect().bottom; for (const e of taucher) { const r = e.getBoundingClientRect(), da = u > 0 && r.top < u && r.bottom > 0; e.classList.toggle('taucht', da); if (da) { const rest = (e.lastElementChild || e).getBoundingClientRect().bottom - u; e.style.setProperty('--weg', Math.round(u - r.top + Math.max(0, Math.min(1, (60 - rest) / 30) * rest)) + 'px'); } } };   /* die letzte Zeile blendet ganz aus, bevor sie den Kopf erreicht: sonst bleiben halbe Buchstaben unter den Knöpfen stehen (rest: so viel Text steht noch unter dem Kopf) */
  addEventListener('scroll', () => { const d = scrollY - letzte; letzte = scrollY; sammel = d * sammel < 0 ? d : sammel + d; if (scrollY < 80 || sammel < -30) kopf.classList.remove('weg-da'); else if (sammel > 40 && !kopf.matches(':focus-within') && $('ton').dataset.an !== 'true') kopf.classList.add('weg-da'); }, { passive: true });
  kopf.addEventListener('focusin', () => kopf.classList.remove('weg-da'));
  /* Adresse und Zeiten: jede Zeile verblasst als Ganzes, bevor sie den Kopf erreicht; so steht am Seitenende nie eine halbe Zeile unter den Knöpfen */
  const zeilen = [...document.querySelectorAll('.besuch h2, .besuch h3, .besuch p, .besuch .z')].filter(e => !e.querySelector('.z'));
  const blende = () => { const u = kopf.getBoundingClientRect().bottom; for (const e of zeilen) e.style.opacity = u > 0 ? Math.max(0, Math.min(1, (e.getBoundingClientRect().top - u + 6) / 12)).toFixed(2) : ''; };
  addEventListener('scroll', blende, { passive: true }); addEventListener('resize', blende); kopf.addEventListener('transitionend', blende); blende();
  addEventListener('scroll', tauche, { passive: true }); addEventListener('resize', tauche); kopf.addEventListener('transitionend', tauche); tauche();   /* erst nach dem Wegschieben des Kopfs: in der ruhigen Fassung kommt kein transitionend */

  /* Der rote Faden: Der Tropfen hängt am Anfang an der Soße der Çiğ Köfte, löst sich beim ersten Wischen und läuft dann am Rand mit, rot in Urfa, golden in İzmir, kupfern danach, und landet auf „Route planen“. Hinter ihm bleibt nur ein kurzer, auslaufender Schweif, damit keine Linie irgendwo im Leeren hängt. Am Höhepunkt sind die echten Tropfen dran. */
  const SOSSE = [.6534, .738], SCHWEIF = 96;   /* Spitze der Soße im Foto (teller), Anteil von Breite und Höhe; längster Schweif in Bildpunkten */
  const stelle = (b, p) => { const l = (getComputedStyle(b).objectPosition || '50% 50%').split(' ').map(v => (parseFloat(v) || 0) / 100); return punktImBild(b.getBoundingClientRect(), +b.getAttribute('width'), +b.getAttribute('height'), l[0], l[1], p[0], p[1]); };
  let fadenDa = false;
  function faden() {
    if (ruhig.matches || fadenDa) return; fadenDa = true;
    const f = document.createElement('div'); f.className = 'faden'; f.setAttribute('aria-hidden', 'true'); f.innerHTML = '<i></i><svg viewBox="-10 -23 20 34"><path d="M0-23C3.5-13 10-7.5 10 0A10 10 0 0 1-10 0C-10-7.5-3.5-13 0-23Z"/><defs><radialGradient id="tr-rand" cx=".5" cy=".64" r=".52" gradientTransform="translate(.5 .5) scale(1 1) translate(-.5 -.5)"><stop offset=".45" stop-opacity="0"/><stop offset=".82" stop-opacity=".34"/><stop offset="1" stop-opacity=".72"/></radialGradient><linearGradient id="tr-oben" x1="0" y1="0" x2="0" y2="1"><stop offset=".1" stop-opacity=".5"/><stop offset=".62" stop-opacity=".12"/><stop offset=".8" stop-opacity="0"/></linearGradient><radialGradient id="tr-licht" cx=".56" cy=".83" r=".3"><stop offset="0" stop-color="#ffb08a" stop-opacity=".8"/><stop offset=".55" stop-color="#ff6a3c" stop-opacity=".3"/><stop offset="1" stop-color="#ff5a2c" stop-opacity="0"/></radialGradient></defs><g class="tiefe"><path fill="url(#tr-oben)" d="M0-23C3.5-13 10-7.5 10 0A10 10 0 0 1-10 0C-10-7.5-3.5-13 0-23Z"/><path fill="url(#tr-rand)" d="M0-23C3.5-13 10-7.5 10 0A10 10 0 0 1-10 0C-10-7.5-3.5-13 0-23Z"/><path fill="url(#tr-licht)" d="M0-23C3.5-13 10-7.5 10 0A10 10 0 0 1-10 0C-10-7.5-3.5-13 0-23Z"/><path class="kante" d="M7.9 2.4C7.2 5.6 4.6 7.9 1.6 8.5"/><path class="blitz" d="M-4.9-3.6C-4.4-6.4-3-8.7-1.9-10.6"/><circle class="blitz-p" cx="-5" cy="-.6" r=".62"/></g><path class="glanz" d="M-5.6-2.5C-5.2-6-3.4-8.6-2-10.6C-1.6-7.6-3.4-4.4-3.6-1.2C-3.8.6-5.8.2-5.6-2.5Z"/></svg>'; document.body.append(f);
    const strich = f.firstChild, tropfen = f.lastChild, teile = alle('[data-tropfen]'), route = document.querySelector('.leiste a:last-child'), koefte = document.querySelector('.koefte'); let y = 0, tempo = 0, zeit = 0, laeuft = 0;
    const malen = n => {
      const dt = Math.min(.05, (n - zeit) / 1000 || .016); zeit = n;
      const h = innerHeight, p = Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - h)), r = route.getBoundingClientRect(), oben = 64, seitlich = r.width < innerWidth * .25, eng = seitlich && h < 480, unten = eng ? h - 24 : r.top - (seitlich ? 2 : 4),   /* stehen die Knöpfe als Spalte am Rand, endet der Weg über ihnen und führt nie hindurch */
         ziel = oben + (unten - oben) * Math.min(1, p / .992), alt = y;
      y = y ? nachlauf(y, ziel, dt, 9) : ziel; tempo += ((y - alt) / dt - tempo) * .2;
      const land = g01(.976, .992, p), los = g01(.02, .8, scrollY / h), x = ((eng ? r.left - 14 : seitlich ? r.left + r.width / 2 : r.right - 13) - f.offsetLeft) * land, lang = 1 + Math.min(.7, Math.abs(tempo) / 900), da = teile.filter(t => t.getBoundingClientRect().top < h * .6).pop() || teile[0], b = hp.getBoundingClientRect();
      const schweif = Math.max(0, Math.min(SCHWEIF, y - oben - 10));
      f.dataset.farbe = da.id === 'izmir' && W && webWeg() < .5 ? 'rot' : da.dataset.tropfen; f.classList.toggle('weg-da', hp.classList.contains('live') && b.top < h * .5 && b.bottom > h * .6); route.classList.toggle('getroffen', p > .991);
      let tx = x, ty = y + (seitlich ? ((eng ? r.top + r.height / 2 + 4 : r.top - 2) - y) * land : 0), gr = 1;
      if (los < 1) { const s = stelle(koefte, SOSSE); tx = (s[0] - f.offsetLeft) * (1 - los); ty = (s[1] + 34) * (1 - los) + y * los + h * .24 * Math.sin(Math.PI * los); gr = 1 + 1.1 * (1 - los); }
      tropfen.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + (gr / Math.sqrt(lang)) + ',' + gr * lang + ')'; strich.style.transform = 'translateY(' + (y - 10 - schweif) + 'px) scaleY(' + schweif / 100 + ')'; strich.style.opacity = (1 - land) * g01(.8, 1, los);
      laeuft = Math.abs(ziel - y) > .3 || Math.abs(tempo) > 4 ? requestAnimationFrame(malen) : 0;
    };
    const an_ = () => { if (!laeuft) { zeit = performance.now(); laeuft = requestAnimationFrame(malen); } };
    addEventListener('scroll', an_, { passive: true }); addEventListener('resize', an_); if (koefte.complete) an_(); else koefte.addEventListener('load', an_, { once: true }); an_();
  }
  faden(); ruhig.addEventListener('change', faden);

  /* Ton: erst nach dem Tipp geladen. Die ganze Logik steht in ton.js: Urfa am Anfang, İzmir ab dem Kelim, am Höhepunkt aufeinander zu, Stille, dann eine Melodie. Hier steht nur, wo die Seite gerade ist. */
  const knopf = $('ton'), kelim = document.querySelector('.weg'); let tonUhr = 0;
  if (!window.CiglokTon || !(window.AudioContext || window.webkitAudioContext)) { knopf.style.visibility = 'hidden'; return; }   /* ohne ton.js oder Tongerät kein toter Knopf; dieser Teil steht deshalb am Ende */
  const ton = window.CiglokTon({
    melde: an => {
      knopf.dataset.an = an ? 'true' : 'false'; clearInterval(tonUhr); tonLeer = false; tonText(); if (!an) return; kopf.classList.remove('weg-da');
      let leer = 0; tonUhr = setInterval(() => { leer = ton.wartet() ? leer + 300 : 0; tonLeer = leer > 1200; tonText(); }, 300);
    },
    fehler: e => { if (Q.has('neu')) console.error('Ton', e); },
    lage: () => {
      const r = hp.getBoundingClientRect(), k = kelim.getBoundingClientRect(), z = S ? S.film(weg()) : null;
      return { h: innerHeight, hpOben: r.top, hpHoehe: r.height, webt: document.body.classList.contains('webt'), webWeg: webWeg(), kelimOben: k.top, kelimHoehe: k.height, bahnOben: bahn.getBoundingClientRect().top,
        film: S ? (sichtbar && ist >= 0 ? ist : z) : null, filmZiel: z, TN: S ? S.zeiten.TN : 0, TB: S ? S.zeiten.TB : 0 };
    }
  });
  knopf.addEventListener('click', ton.wechsle);
  window.CIGLOK_TON = ton.zustand;
})();
