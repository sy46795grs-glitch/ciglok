/* Ciglok, Ton der Seite (Runde 2). Runde 3: Netzausfall und Unterbrechung. Eigenständig: Das Modul kennt keine Seite, nur die Lage, die seite.js bei jedem Takt meldet (EINBAU.md).
   Regeln:
   1. Ton nur über den Knopf. Davor wird nichts geladen und kein Tongerät geöffnet. Aus heißt nach 30 ms still.
   2. Am Seitenanfang gilt immer Urfa: Der Anteil der Städte hängt an der Lage der Bahn, nicht an weben.js.
   3. Ein Stück, das allein beginnt, kommt mit seinem ersten Ton in voller Lautstärke (keine Einblendung, die Datei beginnt mit dem Anschlag).
   4. Alle Schleifen haben denselben Puls und laufen an einer gemeinsamen Uhr: Was dazukommt, setzt im Takt ein.
   5. Die Berührung trennt zwei Seiten, davor (urfa, izmir, naehe) und danach (zusammen). Bei jedem Wechsel, vorwärts wie rückwärts und bei jedem Tempo,
      klingt alles in 0,4 s aus (Musikprüfung Runde 2: 50 ms wirkten beim Sprung wie ein Abriss), danach bleibt es mindestens 0,6 s still. War es schon still, weil man langsam scrollt, beginnt die Melodie genau mit der Berührung.
   6. Scheitert eine Datei, laden die übrigen weiter; sie wird nach 0,5, 1, 2, 4 und 8 s neu versucht, dann alle 15 s, solange Ton an ist, und sofort, wenn das Netz wieder da ist. Fehlt das nötige
      Stück, klingt das zuletzt gültige weiter; klingt nichts, springt nach 2,5 s ein geladenes ein, aber nie über die Berührung hinweg. Der Knopf zeigt, ob das Gerät wirklich spielt: Hält ein Anruf es an, steht er auf aus, und das Modul weckt es selbst wieder.
   Die Dateien: 0,1 s Stille, Auftakt A, erster Durchlauf L ohne Nachklang, dann N Sekunden zweiter Durchlauf; die Schleife läuft von A+N bis A+N+L (masse.json). */
