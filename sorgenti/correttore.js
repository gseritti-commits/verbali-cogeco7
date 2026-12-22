"use strict";
/* Corregge gli errori sicuri mentre si scrive. Lavora sul dispositivo: il testo non va in rete.
   Di nomi, ruoli e cantieri sistema solo le maiuscole. Nel dubbio non tocca nulla: codici, email e parole ambigue ("necessita", "pero", "unita") restano come scritti.
   Lo stesso file è in app-autonoma/ e in static/: se lo modifichi, copialo anche nell'altra cartella. */
(() => {
  const CAMPI = ["titolo", "luogo", "note", "discussione", "decisione", "attivita"];  // testo corrente

  const NOMI = ["nome", "responsabile", "presiede", "verbalizzante"], INIZIALE = ["ruolo", "centro_nome"];
  const ABBREVIAZIONI = /^(ing|ingg|arch|geom|dott|prof|avv|rag|sig|sigg|spett|egr|gent|prot|art|artt|pag|pagg|fig|tab|all|alleg|rif|fatt|tel|cell|num|nr|ecc|etc|es|cfr|cap|circ|resp|amm|uff|dir|segr|max|min|approx|tecn|cant|lott|scad|prec|succ|segg|cod|matr|prov|loc|vic|ca|co|ns|vs|ss|sez|par|tot|ingegn|commiss|contr|subapp|coord|perc)$/i;
  const UNITA = /^(mq|mc|ml|kg|km|cm|mm|kw|kwh)$/;
  const ESTENSIONI = /^(pdf|docx?|xlsx?|pptx?|txt|csv|zip|rar|jpe?g|png|dwg|dxf|ifc|rvt|p7m|xml|html?|it|com|eu|org|net|gov|edu|info)$/;

  const PAROLE = {};
  const coppie = (testo) => testo.trim().split(/\s+/).forEach((x) => { const [da, a] = x.split(">"); PAROLE[da] = a.replace(/_/g, " "); });
  // Accento mancante, sbagliato o scritto con l'apostrofo.
  for (const p of ("perché poiché affinché benché finché giacché nonché sicché cosicché purché anzichè>anziché più può già così cioè perciò "
    + "lunedì martedì mercoledì giovedì venerdì caffè").split(" ")) {
    const giusta = p.split(">").pop(), base = giusta.slice(0, -1), v = giusta.slice(-1).normalize("NFD")[0];
    for (const fine of [v, v + "'", v + "\u0300", v + "\u0301"]) PAROLE[(base + fine).normalize("NFC")] = giusta;
  }
  for (const p of ("attiv possibil responsabil qual quant modal disponibil fattibil prior conform difform prossim util veloc capac opportun comun nov ver ident ent "
    + "funzional puntual autor continu compatibil visibil accessibil viabil agibil festiv pubblic elettric umid profond dens intens regolar irregolar integr periodic "
    + "tempestiv produttiv compless critic legal penal mensil annual final formal total local eventual special potenzial professional operativ tracciabil sostenibil "
    + "affidabil contabil univers celer estrem indenn anzian liquid reddittiv redditiv economic").split(" ").map((x) => x + "it")
    .concat("societ", "propriet", "variet", "facolt", "libert", "difficolt", "citt")) {
    for (const fine of ["a", "a'", "á", "ò", "ó", "è", "é", "ì", "ù"]) PAROLE[p + fine] = p + "à";
  }
  for (const p of ["unit", "stabilit", "necessit", "met", "et"]) PAROLE[p + "a'"] = p + "à";
  PAROLE["unitò"] = "unità";
  delete PAROLE["verita"]; PAROLE["verita"] = "verità";
  coppie(`
    giò>già puó>può perció>perciò piú>più é>è e'>è cioé>cioè pò>po' pó>po' nè>né sè>sé li'>lì la'>là si'>sì giu'>giù pero'>però
    nn>non cmq>comunque xke>perché xché>perché xchè>perché daccordo>d'accordo
    propio>proprio propia>propria propietà>proprietà propietario>proprietario pultroppo>purtroppo sopratutto>soprattutto
    sufficente>sufficiente sufficenti>sufficienti insufficente>insufficiente efficente>efficiente efficenti>efficienti efficenza>efficienza
    conoscienza>conoscenza eccezzione>eccezione eccezzionale>eccezionale ingegniere>ingegnere metereologico>meteorologico metereologiche>meteorologiche
    accellerare>accelerare accellerazione>accelerazione accellerato>accelerato areoporto>aeroporto aereoporto>aeroporto esigienza>esigenza esigienze>esigenze
    sopraluogo>sopralluogo sopraluoghi>sopralluoghi soprallugo>sopralluogo apalto>appalto apalti>appalti subapalto>subappalto subapalti>subappalti
    commitente>committente comittente>committente commitenza>committenza comissione>commissione aprovato>approvato aprovata>approvata aprovare>approvare aprovazione>approvazione
    progeto>progetto progeti>progetti fatura>fattura fature>fatture setimana>settimana setimane>settimane
    riunone>riunione riuinione>riunione riunioen>riunione riuniione>riunione verbael>verbale vebale>verbale cantire>cantiere cantiree>cantiere cantierre>cantiere
    lavroi>lavori laovri>lavori lavorii>lavori lavrori>lavori reponsabile>responsabile responsabbile>responsabile resposabile>responsabile
    scadneza>scadenza consenga>consegna consgena>consegna fornitroe>fornitore preventvo>preventivo preventio>preventivo
    quetso>questo qeusto>questo qusto>questo quetsa>questa qunado>quando qaundo>quando anceh>anche anhce>anche ceh>che nno>non perceh>perché perhcé>perché
    dela>della dele>delle dlela>della comunqe>comunque comuqnue>comunque`);

  const comeScritta = (da, a) => (da.length > 1 && da === da.toUpperCase() && /\p{L}{2}/u.test(da) ? a.toUpperCase()
    : /^\p{Lu}/u.test(da) ? a[0].toUpperCase() + a.slice(1) : a);

  function parola(w) {
    if (/^(NN|CMQ)$/.test(w)) return w;
    const p = w.toLowerCase().replace(/[’`´]$/, "'").normalize("NFC");
    if (Object.hasOwn(PAROLE, p)) return comeScritta(w, PAROLE[p]);
    const verbo = p.match(/^(\p{L}{2,}[rt])([ao])'$/u);  // sara' → sarà, attivita' → attività, faro' → farò
    if (verbo && !(verbo[1].endsWith("t") && verbo[2] === "o")) return comeScritta(w, verbo[1] + (verbo[2] === "a" ? "à" : "ò"));
    if (/^\p{L}\p{Ll}{3,}\p{Lu}$/u.test(w)) return w.slice(0, -1) + w.slice(-1).toLowerCase();  // schemA
    if (/^\p{Lu}{2}\p{Ll}{3,}$/u.test(w)) return w[0] + w.slice(1).toLowerCase();  // RIunione
    return w;
  }

  function pezzo(t, cambi, primo) {
    const segna = (da, a) => { if (da !== a) cambi.set(da.trim(), a.trim()); return a; };
    t = t.replace(/(^|[^\p{L}\p{N}])(qual)['’]\s?(è|é|era|e['’])(?![\p{L}\p{N}])/giu, (x, prima, q, v) => prima + segna(x.slice(prima.length), `${q} ${/^e.?$|é/i.test(v) ? "è" : v}`));
    t = t.replace(/(^|[^\p{L}\p{N}])((?:qualc|ness)?un)['’]altro(?![\p{L}\p{N}])/giu, (x, prima, u) => prima + segna(x.slice(prima.length), `${u} altro`));
    t = t.replace(/(^|[^\p{L}\p{N}])(un po)(?![\p{L}\p{N}'’`´])/giu, (x, prima, u) => prima + segna(u, u + "'"));
    t = t.replace(/(^|[^\p{L}\p{N}])c['’]e(?:['’])?(?![\p{L}\p{N}])/gu, (x, prima) => prima + segna(x.slice(prima.length), "c'è"));
    t = t.replace(/(^|[^\p{L}\p{N}])((?:l|un|d|dell|all|nell|sull|dall|quest|quell)['’]) +(?=\p{L})/giu, "$1$2");
    t = t.replace(/\p{L}+(?:['’`´](?![\p{L}\p{N}]))?/gu, (w, dove) => {
      const prima = t[dove - 1] ?? "", dopo = t[dove + w.length] ?? "";
      if (/[\p{N}_/\\-]/u.test(prima) || /[\p{N}_/\\-]/u.test(dopo)) return w;  // parte di un codice
      if (/['’`´]$/.test(w) && /['‘"“]/.test(prima)) return w;                      // parola tra virgolette semplici
      return accettate.has(w.toLowerCase()) ? w : segna(w, parola(w));
    });
    t = t.replace(/(^|[^\p{L}\p{N}'’])(il|la|di|che|per|con|del|della|un|una|in|non) +\2(?![\p{L}\p{N}'’])/giu, (x, prima, w) => prima + segna(x.slice(prima.length), w));
    t = t.replace(/(\S)[ \t]{2,}(?=\S)/g, "$1 ");
    t = t.replace(/([^\s.,;:!?])[ \t]+([,;:!?]|\.(?![.\p{L}\p{N}]))/gu, "$1$2");
    t = t.replace(/([\p{L}\p{N})]{2}[,;:!?])(?=\p{L})/gu, "$1 ");
    t = t.replace(/(\p{Ll}{3}\.)(?=\p{Lu}\p{Ll})/gu, "$1 ");
    t = t.replace(/(\p{L}{3}\.)(\p{Ll}+)(?=\s)/gu, (x, a, w) => (ESTENSIONI.test(w) ? x : `${a} ${w}`));
    return maiuscole(t, primo);
  }

  /** Maiuscola all'inizio del testo, di ogni riga e dopo . ; : ! ? … (non dopo la virgola). */
  function maiuscole(t, primo = true) {
    const alza = (x, prima, l, resto) => (UNITA.test(l + resto) ? x : prima + l.toUpperCase());
    for (let giro = 0; giro < 2; giro++) {  // due giri: una frase di una sola lettera ("È.") è vista al secondo
      t = t.replace(/(\S)([.;:!?…]+["”»)]?\s+["“«(]?)(\p{Ll})(?![\p{Lu}\p{N}]|\.\p{L})(?=(\p{L}*))/gu, (x, c, punto, l, resto, dove) => {
        if (/^\.["”»)]?\s/.test(punto) && !finisceFrase(t.slice(0, dove + 1))) return x;
        return alza(x, c + punto, l, resto);
      });
    }
    return t.split("\n").map((r, n) => (n === 0 && !primo ? r
      : r.replace(/^(\s*(?:[-•*–]\s*|\d{1,2}[.)]\s+)?["“«(]?)(\p{Ll})(?![\p{Lu}\p{N}]|\.\p{L})(?=(\p{L}*))/u, alza))).join("\n");
  }

  /** Il punto di un'abbreviazione ("geom.", "S.r.l.") non chiude la frase. */
  function finisceFrase(prima) {
    const w = prima.match(/[\p{L}\p{N}]*$/u)[0];
    return !ABBREVIAZIONI.test(w) && !/^[a-z]$/i.test(w);
  }

  /** Nomi di persona: maiuscola a ogni parola scritta tutta in minuscolo. */
  const nomi = (testo) => (testo.includes("@") ? testo : testo.replace(/[\p{L}\p{M}]+/gu, (w) => (w === w.toLowerCase() ? w[0].toUpperCase() + w.slice(1) : w)));
  /** Ruolo, azienda, cantiere: solo la prima lettera. */
  const iniziale = (testo) => testo.replace(/^(\s*)(\p{Ll})(?=[\p{Ll}\s'’])/u, (x, s, l) => s + l.toUpperCase());

  /** Restituisce il testo corretto e l'elenco delle parole cambiate. */
  function correggi(testo, primo = true) {
    const cambi = new Map();
    const nuovo = testo.split(/(\S*(?:@|:\/\/|www\.)\S*)/i).map((x, i, p) => (i % 2 ? x : pezzo(x, cambi, i ? /[.;:!?…]$/.test(p[i - 1]) : primo))).join("");
    return { testo: nuovo, cambi: [...cambi] };
  }

  // ---------------------------------------------------------------- nei campi del modulo

  // Parole che l'utente vuole così: non si toccano più, nemmeno nei prossimi verbali.
  const RICORDO = "parole-accettate";
  const accettate = new Set((() => { try { return JSON.parse(localStorage.getItem(RICORDO)) || []; } catch { return []; } })());
  function accetta(parole) {
    parole.forEach((p) => accettate.add(p.toLowerCase()));
    try { localStorage.setItem(RICORDO, JSON.stringify([...accettate].slice(-2000))); } catch { /* vale solo per ora */ }
  }

  const tipo = (c) => c.dataset.c || c.name;
  const libero = (c) => !c.matches("textarea, input") || c.matches(":disabled");
  const rifiutati = new WeakMap();  // campo -> testo iniziale che, dopo un Annulla, resta com'è
  function sistema(campo, testo, primo) {
    if (CAMPI.includes(campo)) return correggi(testo, primo);
    return { testo: NOMI.includes(campo) ? nomi(testo) : INIZIALE.includes(campo) && primo ? iniziale(testo) : testo, cambi: [] };
  }
  /** Cambia solo il tratto diverso, così il cursore resta dov'era. */
  function scrivi(c, nuovo) {
    const ora = c.value;
    if (nuovo === ora || (c.maxLength > 0 && nuovo.length > c.maxLength)) return false;
    let da = 0, a = 0;
    while (da < Math.min(ora.length, nuovo.length) && ora[da] === nuovo[da]) da++;
    while (a < Math.min(ora.length, nuovo.length) - da && ora[ora.length - 1 - a] === nuovo[nuovo.length - 1 - a]) a++;
    c.setRangeText(nuovo.slice(da, nuovo.length - a), da, ora.length - a, "preserve");
    return true;
  }

  let avviso, timerAvviso, avvisi = 0;
  /** Dice che cosa è cambiato e permette di tornare indietro. modifiche: [{ c, prima, dopo, cambi }] */
  function mostra(modifiche, dopoCambio) {
    if (!modifiche.length) return;
    avvisi++;
    avviso?.remove();
    clearTimeout(timerAvviso);
    avviso = document.createElement("div");
    avviso.className = "correzione";
    avviso.setAttribute("role", "status");
    const cambi = modifiche.flatMap((m) => m.cambi);
    const testo = document.createElement("span"), annulla = document.createElement("button");
    const visti = cambi.slice(0, 3).map(([da, a]) => `${da} → ${a}`).join(", ");
    testo.textContent = visti ? `Corretto: ${visti}${cambi.length > 3 ? ` e altre ${cambi.length - 3}` : ""}` : "Corretti spazi o maiuscole";
    annulla.type = "button";
    annulla.textContent = "Annulla";
    annulla.onmousedown = (e) => e.preventDefault();
    annulla.onclick = () => {
      avviso.remove();
      accetta(cambi.map(([da]) => da));
      for (const { c, prima, dopo } of modifiche) {
        if (!c.isConnected || !c.value.startsWith(dopo)) continue;  // dopo può essere solo l'inizio: intanto si è continuato a scrivere
        c.value = prima + c.value.slice(dopo.length);
        rifiutati.set(c, prima);  // chi annulla vuole il suo testo; quello che scrive dopo si corregge ancora
        dopoCambio(c);
      }
    };
    avviso.append(testo, annulla);
    document.body.append(avviso);
    timerAvviso = setTimeout(() => avviso.remove(), 8000);
  }

  /** Quante lettere separano due parole (aggiunta, tolta, cambiata o scambiata). */
  function distanza(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  /** Dove compare la parola intera, esclusi indirizzi, codici e nomi di file. */
  function dove(testo, parola) {
    const posti = [];
    for (let i = testo.indexOf(parola); i >= 0; i = testo.indexOf(parola, i + parola.length)) {
      const fine = i + parola.length;
      if (/[\p{L}\p{N}_]/u.test((testo[i - 1] ?? "") + (testo[fine] ?? ""))) continue;
      const intorno = testo.slice(0, i).match(/\S*$/)[0] + testo.slice(i).match(/^\S*/)[0];
      if (/[@/\\\d_]|www\.|\p{L}\.\p{L}/iu.test(intorno)) continue;
      posti.push(i);
    }
    return posti;
  }
  const senzaDoppie = (p) => p.replace(/(\p{L})\1/gu, "$1");
  const anagramma = (a, b) => [...a].sort().join("") === [...b].sort().join("");  // rmoa, Roma
  const inizioFrase = (testo, i) => /(^|[.;:!?…]["”»)]?\s+|\n\s*(?:[-•*–]\s*)?)$/.test(testo.slice(0, i));

  /** Sceglie che cosa correggere da sé e che cosa chiedere, fra le parole sconosciute al dizionario. */
  function valuta(testo, errori, cursore) {
    const certe = [], dubbie = [];
    for (const [parola, proposte] of errori) {
      const p = parola.toLowerCase();
      const posti = dove(testo, parola).filter((i) => cursore < i || cursore > i + parola.length);  // non la parola che si sta scrivendo
      if (!posti.length || !proposte.length || accettate.has(p) || parola === parola.toUpperCase()) continue;
      const nome = parola[0] !== p[0] && !posti.some((i) => inizioFrase(testo, i));  // maiuscola a metà frase: forse un nome proprio
      let vicine = proposte.filter((x) => distanza(p, x.toLowerCase()) === 1);
      const soloDoppie = vicine.filter((x) => senzaDoppie(x.toLowerCase()) === senzaDoppie(p));  // finitti → finiti
      if (soloDoppie.length === 1) vicine = soloDoppie;
      if (nome) continue;
      if (vicine.length === 1 && parola.length >= 5 && /^\p{L}+$/u.test(vicine[0])) certe.push([parola, comeScritta(parola, vicine[0])]);
      else if (proposte.some((x) => distanza(p, x.toLowerCase()) <= (parola.length > 7 || parola.length < 5 ? 2 : 1) || anagramma(p, x.toLowerCase()))) dubbie.push([parola, proposte.slice(0, 3).map((x) => comeScritta(parola, x))]);
    }
    return { certe, dubbie };
  }
  const sostituisci = (testo, da, a) => dove(testo, da).reverse().reduce((t, i) => t.slice(0, i) + a + t.slice(i + da.length), testo);

  /** Elenca sotto il campo le parole incerte, con le proposte da toccare. */
  function proponi(c, dubbie, dopoCambio) {
    const posto = c.closest("label") ?? c;
    const vecchio = posto.nextElementSibling?.matches(".proposte") ? posto.nextElementSibling : null;
    const firma = JSON.stringify(dubbie);
    if ((vecchio?.dataset.firma ?? "[]") === firma) return;
    vecchio?.remove();
    if (!dubbie.length) return;
    const riquadro = document.createElement("div");
    riquadro.className = "proposte";
    riquadro.dataset.firma = firma;
    riquadro.onmousedown = (e) => e.preventDefault();  // il campo resta attivo: il clic non va perso
    const bottone = (testo, fai) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = testo;
      b.onclick = fai;
      return b;
    };
    for (const [parola, proposte] of dubbie.slice(0, 8)) {
      const riga = document.createElement("p"), forte = document.createElement("strong");
      const via = () => { riga.remove(); if (!riquadro.children.length) riquadro.remove(); };
      forte.textContent = parola;
      riga.append(forte, " forse: ", ...proposte.map((x) => bottone(x, () => { if (scrivi(c, sostituisci(c.value, parola, x))) dopoCambio(c); via(); })),
        bottone("Va bene così", () => { accetta([parola]); via(); }));
      riquadro.append(riga);
    }
    posto.after(riquadro);
  }

  /** Corregge mentre si scrive, quando si esce da un campo e, con correggiTutto, anche il testo già presente.
      ortografia: funzione facoltativa che restituisce le parole sconosciute di ogni testo. */
  function collega(form, dopoCambio, ortografia) {
    const attese = new Map();  // campo -> timer del prossimo controllo
    const incorso = new Set(), pause = new Map();

    async function dizionario(campi) {
      campi = campi.filter((c) => c.isConnected && !libero(c) && CAMPI.includes(tipo(c)));
      if (!ortografia || !campi.length) return [];
      const errori = await ortografia(campi.map((c) => c.value)).catch(() => null);
      if (!errori) return [];
      const modifiche = [];
      campi.forEach((c, i) => {
        if (!c.isConnected || libero(c)) return;
        const prima = c.value;
        const { certe, dubbie } = valuta(prima, errori[i], document.activeElement === c ? c.selectionStart : -1);
        const dopo = certe.reduce((t, [da, a]) => sostituisci(t, da, a), prima);
        if (scrivi(c, dopo)) { dopoCambio(c); modifiche.push({ c, prima, dopo, cambi: certe }); }
        proponi(c, dubbie, dopoCambio);
      });
      return modifiche;
    }
    function controlla(c) {
      clearTimeout(attese.get(c));
      attese.delete(c);
      const p = dizionario([c]).then((m) => mostra(m, dopoCambio)).finally(() => incorso.delete(p));
      incorso.add(p);
    }
    function regole(c, fino = c.value.length, vivo = false, soloMaiuscole = false) {
      const prima = c.value.slice(0, fino), resto = c.value.slice(fino), fermo = rifiutati.get(c) ?? "";
      let da = 0;
      while (da < fermo.length && da < fino && fermo[da] === prima[da]) da++;
      const tenuto = prima.slice(0, da), primo = !tenuto.trim() || /([.;:!?…]["”»)]?\s*|\n\s*)$/.test(tenuto), nuovo = prima.slice(da);
      const esito = soloMaiuscole && CAMPI.includes(tipo(c)) ? { testo: maiuscole(nuovo, primo), cambi: [] } : sistema(tipo(c), nuovo, primo);
      const testo = tenuto + esito.testo, { cambi } = esito;
      if (testo === prima || !scrivi(c, testo + resto)) return null;
      if (vivo) c.setSelectionRange(testo.length, testo.length);
      dopoCambio(c);
      return { c, prima, dopo: testo, cambi };
    }

    form.addEventListener("input", (e) => {
      const c = e.target;
      if (!c.matches("textarea, input") || libero(c)) return;
      // Finita una parola (spazio, a capo, virgola) si sistema quello che precede il cursore.
      const scritto = [...CAMPI, ...NOMI, ...INIZIALE].includes(tipo(c)) && !e.isComposing && /^insert/.test(e.inputType ?? "");
      if (scritto && c.selectionStart === c.selectionEnd && /[\s,;!?]$/.test(c.value.slice(0, c.selectionStart))) {
        const m = regole(c, c.selectionStart, true);
        if (m) mostra([m], dopoCambio);
      }
      // A una breve pausa basta la maiuscola: la parola potrebbe non essere finita.
      clearTimeout(pause.get(c));
      if (scritto) {
        pause.set(c, setTimeout(() => {
          if (!c.isConnected || libero(c) || document.activeElement !== c || c.selectionStart !== c.selectionEnd) return;
          const m = regole(c, c.selectionStart, true, true);
          if (m) mostra([m], dopoCambio);
        }, 400));
      }
      if (ortografia && CAMPI.includes(tipo(c))) {
        clearTimeout(attese.get(c));
        attese.set(c, setTimeout(() => controlla(c), 700));
      }
    });
    form.addEventListener("change", (e) => {
      const c = e.target;
      if (libero(c)) return;
      const m = regole(c);
      // Dopo un attimo: se si è usciti premendo un pulsante, l'avviso non deve comparirgli sopra.
      // Se intanto ne è uscito un altro vale quello: Annulla deve riguardare l'ultima correzione.
      const n = avvisi;
      if (m) setTimeout(() => { if (c.isConnected && n === avvisi) mostra([m], dopoCambio); }, 300);
      controlla(c);
    });

    /** Rivede tutto il verbale, anche quello scritto in passato. Restituisce quante parole o campi ha cambiato. */
    async function correggiTutto() {
      const campi = [...form.querySelectorAll("textarea, input")].filter((c) => !libero(c) && c.value);
      attese.forEach((t) => clearTimeout(t));
      attese.clear();
      pause.forEach((t) => clearTimeout(t));
      const modifiche = campi.map((c) => regole(c)).filter(Boolean);
      // Se il dizionario tarda non blocca il salvataggio.
      const altre = await Promise.race([dizionario(campi), new Promise((ok) => { setTimeout(ok, 4000, []); })]);
      await Promise.race([Promise.allSettled([...incorso]), new Promise((ok) => { setTimeout(ok, 1000); })]);
      for (const m of altre) {
        const gia = modifiche.find((x) => x.c === m.c);
        if (gia) { gia.dopo = m.dopo; gia.cambi.push(...m.cambi); } else modifiche.push(m);
      }
      mostra(modifiche, dopoCambio);
      return modifiche.length;
    }
    return { correggiTutto };
  }
  window.correttore = { correggi, nomi, collega };
})();
