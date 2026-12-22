"use strict";
// Impaginazione del verbale in PDF e Word, uguale a quella dell'app online. Lavora senza internet.
window.modulo = (() => {
  const BLU = "1257A5", GRIGIO = "7F7F7F", LINEA = "0FB5B9", TESTO = "333333", SFONDO = "EEF8F8", ETICHETTA = "EEF2F7", RIGHE = "A9B4BC";
  const SEZIONI = ["Dati identificativi", "Partecipanti", "Ordine del giorno", "Argomenti trattati e decisioni",
    "Azioni da svolgere", "Note", "Prossima riunione", "Firme"];
  const sezione = (n) => `${n}. ${SEZIONI[n - 1].toUpperCase()}`;
  const paragrafi = (x) => x.split("\n").filter((r) => r.trim());
  const titolo = (a) => a.titolo || "Argomento";

  // ---- contenuto comune
  const testata = (r) => [["Data", dataBreve(r.verbale.data)], ["Stato", r.stato === "bozza" ? "Bozza" : "Definitivo"]];
  const identificativi = (v) => [
    [["Centro di costo", CENTRI[v.centro_tipo]?.[0]], ["Codice", v.centro_codice]],
    [["Denominazione", v.centro_nome]],
    [["Oggetto", v.titolo]],
    [["Data riunione", dataBreve(v.data)], ["Orario", [v.ora_inizio, v.ora_fine].filter(Boolean).join(" – ") + (durata(v) ? ` (${durata(v)})` : "")]],
    [["Luogo", v.luogo]],
    [["Presiede", v.presiede], ["Verbalizza", v.verbalizzante]],
  ].map((riga) => riga.map(([k, x]) => [k, x || "–"]));
  const tabelle = (v, firme = {}) => ({
    partecipanti: [["N.", "Nome e cognome", "Ruolo / azienda", "Presenza"], [1.1, 6.2, 7, 2.7], v.partecipanti.map((p, i) => [`${i + 1}`, p.nome, p.ruolo, PRESENZE[p.presenza]])],
    ordine: [["N.", "Argomento"], [1.5, 15.5], v.argomenti.map((a, i) => [`4.${i + 1}`, titolo(a)])],
    azioni: [["N.", "Attività", "Responsabile", "Scadenza", "Stato"], [1.5, 7.1, 3.8, 2.6, 2],
      v.azioni.map((a, i) => [`A${String(i + 1).padStart(2, "0")}`, a.attivita, a.responsabile || "–", dataBreve(a.scadenza), STATI_AZIONE[a.stato] ?? "Aperta"])],
    firme: [["Ruolo", "Nome e cognome", "Firma"], [4, 6, 7], firmatari(v).map(([k, ruolo, nome]) => [ruolo, nome, firme[k] ? { ...firme[k], img: window.immagineFirma(firme[k]) } : ""])],
  });
  /** Misure in cm della firma, dentro lo spazio della tabella. */
  const misure = (f) => { const s = Math.min(6 / f.w, 1.1 / f.h); return [f.w * s, f.h * s]; };
  const prossima = (v) => (v.prossima_data ? dataLunga(v.prossima_data) + (v.prossima_ora ? `, ore ${v.prossima_ora}` : "") : "Da definire.");
  const proprieta = (r) => `Verbale di riunione${r.numero ? ` ${codiceDocumento(r)} rev. ${r.revisione}` : ""}${r.stato === "bozza" ? " – BOZZA" : ""} - ${r.verbale.titolo}`.slice(0, 250);

  /** Immagini e caratteri sono dentro la pagina: niente rete. */
  const base64 = async (nome) => {
    const x = window.RISORSE?.[nome];
    if (!x) throw new Error("Manca un componente della pagina (" + nome + "): riscarica il file dell'app.");
    return x;
  };
  const file = async (nome) => {
    const b = atob((await base64(nome)).split(",")[1]), u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return new Blob([u]);
  };

  // ---------------------------------------------------------------- PDF
  const cm = 72 / 2.54, A4 = [595.28, 841.89], LARGO = 17 * cm, INTERLINEA = 1.4 / 1.219;
  // Le parole lunghissime (indirizzi web, codici) possono andare a capo.
  const t = (x) => x.replace(/\S{24,}/g, (p) => p.replace(/(.{12})(?=.)/gu, "$1\u200b"));
  const scritta = (x, fontSize = 9, color = TESTO, altro = {}) => ({ text: t(x), fontSize, color: "#" + color, lineHeight: INTERLINEA, ...altro });
  const griglia = {
    hLineWidth: () => .5, vLineWidth: () => .5, hLineColor: () => "#" + RIGHE, vLineColor: () => "#" + RIGHE,
    paddingLeft: () => 6, paddingRight: () => 6, paddingTop: () => 3, paddingBottom: () => 3,
  };
  const larghezze = (l) => l.map((w) => w * cm - 12.5);
  const etichetta = (x) => scritta(x, 8, BLU, { bold: true, fillColor: "#" + ETICHETTA });

  const sezionePdf = (n) => ({
    stack: [
      { canvas: [{ type: "rect", x: 0, y: 0, w: LARGO, h: 18, color: "#" + BLU }], headlineLevel: 90 },
      { text: sezione(n), bold: true, fontSize: 9.5, color: "#ffffff", margin: [6, -14.8, 0, 8.5] },
    ], margin: [0, n === 1 ? 0 : 10, 0, 0],
  });
  const tabellaPdf = ([testa, larghe, righe], altezza) => ({
    table: {
      headerRows: 1, dontBreakRows: righe.every((r) => r.every((x) => !(x.length >= 900))), widths: larghezze(larghe),
      heights: altezza ? (i) => (i ? altezza * cm : "auto") : "auto",
      body: [testa.map(etichetta), ...righe.map((r) => r.map((x) => (x.img ? { image: x.img, width: misure(x)[0] * cm, height: misure(x)[1] * cm, alignment: "center" } : scritta(x, 8.5, TESTO, altezza ? { margin: [0, x.length > 60 ? 0 : 9, 0, 0] } : {}))))],
    }, layout: griglia,
  });
  const datiPdf = (righe) => ({
    table: {
      widths: larghezze([3.4, 5.1, 3.4, 5.1]), dontBreakRows: true,
      body: righe.map((c) => (c.length === 1 ? [etichetta(c[0][0]), scritta(c[0][1], 8.5, TESTO, { colSpan: 3 }), "", ""] : c.flatMap(([k, x]) => [etichetta(k), scritta(x, 8.5)]))),
    }, layout: griglia,
  });
  const decisionePdf = (n, x) => ({
    table: { widths: [LARGO - 19.5], body: [[{ ...scritta(""), text: [{ text: `Decisione D4.${n}: `, bold: true, color: "#" + BLU }, t(x)], fillColor: "#" + SFONDO }]] },
    layout: { hLineWidth: () => 0, vLineWidth: (i) => (i ? 0 : 3), vLineColor: () => "#" + LINEA, paddingLeft: () => 9, paddingRight: () => 6, paddingTop: () => 3, paddingBottom: () => 2 },
    margin: [1.5, 3, 0, 8],
  });

  let caratteri = null;
  async function creaPdf(r, imp) {
    const [logo, sette, tenue] = await Promise.all(["logo", "sette", "sette_tenue"].map((n) => base64(`img/${n}.png`)));
    caratteri ??= Promise.all(["Regular", "Bold"].map((n) => base64(`lib/Montserrat-${n}.ttf`))).then(([a, b]) => ({ a: a.split(",")[1], b: b.split(",")[1] }));
    const { a, b } = await caratteri.catch((e) => { caratteri = null; throw e; });
    const v = r.verbale, tab = tabelle(v, pulisciFirme(r.firme));
    const righePie = imp.recapiti ? imp.recapiti.split("\n").reduce((s, x) => s + Math.max(1, Math.ceil(x.length / 135)), 0) : 0;
    const alto = righePie * 9.1, base = Math.max(.7 * cm + alto, 1.2 * cm), sotto = Math.max(base + .8 * cm, 3 * cm);

    const contenuto = [sezionePdf(1), datiPdf(identificativi(v))];
    for (const [n, x] of [[2, tab.partecipanti], [3, tab.ordine]]) contenuto.push(sezionePdf(n), x[2].length ? tabellaPdf(x) : scritta("Non indicati."));
    contenuto.push(sezionePdf(4));
    v.argomenti.forEach((x, i) => {
      contenuto.push(scritta(`4.${i + 1}  ${titolo(x)}`, 9.5, BLU, { bold: true, margin: [0, i ? 4 : 2, 0, 3], headlineLevel: 60 }));
      contenuto.push(...paragrafi(x.discussione).map((y) => scritta(y, 9, TESTO, { margin: [0, 0, 0, 4] })));
      if (x.decisione) contenuto.push(decisionePdf(i + 1, x.decisione));
    });
    if (!v.argomenti.length) contenuto.push(scritta("Non indicati."));
    contenuto.push(sezionePdf(5), v.azioni.length ? tabellaPdf(tab.azioni) : scritta("Nessuna."));
    contenuto.push(sezionePdf(6), ...(v.note ? paragrafi(v.note) : ["Nessuna."]).map((y) => scritta(y, 9, TESTO, { margin: [0, 0, 0, 4] })));
    contenuto.push(sezionePdf(7), scritta(prossima(v)));
    // Poche firme restano insieme; se sono tante la tabella continua nella pagina dopo.
    const firme = [sezionePdf(8), tabellaPdf(tab.firme, 1.2)];
    contenuto.push(...(tab.firme[2].length <= 10 ? [{ unbreakable: true, stack: firme }] : firme));

    const documento = {
      pageSize: "A4", pageMargins: [2 * cm, 1 * cm + 1.6 * cm + 17, 2 * cm, sotto], language: "it",
      info: { title: proprieta(r), author: v.verbalizzante || imp.azienda },
      defaultStyle: { font: "Montserrat", fontFeatures: { liga: false } },
      header: (pag, tot) => ({
        margin: [2 * cm, 1 * cm, 2 * cm, 0], layout: { ...griglia, paddingTop: () => 3, paddingBottom: () => 3 },
        table: {
          widths: larghezze([5, 6.2, 5.8]), body: [[
            { image: "logo", fit: [4.4 * cm, 1.6 * cm], alignment: "center" },
            { text: "VERBALE DI RIUNIONE", bold: true, fontSize: 11, color: "#" + BLU, alignment: "center", margin: [0, 12, 0, 0] },
            { margin: [0, 3, 0, 0], stack: [...testata(r), ["Pagina", `${pag} di ${tot}`]].map(([k, x]) => ({ ...scritta("", 7.5), text: [{ text: k + ": ", bold: true, color: "#" + BLU }, x] })) },
          ]],
        },
      }),
      // Disegnato come sfondo: nel "footer" di pdfmake le posizioni assolute finiscono fuori dal foglio.
      background: (pag) => ({ stack: [
        { text: imp.azienda, bold: true, fontSize: 8, color: "#" + GRIGIO, absolutePosition: { x: 2 * cm, y: A4[1] - base - 14 } },
        { canvas: [{ type: "line", x1: 0, y1: 0, x2: A4[0] - 4.5 * cm, y2: 0, lineWidth: 1, lineColor: "#" + LINEA }], absolutePosition: { x: 2 * cm, y: A4[1] - base } },
        { text: imp.recapiti, fontSize: 6.5, color: "#" + GRIGIO, lineHeight: INTERLINEA, absolutePosition: { x: 2 * cm, y: A4[1] - base + 3 } },
        { image: pag === 1 ? "tenue" : "sette", width: 1.9 * cm, absolutePosition: { x: A4[0] - 2.4 * cm, y: A4[1] - 2.6 * cm } },
      ] }),
      content: contenuto,
      images: { logo, sette, tenue },
      // Un titolo non resta da solo in fondo alla pagina.
      pageBreakBefore: (nodo) => Boolean(nodo.headlineLevel) && nodo.startPosition.top > A4[1] - sotto - nodo.headlineLevel,
    };
    return new Promise((ok, no) => {
      try {
        pdfMake.createPdf(documento, undefined, { Montserrat: { normal: "n.ttf", bold: "g.ttf", italics: "n.ttf", bolditalics: "g.ttf" } }, { "n.ttf": a, "g.ttf": b }).getBlob(ok);
      } catch (e) { no(e); }
    });
  }

  // ---------------------------------------------------------------- Word
  async function creaWord(r, imp) {
    const D = window.docx, v = r.verbale, tab = tabelle(v, pulisciFirme(r.firme)), dxa = (c) => Math.round(c * 567);
    const [logo, sette, tenue] = await Promise.all(["logo", "sette", "sette_tenue"].map(async (n) => (await file(`img/${n}.png`)).arrayBuffer()));
    const px = (c) => Math.round(c / 2.54 * 96);
    const run = (text, punti = 9, color = TESTO, bold = false) => new D.TextRun({ text, size: punti * 2, color, bold });
    const par = (children, altro = {}) => new D.Paragraph({ children, ...altro });
    const stretto = (sopra = 2, sotto = 2) => ({ spacing: { before: sopra * 20, after: sotto * 20 } });
    const distanza = (punti = 2) => new D.Paragraph({ children: [], spacing: { before: 0, after: 0, line: punti * 20, lineRule: D.LineRuleType.EXACT } });
    const riga = { style: D.BorderStyle.SINGLE, size: 4, color: RIGHE }, niente = { style: D.BorderStyle.NONE, size: 0, color: "auto" };
    const bordi = (b) => ({ top: b, bottom: b, left: b, right: b, insideHorizontal: b, insideVertical: b });
    const cella = (children, larga, altro = {}) => new D.TableCell({ children, width: { size: dxa(larga), type: D.WidthType.DXA }, verticalAlign: D.VerticalAlign.CENTER, margins: { left: 108, right: 108 }, ...altro });
    const tabella = (rows, larghe, b = riga) => new D.Table({
      rows, columnWidths: larghe.map(dxa), width: { size: larghe.reduce((s, x) => s + dxa(x), 0), type: D.WidthType.DXA },
      indent: { size: 0, type: D.WidthType.DXA }, layout: D.TableLayoutType.FIXED, borders: bordi(b),
    });
    const chiara = { shading: { type: D.ShadingType.CLEAR, color: "auto", fill: ETICHETTA } };
    const et = (x, larga, keepNext) => cella([par([run(x, 8, BLU, true)], { ...stretto(), keepNext })], larga, chiara);
    const segno = (f) => new D.ImageRun({ type: "png", data: Uint8Array.from(atob(f.img.split(",")[1]), (c) => c.charCodeAt(0)), transformation: { width: px(misure(f)[0]), height: px(misure(f)[1]) } });
    const val = (x, larga, altro, keepNext) => cella([par([x.img ? segno(x) : run(x, 8.5)], { ...stretto(), keepNext })], larga, altro);
    const elenco = ([testa, larghe, righe], altezza) => [tabella([
      new D.TableRow({ tableHeader: true, cantSplit: true, children: testa.map((x, i) => et(x, larghe[i], true)) }),
      ...righe.map((q) => new D.TableRow({ cantSplit: true, height: altezza ? { value: dxa(altezza), rule: D.HeightRule.ATLEAST } : undefined, children: q.map((x, i) => val(x, larghe[i], {}, Boolean(altezza) && righe.length <= 10)) })),
    ], larghe), distanza()];
    const L = [3.4, 5.1, 3.4, 5.1];
    const dati = tabella(identificativi(v).map((c) => new D.TableRow({
      cantSplit: true, children: c.length === 1 ? [et(c[0][0], L[0]), val(c[0][1], 13.6, { columnSpan: 3 })] : c.flatMap(([k, x], i) => [et(k, L[i * 2]), val(x, L[i * 2 + 1])]),
    })), L);
    const titoloSezione = (n) => par([new D.TextRun({ text: sezione(n) })], { heading: D.HeadingLevel.HEADING_1, shading: { type: D.ShadingType.CLEAR, color: "auto", fill: BLU } });
    const testo = (x) => par([run(x)], { spacing: { after: 80, line: 276 } });

    const corpo = [titoloSezione(1), dati, distanza()];
    for (const [n, x] of [[2, tab.partecipanti], [3, tab.ordine]]) corpo.push(titoloSezione(n), ...(x[2].length ? elenco(x) : [testo("Non indicati.")]));
    corpo.push(titoloSezione(4));
    v.argomenti.forEach((x, i) => {
      corpo.push(par([new D.TextRun({ text: `4.${i + 1}  ${titolo(x)}` })], { heading: D.HeadingLevel.HEADING_2 }), ...paragrafi(x.discussione).map(testo));
      if (x.decisione) {
        corpo.push(par([run(`Decisione D4.${i + 1}: `, 9, BLU, true), ...x.decisione.split("\n").map((y, k) => new D.TextRun({ text: y, size: 18, color: TESTO, break: k ? 1 : 0 }))], {
          indent: { left: dxa(.35) }, spacing: { before: 80, after: 160, line: 276 }, border: { left: { style: D.BorderStyle.SINGLE, size: 24, space: 6, color: LINEA } },
          shading: { type: D.ShadingType.CLEAR, color: "auto", fill: SFONDO },
        }));
      }
    });
    if (!v.argomenti.length) corpo.push(testo("Non indicati."));
    corpo.push(titoloSezione(5), ...(v.azioni.length ? elenco(tab.azioni) : [testo("Nessuna.")]));
    corpo.push(titoloSezione(6), ...(v.note ? paragrafi(v.note) : ["Nessuna."]).map(testo));
    corpo.push(titoloSezione(7), testo(prossima(v)), titoloSezione(8), ...elenco(tab.firme, 1.2));

    const centrato = { alignment: D.AlignmentType.CENTER, ...stretto() };
    const alta = () => new D.Header({ children: [tabella([new D.TableRow({ children: [
      cella([par([new D.ImageRun({ type: "png", data: logo, transformation: { width: px(4.4), height: px(4.4 * 237 / 800) } })], centrato)], 5),
      cella([par([run("VERBALE DI RIUNIONE", 11, BLU, true)], centrato)], 6.2),
      cella([...testata(r).map(([k, x]) => par([run(k + ": ", 7.5, BLU, true), run(x, 7.5)], stretto(1, 1))),
        par([run("Pagina: ", 7.5, BLU, true), new D.TextRun({ children: [D.PageNumber.CURRENT, " di ", D.PageNumber.TOTAL_PAGES], size: 15, color: TESTO })], stretto(1, 1))], 5.8),
    ] })], [5, 6.2, 5.8]), distanza(8)] });
    const bassa = (simbolo) => new D.Footer({ children: [tabella([new D.TableRow({ children: [
      cella([par([run(imp.azienda, 8, GRIGIO, true)], { ...stretto(10, 3), border: { bottom: { style: D.BorderStyle.SINGLE, size: 8, space: 1, color: LINEA } } }),
        ...imp.recapiti.split("\n").map((x) => par([run(x, 6.5, GRIGIO)], stretto(0, 0)))], 16.4, { margins: { left: 0, right: 108 } }),
      cella([par([new D.ImageRun({ type: "png", data: simbolo, transformation: { width: px(2), height: px(2) } })], { alignment: D.AlignmentType.RIGHT, ...stretto(0, 0) })], 2.2, { verticalAlign: D.VerticalAlign.BOTTOM, margins: { left: 0, right: 0 } }),
    ] })], [16.4, 2.2], niente), distanza()] });

    return D.Packer.toBlob(new D.Document({
      title: proprieta(r), creator: v.verbalizzante || imp.azienda, lastModifiedBy: v.verbalizzante || imp.azienda,
      styles: { default: {
        document: { run: { font: "Montserrat", size: 18, color: TESTO, language: { value: "it-IT" } } },
        heading1: { run: { font: "Montserrat", size: 19, bold: true, color: "FFFFFF" }, paragraph: { keepNext: true, spacing: { before: 240, after: 100, line: 312 } } },
        heading2: { run: { font: "Montserrat", size: 19, bold: true, color: BLU }, paragraph: { keepNext: true, spacing: { before: 160, after: 60 } } },
      } },
      sections: [{
        properties: { titlePage: true, page: { size: { width: 11906, height: 16838 }, margin: { left: dxa(2), right: dxa(2), top: dxa(1.2), bottom: dxa(2), header: dxa(1), footer: dxa(.6) } } },
        headers: { first: alta(), default: alta() }, footers: { first: bassa(tenue), default: bassa(sette) }, children: corpo,
      }],
    }));
  }

  return { creaDocumento: (formato, r, imp) => (formato === "pdf" ? creaPdf(r, imp) : creaWord(r, imp)) };
})();