(function (welt) {
  'use strict';
  const VOR = .1, START = .06, MASS = { urfa: { L: 16.2, N: 3, A: 0 }, izmir: { L: 16.2, N: 3, A: 0 }, naehe: { L: 8.1, N: 3, A: 0 }, zusammen: { L: 48.6, N: 3, A: .3 } };
  const AUS = .4, STILLE = .6, RAMPE = .15, TAKT = 50, VORAUS = .12, RUHE = 2, PEGEL = .9, WIEDER = 5, ABSTAND = 500, DANACH = 15000, EINSPRUNG = 2.5, WEIT = .56, HAENGT = 8000, WECHSEL = .9, WECKEN = 20, NAMEN = Object.keys(MASS);
  const ERSATZ = { urfa: ['izmir', 'naehe'], izmir: ['urfa', 'naehe'], naehe: ['izmir', 'urfa'], zusammen: [] };   /* wer auf derselben Seite der Berührung einspringen darf */
  const g01 = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

  /* Lage der Seite -> Lautstärke je Stück und Seite der Berührung. war: die Seite bisher (etwas Spiel, damit es an der Grenze nicht flattert).
     l: h Fensterhöhe; hpOben, hpHoehe Rechteck des Höhepunkts; webt: Bahn zum Weben ist an; webWeg 0 bis 1; kelimOben, kelimHoehe Rechteck des Kelim-Streifens;
     bahnOben; film: Filmzeit der Szene (geglättet, wie gezeichnet) oder null ohne Szene; filmZiel: Filmzeit nach dem Scrollstand; TN, TB aus der Szene */
  function ziele(l, war) {
    const z = { urfa: 0, izmir: 0, naehe: 0, zusammen: 0, enge: 0, seite: 'vor' }, h = l.h, q = Math.PI / 2;
    let f = l.webt ? g01(.18, .82, l.webWeg || 0) : l.kelimHoehe > 0 ? g01(h * .95, h * .05 - l.kelimHoehe * .5, l.kelimOben) : g01(h * .9, h * .3, l.bahnOben === undefined ? h : l.bahnOben), nah = 0;
    if (l.hpOben <= h * .45) {
      f = 1;
      if (l.film === null || l.film === undefined) { if (l.hpOben <= -l.hpHoehe * .3 + (war === 'nach' ? 40 : 0)) z.seite = 'nach'; }
      else {
        /* gezeichnete Zeit, aber nie weiter als eine Filmsekunde vom Scrollstand weg (ein alter Wert nach einem Sprung zählt nicht) */
        const s = l.filmZiel === undefined ? l.film : l.filmZiel, t = Math.min(s + 1, Math.max(s - 1, l.film));
        /* Die Tropfen verschmelzen sichtbar ein Zehntel Filmsekunde vor TB; dazu kommt der Vorlauf VOR der Tonkarte */
        if (t >= l.TB - .13 - (war === 'nach' ? .08 : 0)) z.seite = 'nach';
        nah = g01(h * .45, h * .15, l.hpOben); z.enge = g01(.8, l.TN, t);
        /* Zusammenrücken mischt zwei verschiedene Seiten: Das allein kostet 3 dB. Der Ausgleich hebt sie auf und legt bis zur Mitte 1,5 dB drauf */
        const w = z.enge * .5; z.naehe = Math.sin(nah * q) * (1 - g01(l.TN + .05, l.TB - .72, t)) * (1 + .19 * z.enge) / Math.sqrt((1 - w) * (1 - w) + w * w);
      }
    }
    if (z.seite === 'nach') {
      /* Unter Karte, Stimmen und Besuch tritt die Musik zurück (minus 6 dB), damit man in Ruhe liest; am Laden klingt sie voll */
      z.zusammen = 1 - .5 * g01(h * .7, -h * .3, l.hpOben + l.hpHoehe); z.naehe = 0;
    }
    else { const s = Math.cos(nah * q); z.urfa = Math.cos(f * q) * s; z.izmir = Math.sin(f * q) * s; }
    for (const n of ['urfa', 'izmir', 'naehe']) if (z[n] < .02) z[n] = 0;
    return z;
  }

  /* Annäherung mit Kopfhörern: Urfa kommt links, İzmir rechts, aber nie auf einem Ohr allein. WEIT: so weit sind beide schon am Anfang zusammengerückt (0 = getrennt, 1 = Mitte);
     .56 heißt: Spielt nur eine Stadt, ist das andere Ohr rechnerisch 8,2 dB leiser. w: Anteil der anderen Seite je Ohr; mal: gleicht aus, was das Mischen kostet.
     .91 (0,8 dB leiser) hält den lautesten Zupfer bei jedem Scrolltempo unter -2 dBFS */
  const breite = enge => { const a = enge * .5, w = (WEIT + (1 - WEIT) * enge) * .5, laut = x => Math.sqrt((1 - x) * (1 - x) + x * x); return { w, mal: .91 * laut(a) / laut(w) }; };

  function CiglokTon(o) {
    const U = o.umwelt || welt, stueck = {}, reihe = ['urfa', 'izmir', 'naehe', 'zusammen'];
    let ctx = null, haupt = null, an = false, uhr = 0, seite = 'vor', sperre = 0, epoche = 0, anAb = 0;
    let zeigt = false, geduld = 0, vertritt = null, weich = 0, runde = 0, gerade = null, leerAb = -1, wartet = false; const akte = {};   /* an: gewollt; zeigt: was der Knopf zeigt */
    /* Regler: Jede Lautstärke fährt nur auf Geraden, deren Stand das Modul selbst kennt. So lässt sich jederzeit vom wahren Wert aus weiterfahren. */
    const regler = (p, v) => ({ p, v0: v, t0: 0, v1: v, t1: 0 });
    const wert = (r, t) => t >= r.t1 ? r.v1 : t <= r.t0 ? r.v0 : r.v0 + (r.v1 - r.v0) * (t - r.t0) / (r.t1 - r.t0);
    function fahre(r, ziel, t, dauer) {
      const v = wert(r, t); r.p.cancelScheduledValues(t); r.p.setValueAtTime(v, t); r.p.linearRampToValueAtTime(ziel, t + dauer); r.v0 = v; r.t0 = t; r.v1 = ziel; r.t1 = t + dauer;
    }
    function setze(r, v, t) { r.p.cancelScheduledValues(t); r.p.setValueAtTime(v, t); r.v0 = r.v1 = v; r.t0 = r.t1 = t; }
    /* seit wann alles still ist; Infinity, solange etwas klingt */
    function stillSeit(t) {
      let s = anAb;
      for (const n in stueck) { const b = stueck[n]; if (!b.q) { s = Math.max(s, b.ende); continue; } if (b.seit > t) continue; if (b.r.v1 > 0) return Infinity; s = Math.max(s, b.r.t1); }
      return s;
    }
    function starte(n, wann, frisch, ziel, rampe) {
      const b = stueck[n], m = MASS[n], q = ctx.createBufferSource(); let ab = START;
      q.buffer = b.puffer; q.loop = true; q.loopStart = VOR + m.A + m.N; q.loopEnd = q.loopStart + m.L;
      if (frisch) { epoche = wann + VOR - START + m.A; setze(b.r, ziel, wann); }
      else { const p = (((wann - epoche) % m.L) + m.L) % m.L; ab = VOR + m.A + (p < m.N ? p + m.L : p); setze(b.r, 0, wann); fahre(b.r, ziel, wann, rampe); }
      q.connect(b.ein); q.start(wann, ab); b.q = q; b.seit = wann; b.leise = 0;
    }
    function stoppe(b, t) {
      if (b.seit > t) { b.q.stop(0); b.q = null; return; }   /* war erst bestellt, hat nie geklungen */
      if (b.r.v1 > 0 || t < b.r.t1) fahre(b.r, 0, t, AUS);
      b.ende = b.r.t1; b.q.stop(Math.max(t, b.r.t1) + .02); b.q = null;
    }
    /* Spielt das Gerät wirklich? Bei jedem Takt und bei jeder Meldung des Geräts (statechange). Eigene Pausen (Aus, verborgener Tab) zählen nicht */
    const melde = v => { zeigt = v; if (o.melde) o.melde(v); };
    const wecke = takte => { geduld = takte; try { Promise.resolve(ctx.resume()).catch(() => {}); } catch (e) { /* nächster Versuch folgt */ } };
    function wache(takt) {
      if (!an || !ctx || (U.document && U.document.hidden)) return;
      if (ctx.state === 'running') { geduld = 0; if (!zeigt) melde(true); return; }
      if (geduld > 0) { if (takt) geduld--; return; }
      if (zeigt) melde(false);
      wecke(WECKEN);
    }
    function mische() {
      if (!an || !ctx) return; wache(true); const t = ctx.currentTime, z = ziele(o.lage(), seite);
      if (z.seite !== seite) { seite = z.seite; for (const n in stueck) if (stueck[n].q) stoppe(stueck[n], t); sperre = stillSeit(t) + STILLE; }
      /* Was gebraucht wird und noch nicht da ist, übernimmt das Stück, das gerade klingt. Nach einem Wechsel über die Berührung klingt keines, dann bleibt es still */
      let fehlt = 0, not = null; for (const n of reihe) if (z[n] > 0 && !stueck[n]) { if (!not || z[n] > not[1]) not = [n, z[n]]; fehlt += z[n] * z[n]; z[n] = 0; }
      let fuer = fehlt ? NAMEN.filter(n => stueck[n] && stueck[n].q && stueck[n].r.v1 > 0).sort((a, b) => stueck[b].r.v1 - stueck[a].r.v1)[0] || null : null;
      /* Klingt gar nichts und bleibt das so, springt ein geladenes Stück derselben Seite ein; wartet sagt dem Knopf, dass gerade etwas fehlt */
      const leer = fehlt > 0 && !fuer && !NAMEN.some(n => z[n] > 0); if (!leer) leerAb = -1; else if (leerAb < 0) leerAb = t; else if (t - leerAb > EINSPRUNG) fuer = ERSATZ[not[0]].find(n => stueck[n]) || null;
      wartet = leer && !fuer;
      if (fuer) z[fuer] = Math.max(z[fuer], Math.min(1, Math.sqrt(z[fuer] * z[fuer] + fehlt))); else if (vertritt) weich = t + WECHSEL;
      vertritt = fuer; const rampe = Math.max(RAMPE, weich - t);
      const nah = breite(z.enge); let klingt = stillSeit(t) === Infinity || NAMEN.some(n => stueck[n] && stueck[n].q && stueck[n].seit > t);
      for (const n of NAMEN.slice().sort((a, b) => z[b] - z[a])) {
        const b = stueck[n], soll = b && b.enge ? z[n] * nah.mal : z[n]; if (!b) continue;
        if (!b.q) {
          if (soll > 0 && t + VORAUS >= sperre) {
            /* beginnt etwas allein, enden stumme Reste, damit später wieder alles an derselben Uhr hängt */
            if (!klingt) for (const m in stueck) { const c = stueck[m]; if (c.q) { c.ende = c.r.t1; c.q.stop(t); c.q = null; } }
            starte(n, Math.max(t + .01, sperre), !klingt, soll, rampe); klingt = true;
          }
          continue;
        }
        if (soll > 0) b.leise = 0; else if (!b.leise) b.leise = t; else if (t - b.leise > RUHE && wert(b.r, t) === 0) { b.ende = b.r.t1; b.q.stop(t); b.q = null; continue; }
        const von = Math.max(t, b.seit); if (Math.abs(soll - b.r.v1) > .003) fahre(b.r, soll, von, rampe);
        if (b.enge) { b.enge.forEach((x, i) => { const e = i % 3 ? nah.w : 1 - nah.w; if (Math.abs(e - x.v1) > .003) fahre(x, e, von, RAMPE); }); }
      }
    }
    /* bau/antippen/einzeldatei.py liest die Dateinamen aus der letzten Schleife „const n of reihe“ vor dieser Adresse (adressen.py prüft es) */
    async function hole(n) {
      const a = await U.fetch('ton/' + n + '.m4a'); if (!a.ok) throw new Error('Ton fehlt: ' + n);
      const roh = await a.arrayBuffer(); if (stueck[n]) return; const puffer = await new Promise((j, x) => ctx.decodeAudioData(roh, j, e => x(e || new Error('Ton nicht lesbar: ' + n)))), laut = ctx.createGain(); laut.gain.value = 0; laut.connect(haupt);
      const b = { puffer, r: regler(laut.gain, 0), ein: laut, q: null, leise: 0, seit: 0, ende: 0 };
      if (n === 'naehe' && ctx.createChannelSplitter) {   /* links Urfa, rechts İzmir: Die Seite schiebt beide zusammen */
        const s = ctx.createChannelSplitter(2), m = ctx.createChannelMerger(2);
        b.enge = [0, 1, 2, 3].map(i => { const x = ctx.createGain(), w = breite(0).w, e = i % 3 ? w : 1 - w; x.gain.value = e; s.connect(x, i >> 1); x.connect(m, 0, i & 1); return regler(x.gain, e); }); m.connect(laut); b.ein = s;
      }
      if (stueck[n]) return; stueck[n] = b; mische();
    }
    /* Ein Stück nach dem anderen, zuerst, was gerade klingen soll. Hängt eines, beginnt nach 8 s das nächste daneben */
    function lade() {
      if (!an || gerade) return;
      const jetzt = ziele(o.lage(), seite); reihe.sort((a, b) => jetzt[b] - jetzt[a]);
      const n = reihe.find(m => !stueck[m] && !akte[m].holt && !akte[m].wartet); if (!n) return;
      const a = akte[n], los = gerade = {}, weiter = () => { if (gerade === los) { gerade = null; lade(); } };
      a.holt = los; U.setTimeout(weiter, HAENGT);
      hole(n).then(() => { if (a.holt === los) a.holt = false; }, e => {
        if (a.holt !== los) return; const r = runde; a.holt = false; a.mal++;   /* eine alte Anfrage aus dem Funkloch zählt nicht mehr */ if (o.fehler) o.fehler(e); if (!an) return;
        if (!NAMEN.some(m => stueck[m]) && NAMEN.every(m => akte[m].mal > WIEDER)) return schalte(false);
        a.wartet = true; U.setTimeout(() => { if (runde === r) { a.wartet = false; lade(); } }, a.mal > WIEDER ? DANACH : ABSTAND * Math.pow(2, a.mal - 1));
      }).then(weiter);
    }
    function ladeNeu() { runde++; for (const n of NAMEN) akte[n] = Object.assign(akte[n] || { holt: false }, { mal: 0, wartet: false }); lade(); }
    if (U.addEventListener) U.addEventListener('online', () => { if (!an || !ctx) return; for (const n of NAMEN) if (akte[n]) akte[n].holt = false; gerade = null; ladeNeu(); });
    function schalte(neu) {
      an = !!neu; leerAb = -1; wartet = false;
      if (an && !ctx) { const K = U.AudioContext || U.webkitAudioContext; if (!K) an = false; else { ctx = new K(); haupt = ctx.createGain(); haupt.gain.value = 0; haupt.connect(ctx.destination); if ('onstatechange' in ctx) ctx.onstatechange = () => wache(false); } }
      melde(an);
      if (!ctx) return;
      const t = ctx.currentTime, p = haupt.gain; U.clearInterval(uhr);
      if (an) {
        try { if (U.navigator && U.navigator.audioSession) U.navigator.audioSession.type = 'playback'; } catch (e) { /* nur neuere iPhones */ }
        wecke(WECKEN * 1.5); p.cancelScheduledValues(t); p.setValueAtTime(0, t); p.linearRampToValueAtTime(PEGEL, t + .02);
        seite = ziele(o.lage(), 'vor').seite; sperre = 0; anAb = t; uhr = U.setInterval(mische, TAKT); mische();
        ladeNeu();
      } else {
        p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(0, t + .03);
        for (const n in stueck) { const b = stueck[n]; if (b.q) { b.q.stop(b.seit > t ? 0 : t + .04); b.q = null; b.ende = t + .03; } }
        U.setTimeout(() => { if (!an && ctx) ctx.suspend(); }, 120);
      }
    }
    if (U.document && U.document.addEventListener) U.document.addEventListener('visibilitychange', () => { if (ctx && an) { if (U.document.hidden) ctx.suspend(); else wecke(WECKEN * 1.5); } });
    return {
      schalte, wechsle: () => schalte(!zeigt), an: () => zeigt,
      wartet: () => wartet, zustand: () => ({ an: zeigt, wartet, seite, sperre, zustand: ctx && ctx.state, ziele: ziele(o.lage(), seite), laeuft: NAMEN.filter(n => stueck[n] && stueck[n].q), laut: Object.fromEntries(NAMEN.filter(n => stueck[n]).map(n => [n, +wert(stueck[n].r, ctx.currentTime).toFixed(2)])), dauer: Object.fromEntries(NAMEN.filter(n => stueck[n]).map(n => [n, +stueck[n].puffer.duration.toFixed(3)])), haupt, ctx })
    };
  }
  CiglokTon.ziele = ziele; CiglokTon.breite = breite; CiglokTon.MASS = MASS; CiglokTon.WERTE = { VOR, START, AUS, STILLE, RAMPE, TAKT, PEGEL };
  if (typeof module === 'object' && module.exports) module.exports = CiglokTon; else welt.CiglokTon = CiglokTon;
})(typeof window === 'undefined' ? globalThis : window);
