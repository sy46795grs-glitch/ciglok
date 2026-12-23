/* Ciglok, Höhepunkt als Bildfolge: die in Blender gerechneten Filmbilder, der Finger steuert die Zeit.
   Gleiche Schnittstelle wie szene.js: window.CiglokSzene(cv, farbe) gibt S mit film(weg), takt(ist), zeichne(t, uhr), zeiten, g zurück.
   Die Bilder macht bau/folge/export.py (Ordner folge/ neben der Seite: folge.json, handy/, sparsam/, weit/). */
(function (W) {
  'use strict';
  const DAUER = 15, MARKEN = { TN: 4.4, TB: 5.8, TG: 8.7, TF: 9.7, TA: 10.65, TL: 11.6 };
  const MAXB = 24, VOR = 13, HINTER = 8;   /* höchstens so viele entpackte Bilder zugleich: 1 + 13 voraus + 8 zurück, der Rest ist Luft für den Wechsel */
  const PARALLEL = 3, NAH = .2, ZOOM = 1.18, DECKEND = 1.35, FEDER = .14, SCHEIN = .62, DUNKEL = .5, STRAHL = .8;
  const g = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

  /* ---------- Logik ohne Browser (bau/folge/test.js prüft sie) ---------- */

  /* Weiche Kurve durch Stützpunkte, die nie zurückläuft (Steigungen als harmonisches Mittel) */
  function monoton(P) {
    const n = P.length, d = [], m = [];
    for (let i = 0; i < n - 1; i++) d[i] = (P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]);
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
    return s => {
      if (!(s > P[0][0])) return P[0][1];
      for (let i = 1; i < n; i++) if (s <= P[i][0]) { const a = P[i - 1], b = P[i], h = b[0] - a[0], x = (s - a[0]) / h, x2 = x * x, x3 = x2 * x; return (2 * x3 - 3 * x2 + 1) * a[1] + (x3 - 2 * x2 + x) * h * m[i - 1] + (-2 * x3 + 3 * x2) * b[1] + (x3 - x2) * h * m[i]; }
      return P[n - 1][1];
    };
  }
  /* Scrollweg (0 bis 1) auf Filmzeit. Die Bühne ist 460vh hoch (seite.css; Befehl 120: straffer, vorher 576vh), der Finger hat also 360vh Weg. Die Annäherung (TN bis TB) bekommt davon 42vh, die Berührung (TB bis 0,4 s danach) 33vh, die Kerbe danach nur 17vh, die drehenden Schlieren bis TG 63vh. */
  function wegplan(z, ende) {
    z = z || MARKEN; ende = ende || DAUER;
    return monoton([[0, 0], [.0765, .2 * z.TN], [.265, .82 * z.TN], [.322, z.TN], [.405, z.TB - .2], [.442, z.TB], [.545, z.TB + .4], [.625, z.TB + .95], [.715, z.TB + 1.9], [.77, z.TG], [.838, z.TA], [.897, Math.min(z.TL + .45, (z.TL + ende) / 2)], [1, ende]]);
  }
  /* Uhr der Flüssigkeit wie in szene.js: vor der Berührung fast angehalten (seite.js rechnet damit weiter) */
  const takt = (t, z) => { z = z || MARKEN; return 1 - .90 * g(z.TN - .4, z.TN + .5, t) * (1 - g(z.TB + .05, z.TB + .9, t)); };
  /* Ladestufe eines Bildes: 0 = jedes achte (und das letzte), dann die Lücken: jedes vierte, jedes zweite, der Rest */
  const stufe = (i, n) => i % 8 === 0 || i === n - 1 ? 0 : i % 4 === 0 ? 1 : i % 2 === 0 ? 2 : 3;
  /* Welches Bild als nächstes geholt wird: die gröbste offene Stufe zuerst, darin das nächste an der Stelle, an der man gerade steht. zust: 0 neu, 1 lädt, 2 da, 3 fehlt */
  function naechstes(zust, mitte, hoechst) {
    let best = -1, bs = 9, bd = 1e9;
    for (let i = 0; i < zust.length; i++) if (zust[i] === 0) { const s = stufe(i, zust.length), d = Math.abs(i - mitte); if (s <= hoechst && (s < bs || (s === bs && d < bd))) { best = i; bs = s; bd = d; } }
    return best;
  }
  /* Erstes Bild, das später als t liegt */
  function oberhalb(zeiten, t) { let a = 0, b = zeiten.length; while (a < b) { const m = (a + b) >> 1; if (zeiten[m] > t) b = m; else a = m + 1; } return a; }
  /* Überblendung zwischen zwei Nachbarn: liegen sie dicht, gleichmäßig; liegen sie weit auseinander (erst grob geladen), bleibt das nähere Bild länger stehen und der Wechsel ist kurz und weich statt ein langes Doppelbild */
  function mischung(ta, tb, t) {
    const w = Math.min(1, Math.max(0, (t - ta) / (tb - ta))), band = Math.max(.2, NAH / (tb - ta));
    return band >= 1 ? w : g(.5 - band / 2, .5 + band / 2, w);
  }
  /* Steht der Finger still, rastet die Überblendung weich auf das nähere Bild ein: kein Doppelrand am Tropfen. ms = Zeit seit der letzten Bewegung */
  const ruhig = (w, ms) => w + (Math.round(w) - w) * g(80, 280, ms);
  /* Im Fall (TF bis TA) liegen zwei Filmbilder weit auseinander: überblendet stünde der Tropfen doppelt da. Dort gilt immer nur das nähere Bild; kurz vor TF geht die Überblendung weich ins Rasten über.
     Ist erst grob geladen (Nachbarn mehr als zwei Filmbilder auseinander: luecke in Sekunden, bild = Dauer eines Filmbilds), wird stattdessen kurz überblendet, sonst spränge der Tropfen */
  const rast = (w, t, z, luecke, bild) => luecke > 2.1 * (bild || 1 / 30) ? w : w + (Math.round(w) - w) * Math.max(t > z.TA + .1 ? 0 : g(z.TG, z.TG + .1, t), 1 - g(z.TB - .06, z.TB, t), g(z.TB + .28, z.TB + .33, t) * (1 - g(z.TB + .87, z.TB + .95, t)));   /* TG bis TF schrumpft der Tropfen, vor der Berührung wächst und fällt er: Dort ist jedes Bild da. Bis kurz vor und kurz nach der Berührung laufen die Fäden je Bild weiter, als sie breit sind */
  /* Funkloch: so lange wartet die Folge nach dem wievielten Fehlschlag in Folge, bis sie es wieder versucht (ms) */
  const pause = mal => Math.min(15000, 1000 * Math.pow(2, Math.max(0, mal - 1)));
  /* Große Bilder nur, wenn das gemessene Netz den Rest in höchstens zwanzig Sekunden schafft. Die Messung an den kleinen Bildern enthält die Wartezeit jeder Anfrage, die wirkliche Dauer ist also kürzer. kb: gemessene Menge, ms: Dauer, rest: was die große Größe noch braucht */
  const schnell = (kb, ms, rest) => rest * ms <= kb * 20000;
  /* Die zwei entpackten Bilder um t und ihr Mischwert: [a, b, w]. Fehlt eine Seite, steht das nächste vorhandene Bild allein; null nur, wenn gar keins da ist */
  function nachbarn(zeiten, da, t) {
    const n = zeiten.length, j = oberhalb(zeiten, t); let a = j - 1, b = j;
    while (a >= 0 && !da(a)) a--; while (b < n && !da(b)) b++;
    if (a < 0 && b >= n) return null; if (a < 0) return [b, b, 0]; if (b >= n) return [a, a, 0];
    return [a, b, mischung(zeiten[a], zeiten[b], t)];
  }
  /* Gleitendes Fenster: welche geladenen Bilder entpackt sein sollen, das nächste zuerst (vor Bilder in Laufrichtung, hinter zurück) */
  function fenster(zust, mitte, richtung, vor, hinter) {
    const n = zust.length, r = richtung < 0 ? -1 : 1, A = [], B = [], aus = [];
    for (let i = mitte + r; i >= 0 && i < n && A.length < vor; i += r) if (zust[i] === 2) A.push(i);
    for (let i = mitte - r; i >= 0 && i < n && B.length < hinter; i -= r) if (zust[i] === 2) B.push(i);
    if (zust[mitte] === 2) aus.push(mitte);
    for (let a = 0, b = 0; a < A.length || b < B.length;) { if (b >= B.length || (a < A.length && Math.abs(A[a] - mitte) <= Math.abs(B[b] - mitte))) aus.push(A[a++]); else aus.push(B[b++]); }
    return aus;
  }
  /* Welches entpackte Bild weichen muss: das fernste, das nicht im Fenster steht; -1, wenn alle gebraucht werden */
  function weichen(offen, soll, mitte) { let w = -1, d = -1; for (const i of offen) if (soll.indexOf(i) < 0 && Math.abs(i - mitte) > d) { w = i; d = Math.abs(i - mitte); } return w; }
  /* Lage des hochkanten Bildes auf der Bühne. Handy: füllt die Bühne (oben und unten darf etwas wegfallen). Breiter Schirm: volle Höhe mit etwas Überstand, die Seiten füllen die breiten Ebenen */
  function lage(cw, ch, bb, bh) {
    const v = (cw / ch) / (bb / bh), zoom = v <= DECKEND ? Math.max(1, v) : Math.max(ZOOM, DECKEND - (v - DECKEND) * .5), h = ch * zoom, w = Math.max(h * bb / bh, v <= DECKEND ? cw : 0);
    return { x: (cw - w) / 2, y: (ch - h) / 2, w, h, weit: w < cw };
  }
  const L = { DAUER, MARKEN, MAXB, VOR, HINTER, g, monoton, wegplan, takt, stufe, naechstes, oberhalb, mischung, ruhig, rast, pause, schnell, nachbarn, fenster, weichen, lage };
  if (typeof module === 'object' && module.exports) module.exports = L;

  /* ---------- Im Browser ---------- */
  const stopps = (v, f, von, bis) => { for (let i = 0; i <= 4; i++) v.addColorStop(von + (bis - von) * i / 4, f(g(0, 1, i / 4))); return v; };

  W.CiglokSzene = async function (cv, farbe) {
    const x = cv.getContext('2d', { alpha: false }); if (!x) throw new Error('Folge: keine Leinwand');
    x.imageSmoothingQuality = 'high';
    const ort = W.CIGLOK_FOLGE || 'folge/', netz = W.navigator && W.navigator.connection || {}, knapp = !!netz.saveData;
    const sparsam = knapp || /(^|-)[23]g$/.test(netz.effectiveType || '') || (W.navigator && W.navigator.deviceMemory || 4) <= 2;
    const antwort = await W.fetch(ort + 'folge.json'); if (!antwort.ok) throw new Error('Folge: Plan fehlt');
    const plan = await antwort.json(), zeiten = plan.zeiten, N = zeiten.length, G = plan.groessen[0], KL = plan.groessen[1] || G;
    const Z = Object.assign({}, MARKEN, plan.marken), ende = zeiten[N - 1], film = wegplan(Z, ende), hoechst = knapp ? 2 : 3;
    const zust = new Uint8Array(N), versuch = new Uint8Array(N), roh = new Array(N), teil = plan.teil || [], offen = new Map(), arbeit = new Set();
    let laufend = 0, mitte = 0, richtung = 1, zuletzt = '', mitBitmap = typeof W.createImageBitmap === 'function', aus = false, nochmal = 0, fehler = 0, ruheT = -1, ruheSeit = 0, genau = false, wach = true;
    /* Welche Größe geholt wird. Zuerst immer die kleine: jedes achte Bild, dabei wird das Netz gemessen. Reicht es, kommt alles Weitere groß, und die ersten kleinen Bilder werden als Nächstes ersetzt. Sonst bleibt es klein.
       messen → gross oder klein. Ohne zweite Größe (Einzeldatei) gleich die große, bei sparsamem Gerät oder Netz immer die kleine. */
    let art = KL === G ? 'gross' : sparsam ? 'klein' : 'messen', messKb = 0, messSeit = 0; const mass = new Uint8Array(N), frisch = new Set();   /* mass: 1 klein da, 2 groß da, 3 groß klappt nicht */
    /* Funkloch: Lehnt das Netz ab, zählt das nicht als Versuch. Alles wartet (netzT), danach fragt ein einziges kleines Bild an, ob das Netz wieder da ist (ausfall > 0). Meldet der Browser „online“ oder wacht die Folge auf, geht es sofort weiter.
       Fehlt nur die große Fassung (vier Fehlschläge ohne einen Erfolg), bleibt es bei der kleinen */
    const ohneNetz = new Uint8Array(N), nurKlein = new Uint8Array(N), bildDauer = 1 / (plan.fps || 30), zwei = KL !== G; let ausfall = 0, netzT = 0, seitAusfall = 0, grossFehl = 0, notKlein = false; const laeufe = new Set();
    const stil = W.getComputedStyle ? W.getComputedStyle(W.document.documentElement).getPropertyValue('--buehne') : '', hex = (stil.match(/[0-9a-f]{2}/gi) || ['05', '05', '06']).map(v => parseInt(v, 16));
    const grund = a => 'rgba(' + hex[0] + ',' + hex[1] + ',' + hex[2] + ',' + Math.round(a * 1e4) / 1e4 + ')';

    /* Laden: gepackt bleiben alle Bilder im Speicher (zusammen wenige MB), entpackt nur das Fenster */
    function nachladen() {
      if (aus || (ausfall && netzT)) return;
      if (art === 'messen' && naechstes(zust, 0, 0) < 0 && !laufend) art = schnell(messKb || KL.grob_kb || 300, Math.max(1, Date.now() - messSeit), G.kb || 5000) ? 'gross' : 'klein';
      /* außer Sicht nur die grobe Stufe; der Rest wartet, bis man sich nähert */
      for (;laufend < (ausfall ? 1 : PARALLEL);) { let i = art === 'gross' && wach && !ausfall ? groesser() : -1; if (i < 0) i = naechstes(zust, mitte, art === 'messen' || !wach ? 0 : hoechst); if (i < 0 && ausfall && art === 'gross' && wach) i = groesser(); if (i < 0) break; hole(i); }
      if (!laufend && !nochmal && zust.some((v, i) => v === 3 && !ohneNetz[i] && versuch[i] < 2)) nochmal = W.setTimeout(() => { nochmal = 0; if (belebe(i => !ohneNetz[i] && versuch[i] < 2)) nachladen(); }, 4000);
    }
    /* fehlende Bilder wieder zum Holen freigeben */
    function belebe(welche) { let da = false; for (let i = 0; i < N; i++) if (zust[i] === 3 && welche(i)) { zust[i] = ohneNetz[i] = 0; da = true; } return da; }
    function warteAufNetz() {
      if (netzT) { if (!ausfall) { ausfall = 1; seitAusfall = Date.now(); } return; }
      if (!ausfall++) seitAusfall = Date.now();
      netzT = W.setTimeout(() => { netzT = 0; belebe(i => ohneNetz[i]); nachladen(); }, pause(ausfall));
    }
    function netzDa() { if (ausfall && messSeit) messSeit += Date.now() - seitAusfall; ausfall = 0; }
    /* Netz wieder da oder Folge wieder in Sicht: alles, was fehlt, bekommt neue Versuche */
    function vonVorn() { W.clearTimeout(netzT); netzT = 0; netzDa(); belebe(i => { versuch[i] = 0; return true; }); }
    function wiederOnline() {
      if (aus) return; for (const c of laeufe) { c.verworfen = true; c.abort(); }   /* Anfragen aus dem Funkloch hängen sonst noch lange */
      if (notKlein) { notKlein = false; art = 'gross'; nurKlein.fill(0); } grossFehl = 0; vonVorn(); nachladen();
    }
    /* Die große Fassung fehlt auf dem Server oder kommt nicht durch: klein weiter */
    function bleibKlein() { if (art !== 'gross' || !zwei || grossFehl < 4) return; art = 'klein'; notKlein = true; belebe(i => !ohneNetz[i] && versuch[i] < 2); }
    /* das nächste Bild, das schon klein da ist und groß kommen soll; nur die grobe Stufe wurde klein geholt */
    function groesser() { let b = -1, bd = 1e9; for (let i = 0; i < N; i++) if (mass[i] === 1 && zust[i] === 2 && Math.abs(i - mitte) < bd) { b = i; bd = Math.abs(i - mitte); } return b; }
    function hole(i, allein) {
      if (teil[i] && zust[0] === 0) i = 0;   /* ein Ausschnitt braucht Bild 0 unter sich */
      const neu = zust[i] !== 2, H = art === 'gross' && !(neu && zwei && (nurKlein[i] || ausfall)) ? G : KL, ziel = H === G ? 2 : 1, c = W.AbortController ? new W.AbortController() : null; if (neu) { zust[i] = 1; versuch[i]++; } else mass[i] = 4; laufend++; if (!messSeit) messSeit = Date.now(); if (c) laeufe.add(c);
      const da = b => {
        roh[i] = b; mass[i] = nurKlein[i] && ziel === 1 ? 3 : ziel; zust[i] = 2; ohneNetz[i] = 0; if (!neu) { frisch.add(i); if (!i) for (const k of offen.keys()) if (teil[k]) frisch.add(k); } if (art === 'messen') messKb += (b.size || 0) / 1024;
        netzDa(); if (ziel === 2) grossFehl = 0; else bleibKlein(); return true;
      };
      const weg = e => {
        if (c && c.verworfen) { if (neu) { zust[i] = 0; versuch[i] = 0; } else mass[i] = 1; return false; }
        const netz = !e || !e.antwort; if (neu) { zust[i] = 3; fehler++; } else mass[i] = netz ? 1 : 3; if (ziel === 2) grossFehl++;
        if (netz) { if (neu) { versuch[i]--; ohneNetz[i] = 1; } if (!allein) warteAufNetz(); } else { if (ziel === 2 && neu && zwei) nurKlein[i] = 1; bleibKlein(); }
        return false;
      };
      return W.fetch(ort + H.ordner + plan.namen[i], c ? { signal: c.signal } : undefined).then(r => { if (!r.ok) { const e = new Error('Folge: ' + r.status); e.antwort = r.status; throw e; } return r.blob(); }).then(da, weg).then(ok => { laufend--; laeufe.delete(c); if (!allein) { if (ok) pflege(); nachladen(); } return ok; });
    }
    /* Entpacken: createImageBitmap (lässt sich mit close() sofort wieder freigeben), sonst ein gewöhnliches Bild. Klappt nur das gewöhnliche, bleibt es dabei */
    const alsBild = i => new Promise((ok, nein) => { const b = new W.Image(), u = W.URL.createObjectURL(roh[i]), zu = () => W.URL.revokeObjectURL(u); b.onload = () => { zu(); ok(b); }; b.onerror = () => { zu(); nein(new Error('Folge: Bild ' + i)); }; b.src = u; });
    const packeAus = i => mitBitmap ? W.createImageBitmap(roh[i]).catch(() => alsBild(i).then(b => { mitBitmap = false; return b; })) : alsBild(i);
    const schliesse = b => { try { if (b.close) b.close(); else if (b.getContext) b.width = b.height = 0; else b.removeAttribute('src'); } catch (e) { /* schon zu */ } };
    /* Am Anfang steht die Kamera, nur die Tropfen bewegen sich: Diese Bilder liegen als Ausschnitt mit weichem Rand vor (plan.teil[i] = [x, y, Breite, Höhe] als Anteil am Bild), darunter kommt Bild 0. So passt dort jedes Bild hinein, ohne dass die Folge schwerer wird */
    let unten = null, untenVon = null, untenLauf = null;
    function unterlage() {
      if (unten && untenVon === roh[0]) return Promise.resolve(unten); if (untenLauf) return untenLauf; const r = roh[0];
      return untenLauf = packeAus(0).then(b => { untenLauf = null; if (aus) { schliesse(b); throw new Error('Folge: zu'); } if (unten) schliesse(unten); unten = b; untenVon = r; return b; }, f => { untenLauf = null; throw f; });
    }
    const entpacke = i => !teil[i] ? packeAus(i) : packeAus(i).then(b => unterlage().then(u => {
      const c = W.document.createElement('canvas'), z = c.getContext('2d'), q = teil[i], w = c.width = u.width, h = c.height = u.height; z.drawImage(u, 0, 0); z.drawImage(b, q[0] * w, q[1] * h, q[2] * w, q[3] * h); schliesse(b);
      return mitBitmap ? W.createImageBitmap(c).then(v => { schliesse(c); return v; }) : c;
    }));
    /* Fenster nachführen: nächstes Bild zuerst entpacken, höchstens zwei zugleich; ist das Fenster voll, weicht das fernste */
    function pflege() {
      if (aus || !wach) return;
      const soll = fenster(zust, mitte, richtung, VOR, HINTER);
      for (const i of soll) {
        if ((offen.has(i) && !frisch.has(i)) || arbeit.has(i) || (teil[i] && !roh[0])) continue;
        if (arbeit.size >= 2) break;
        if (offen.size + arbeit.size >= MAXB) { const w = weichen(offen.keys(), soll, mitte); if (w < 0) break; schliesse(offen.get(w)); offen.delete(w); }
        arbeit.add(i); frisch.delete(i);
        entpacke(i).then(b => { arbeit.delete(i); if (aus || (!wach && offen.size)) return schliesse(b); if (offen.has(i)) schliesse(offen.get(i)); offen.set(i, b); zuletzt = ''; pflege(); }, () => { arbeit.delete(i); if (offen.has(i)) return; zust[i] = 3; fehler++; pflege(); });
      }
    }

    /* Ist der Höhepunkt vorbei, gibt die Folge die entpackten Bilder frei (24 Bilder sind rund 100 MB) und behält nur das eine, das zuletzt stand. Die gepackten Dateien bleiben, das Aufwachen kostet kein Netz. */
    function schlafe() {
      if (aus || !wach) return; wach = false; let bleibt = -1, weg = 1e9;
      for (const i of offen.keys()) if (Math.abs(i - mitte) < weg) { bleibt = i; weg = Math.abs(i - mitte); }
      for (const [i, b] of [...offen]) if (i !== bleibt) { schliesse(b); offen.delete(i); }
      if (unten) { schliesse(unten); unten = untenVon = null; }
      zweite = rahmen = null; zuletzt = '';
    }
    function wecke() { if (aus || wach) return; wach = true; if (zust.indexOf(3) >= 0) vonVorn(); pflege(); nachladen(); }

    /* Breiter Schirm: Stadt, Köfte und Ring mit der Kamera des Films über die ganze Bühne, das Filmbild mit weichen Rändern darüber. Ohne diese Ebenen werden nur die Bildränder weich weitergeführt. */
    const weit = plan.weit, ebenen = weit ? weit.ebenen : []; let ebenenStand = 0, ebenenDa = false, zweite = null, rahmen = null; const klein = [], mittel = [];
    function holeEbenen() {
      if (ebenenStand || !weit) return; ebenenStand = 1; let n = 0;
      for (const e of ebenen) { const b = new W.Image(); b.onload = () => { e.bild = b; if (++n === ebenen.length) { ebenenDa = true; zuletzt = ''; } }; b.onerror = () => { ebenenStand = 2; }; b.src = ort + e.d; }
    }
    const leinwand = (alt, w, h) => { const c = alt || W.document.createElement('canvas'); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return c; };
    function kamera(t) {
      const K = weit.kamera, j = Math.min(N - 1, oberhalb(zeiten, t)), i = Math.max(0, j - 1), f = j > i ? Math.min(1, Math.max(0, (t - zeiten[i]) / (zeiten[j] - zeiten[i]))) : 0;
      return [0, 1, 2].map(n => K[i][n] + (K[j][n] - K[i][n]) * f);
    }
    function breit(A, B, w, q, t, cw, ch) {
      const k = q.h / plan.h, X = v => cw / 2 + (v - plan.b / 2) * k, Y = v => ch / 2 + (v - plan.h / 2) * k, fx = Math.round(q.x), fy = Math.round(q.y), fw = Math.round(q.w), fh = Math.round(q.h);
      const li = weit && weit.licht, u = li ? (t - li.von) / (li.bis - li.von) : -1, r = u > 0 ? li.r[0] + li.r[1] * Math.pow(Math.min(u, 2), li.r[2]) : 0, we = li ? li.weich[0] + li.weich[1] * Math.min(1, Math.max(0, u)) : 0;
      const fern = li ? Math.hypot(Math.max(X(li.x), cw - X(li.x)), Math.max(Y(li.y), ch - Y(li.y))) / k : 0, tag = ebenenDa && (u <= 0 || r - we / 2 < fern), saum = fx + fw * FEDER;
      holeEbenen();
      x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.fillStyle = grund(1); x.fillRect(0, 0, cw, ch);
      if (!tag || u > 0) {
        /* Nacht oder keine Ebenen: Licht und Farbe der Bildränder laufen gespiegelt und ganz unscharf nach außen und verlieren sich im Dunkel */
        const s = Math.max(1, Math.round(A.width * FEDER)), sb = Math.max(1, Math.round(B.width * FEDER)), sw = fw * FEDER, zone = fw * SCHEIN;
        for (const n of [0, 1]) {
          /* in zwei Schritten verkleinern (ruhig, ohne Flimmern), dann groß und weich zurück */
          const m = (mittel[n] = leinwand(mittel[n], 16, 128)).getContext('2d'), c = (klein[n] = leinwand(klein[n], 4, 16)).getContext('2d'), kante = n ? fx + fw : fx;
          m.imageSmoothingQuality = c.imageSmoothingQuality = 'high';
          m.globalAlpha = 1; m.drawImage(A, n ? A.width - s : 0, 0, s, A.height, 0, 0, 16, 128); if (w > 0) { m.globalAlpha = w; m.drawImage(B, n ? B.width - sb : 0, 0, sb, B.height, 0, 0, 16, 128); }
          c.drawImage(mittel[n], 0, 0, 4, 16);
          x.drawImage(klein[n], n ? kante - sw : kante, fy, sw, fh);                                                   /* unter dem weichen Bildrand: derselbe Streifen, unscharf */
          x.save(); x.translate(kante, 0); x.scale(-1, 1); x.drawImage(klein[n], n ? -zone : 0, fy, zone, fh); x.restore();   /* daneben: gespiegelt nach außen */
          x.fillStyle = stopps(x.createLinearGradient(kante, 0, kante + (n ? zone : -zone), 0), a => grund(1 - (1 - a) * (1 - a)), 0, 1); x.fillRect(n ? kante : 0, 0, n ? cw - kante : kante, ch);   /* der Schein bleibt nah am Bild und verliert sich rasch im Dunkel */
        }
      }
      if (tag) {
        const z = u > 0 ? (zweite = leinwand(zweite, cw, ch)).getContext('2d') : x, kam = kamera(t);
        if (z !== x) { z.globalCompositeOperation = 'source-over'; z.clearRect(0, 0, cw, ch); }
        for (const e of ebenen) { const m = e.tief ? (weit.abstand + e.tief) / (weit.abstand / kam[2] + e.tief) : kam[2]; z.drawImage(e.bild, X(plan.b / 2 + (e.x - kam[0]) * m), Y(plan.h / 2 + (e.y - kam[1]) * m), e.b * m * k, e.h * m * k); }
        if (z !== x) {
          /* Das Licht des Tropfens frisst die Städte von der Aufschlagstelle her auf, wie im Filmbild */
          z.globalCompositeOperation = 'destination-out'; z.fillStyle = stopps(z.createRadialGradient(X(li.x), Y(li.y), Math.max(0, r - we / 2) * k, X(li.x), Y(li.y), (r + we / 2) * k), a => 'rgba(0,0,0,' + (1 - a) + ')', 0, 1); z.fillRect(0, 0, cw, ch);
          x.drawImage(zweite, 0, 0);
        }
      }
      if (u > 0 && u < 1) {
        /* Glut an der Aufschlagstelle und die leuchtende Kante des Lichts gehen über den Bildrand hinaus weiter.
           Der Film rechnet sie in linearem Licht dazu; „screen“ mit der Wurzel 2,2 kommt dem am nächsten (die Glocke wird dadurch um 1,48 breiter) */
        const cx = X(li.x), cy = Y(li.y), kn = li.kern || [170, 900, 2.4], ka = li.kante || [1.15, 1.7], lf = li.farbe || farbe, hell = a => 'rgba(' + lf[0] + ',' + lf[1] + ',' + lf[2] + ',' + Math.round(a * 1e4) / 1e4 + ')';
        const R = (kn[0] + kn[1] * u) * 1.483, ak = STRAHL * Math.min(1, Math.pow((kn[3] || 1.5) * Math.pow(1 - u, kn[2]), .4545)), sg = we * (ka[2] || .5) * 1.483, ar = STRAHL * Math.min(1, Math.pow(ka[0] * Math.pow(1 - u, ka[1]), .4545)), r0 = Math.max(0, r - 2.4 * sg), r1 = r + 2.4 * sg;
        const kern = x.createRadialGradient(cx, cy, 0, cx, cy, 2.4 * R * k), kante = x.createRadialGradient(cx, cy, r0 * k, cx, cy, r1 * k), glocke = v => { v = Math.exp(-v * v); return v < .004 ? 0 : v; };
        for (let i = 0; i <= 8; i++) { kern.addColorStop(i / 8, hell(ak * glocke(2.4 * i / 8))); kante.addColorStop(i / 8, hell(ar * glocke((r0 + (r1 - r0) * i / 8 - r) / sg))); }
        x.globalCompositeOperation = 'screen'; x.fillStyle = kern; x.fillRect(0, 0, cw, ch); x.fillStyle = kante; x.fillRect(0, 0, cw, ch); x.globalCompositeOperation = 'source-over';
      }
      /* Die Seiten werden nach außen ruhiger und dunkler, der Blick bleibt bei den Tropfen */
      x.fillStyle = stopps(x.createLinearGradient(0, 0, saum, 0), a => grund(DUNKEL * (1 - a)), 0, 1); x.fillRect(0, 0, saum, ch);
      x.fillStyle = stopps(x.createLinearGradient(cw, 0, cw - saum, 0), a => grund(DUNKEL * (1 - a)), 0, 1); x.fillRect(cw - saum, 0, saum, ch);
      /* Das Filmbild, links und rechts weich auslaufend */
      rahmen = leinwand(rahmen, fw, fh); const f = rahmen.getContext('2d');
      f.globalCompositeOperation = 'source-over'; f.globalAlpha = 1; f.drawImage(A, 0, 0, fw, fh); if (w > 0) { f.globalAlpha = w; f.drawImage(B, 0, 0, fw, fh); f.globalAlpha = 1; }
      const v = f.createLinearGradient(0, 0, fw, 0); stopps(v, a => 'rgba(0,0,0,' + a + ')', 0, FEDER); stopps(v, a => 'rgba(0,0,0,' + (1 - a) + ')', 1 - FEDER, 1);
      f.globalCompositeOperation = 'destination-in'; f.fillStyle = v; f.fillRect(0, 0, fw, fh);
      x.drawImage(rahmen, fx, fy);
    }
    function male(a, b, w, t) {
      const cw = cv.width, ch = cv.height, q = lage(cw, ch, G.b, G.h); w = b === a ? 0 : Math.round(w * 64) / 64;
      const marke = [a, b, w, cw, ch, q.weit ? Math.round(t * 120) + (ebenenDa ? 'e' : '') : ''].join();
      if (marke === zuletzt) return; zuletzt = marke;
      const A = offen.get(a), B = offen.get(b);
      try {
        if (q.weit) return breit(A, B, w, q, t, cw, ch);
        x.globalAlpha = 1; x.drawImage(A, q.x, q.y, q.w, q.h);
        if (w > 0) { x.globalAlpha = w; x.drawImage(B, q.x, q.y, q.w, q.h); x.globalAlpha = 1; }
      } catch (e) { /* ein Bild ließ sich nicht zeichnen: weg damit, beim nächsten Mal stehen andere Nachbarn da */
        for (const i of [a, b]) if (offen.has(i)) { schliesse(offen.get(i)); offen.delete(i); zust[i] = 3; } zuletzt = ''; fehler++;
      }
    }
    function zeichne(t) {
      t = Math.min(ende, Math.max(0, +t || 0)); wecke();
      const m = Math.max(0, oberhalb(zeiten, t) - 1);
      if (m !== mitte) { richtung = m > mitte ? 1 : -1; mitte = m; pflege(); nachladen(); }
      const p = nachbarn(zeiten, i => offen.has(i), t); const jetzt = Date.now(); if (Math.abs(t - ruheT) > .004) { ruheT = t; ruheSeit = jetzt; }
      if (p) male(p[0], p[1], rast(genau ? p[2] : ruhig(p[2], jetzt - ruheSeit), t, Z, zeiten[p[1]] - zeiten[p[0]], bildDauer), t);
    }
    /* Für Standbilder und Prüfungen: wartet, bis genau die zwei Bilder um t entpackt sind (höchstens sechs Sekunden), und zeichnet dann */
    function bereit(t) {
      genau = true;   /* die Aufnahme braucht das Bild genau zu t, ohne Einrasten */
      return new Promise(fertig => {
        const bis = Date.now() + 6000, j = oberhalb(zeiten, t), paar = [Math.max(0, j - 1), Math.min(N - 1, j)];
        (function warte() { zeichne(t); if (!ausfall) for (const i of paar) if (zust[i] === 0) hole(i); if (paar.every(i => offen.has(i) || zust[i] === 3) || Date.now() > bis || aus) { zeichne(t); fertig(); } else W.setTimeout(warte, 30); })();
      });
    }

    /* Erstes Bild sofort als Standbild; fehlt es, das nächste grobe. Erst wenn drei hintereinander fehlen, gilt die Folge als nicht ladbar (seite.js zeigt dann die ruhige Fassung) */
    let erstes = -1;
    for (let i = 0, f = 0; i < N && f < 3 && erstes < 0; i += 8) {
      if (teil[i] && !roh[0]) continue;
      if (await hole(i, true)) { try { offen.set(i, await entpacke(i)); erstes = i; } catch (e) { zust[i] = 3; f++; } } else f++;
    }
    if (erstes < 0) { aus = true; throw new Error('Folge: kein Bild geladen'); }
    belebe(i => ohneNetz[i]); if (W.addEventListener) W.addEventListener('online', wiederOnline);
    male(erstes, erstes, 0, zeiten[erstes]); nachladen();
    return {
      DAUER: plan.laenge || DAUER, film, takt: t => takt(t, Z), g, zeiten: Z, zeichne, bereit, schlafe, wecke,
      stand: () => ({ bilder: N, geladen: zust.reduce((s, v) => s + (v === 2), 0), fehlt: zust.reduce((s, v) => s + (v === 3), 0), entpackt: offen.size, groesse: (art === 'gross' ? G : KL).ordner, art, wach, gross: mass.reduce((s, v) => s + (v === 2), 0), bitmap: mitBitmap, weit: ebenenDa, fehler }),
      ende: () => { aus = true; W.clearTimeout(nochmal); W.clearTimeout(netzT); if (W.removeEventListener) W.removeEventListener('online', wiederOnline); for (const c of laeufe) { c.verworfen = true; c.abort(); } for (const b of offen.values()) schliesse(b); offen.clear(); if (unten) { schliesse(unten); unten = null; } }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
