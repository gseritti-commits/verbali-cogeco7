"use strict";
const $ = (s, dove = document) => dove.querySelector(s);
const pagina = $("#pagina");

// ---------------------------------------------------------------- archivio su questo dispositivo
// I verbali restano nel browser di questo dispositivo (IndexedDB): niente internet, niente account.

const CONFLITTO = "Questo verbale è stato modificato in un'altra finestra. Torna all'elenco e riaprilo.";
const pausa = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

let archivio = null;  // promessa dell'archivio; se fallisce si può riprovare
const apri = () => archivio ??= new Promise((ok, no) => {
  if (!window.indexedDB) { no(new Error("Questo browser non permette di salvare i dati. Usa Chrome, Edge, Firefox o Safari aggiornati, non in navigazione privata.")); return; }
  const q = indexedDB.open("verbali-cogeco7-offline", 1);
  q.onupgradeneeded = () => {
    q.result.createObjectStore("verbali", { keyPath: "id" });
    q.result.createObjectStore("impostazioni");
  };
  q.onsuccess = () => {
    const db = q.result;
    db.onversionchange = () => { db.close(); archivio = null; };
    db.onclose = () => { archivio = null; };
    ok(db);
  };
  q.onerror = () => no(new Error("Non riesco ad aprire l'archivio di questo dispositivo. Se il browser è in navigazione privata, aprilo in modalità normale."));
  q.onblocked = () => no(new Error("L'app è aperta in un'altra finestra con una versione diversa: chiudi le altre finestre e ricarica."));
}).catch((e) => { archivio = null; throw e; });

/** Un errore dell'archivio detto in italiano. */
function spiega(e) {
  if (e?.name === "QuotaExceededError") return new Error("La memoria del browser è piena: fai una copia dei verbali, elimina qualche bozza e riprova.");
  if (e instanceof Error && !(e instanceof DOMException)) return e;
  return new Error("Salvataggio non riuscito su questo dispositivo. Riprova; se succede ancora, ricarica la pagina.");
}
/** Una lettura o scrittura: finisce quando il browser l'ha davvero registrata. */
async function op(nome, modo, fai) {
  const db = await apri();
  return new Promise((ok, no) => {
    let t, q;
    try { t = db.transaction(nome, modo); q = fai(t.objectStore(nome)); } catch (e) { archivio = null; no(spiega(e)); return; }
    t.oncomplete = () => ok(q?.result);
    t.onerror = t.onabort = () => no(spiega(t.error ?? q?.error));
  });
}
const tutti = async () => (await op("verbali", "readonly", (s) => s.getAll())) ?? [];
const uno = (id) => op("verbali", "readonly", (s) => s.get(id));
const mettiVerbale = (r) => op("verbali", "readwrite", (s) => s.put(r));
const togliVerbale = (id) => op("verbali", "readwrite", (s) => s.delete(id));
/** Una sola finestra per volta assegna i numeri. */
const conNumerazione = (lavoro) => (navigator.locks?.request ? navigator.locks.request("verbali-numerazione", lavoro) : lavoro());
async function impostazioni() {
  const salvate = (await op("impostazioni", "readonly", (s) => s.get("generali"))) ?? {};
  return { ...AZIENDA, nome: "", sigla: "", copia: "", ...salvate };
}
const imposta = async (nuove) => {
  const ora = (await op("impostazioni", "readonly", (s) => s.get("generali"))) ?? {};
  await op("impostazioni", "readwrite", (s) => s.put({ ...ora, ...nuove }, "generali"));
};
// Chiede al browser di non cancellare da solo i dati quando lo spazio scarseggia.
navigator.storage?.persist?.().catch(() => {});

/** Quello che è scritto ma non ancora salvato: si ritrova anche se la pagina si chiude o si ricarica. */
const sospeso = {
  valore: null,
  metti(x) { this.valore = x; try { if (x) localStorage.setItem("non-salvato", JSON.stringify(x)); else localStorage.removeItem("non-salvato"); } catch { /* vale finché la pagina è aperta */ } },
  leggi() {
    if (this.valore) return this.valore;
    try { this.valore = JSON.parse(localStorage.getItem("non-salvato")); } catch { /* niente da recuperare */ }
    return this.valore;
  },
};

// ---------------------------------------------------------------- chi usa l'app

/** Nome di chi sta usando l'app su questo dispositivo: dichiarato, non verificato. */
let utente = "";
const mostraUtente = () => { const b = $("#utente"); if (b) { b.textContent = utente ? "👤 " + utente : "👤 Chi sei?"; b.title = "Cambia utente"; } };
/** Finestra del nome: obbligatoria la prima volta, poi si usa per cambiare utente. */
async function chiediNome(obbligatorio = false) {
  const d = $("#accesso"), campo = $("#accesso-nome"), annulla = $("#accesso-annulla"), imp = await impostazioni();
  const usati = [...new Set([...(Array.isArray(imp.utenti) ? imp.utenti : []), imp.nome].filter(Boolean))];
  $("#accesso-nomi").replaceChildren(...usati.map((n) => new Option(n, n)));
  campo.value = obbligatorio ? "" : utente;
  annulla.hidden = obbligatorio;
  $("#accesso-nota").textContent = "";
  d.showModal();
  campo.focus();
  return new Promise((ok) => {
    const finito = (nome) => { d.removeEventListener("cancel", esc); $("#accesso-form").onsubmit = null; annulla.onclick = null; d.close(); ok(nome); };
    const esc = (e) => { if (obbligatorio) e.preventDefault(); else { e.preventDefault(); finito(null); } };
    d.addEventListener("cancel", esc);
    annulla.onclick = () => finito(null);
    $("#accesso-form").onsubmit = async (e) => {
      e.preventDefault();
      const nome = pulisci(campo.value, 200).replace(/\s+/g, " ");
      if (nome.length < 2) { $("#accesso-nota").textContent = "Scrivi nome e cognome."; return; }
      try {
        await imposta({ nome, utenti: [nome, ...usati.filter((x) => !stessoNome(x, nome))].slice(0, 20) });
      } catch (err) { $("#accesso-nota").textContent = err.message; return; }
      utente = nome;
      mostraUtente();
      finito(nome);
    };
  });
}

/** Aggiunge una voce alla cronologia del verbale. Le modifiche continue della stessa persona diventano una voce sola. */
function annota(n, cosa) {
  const storia = pulisciStoria(n.storia), ultima = storia.at(-1), ora = adesso(), chi = utente || "Sconosciuto";
  const vicina = ultima && ultima.cosa === cosa && ultima.chi === chi && new Date(ora) - new Date(ultima.quando) < 30 * 60000;
  if (cosa === "Modificato" && vicina) ultima.quando = ora; else storia.push({ chi, quando: ora, cosa });
  n.storia = storia.slice(-300);
  return n;
}

/** Domanda dentro la pagina, uguale su PC e telefono. */
function chiedi(testo, si) {
  const d = $("#domanda");
  $("#domanda-testo").textContent = testo;
  $("#domanda-si").textContent = si;
  d.returnValue = "";
  d.showModal();
  return new Promise((ok) => { d.addEventListener("close", () => ok(d.returnValue === "si"), { once: true }); });
}

const adesso = () => {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const quando = (x) => `${dataLunga(x.slice(0, 10))} alle ${x.slice(11, 16)}`;

// ---------------------------------------------------------------- elenco

const mostra = (id) => pagina.replaceChildren($("#" + id).content.cloneNode(true));
function elemento(nome, testo = "", classe = "") {
  const e = document.createElement(nome);
  e.textContent = testo;
  if (classe) e.className = classe;
  return e;
}
const nomeCentro = (v) => (v.centro_tipo ? [CENTRI[v.centro_tipo][0], v.centro_codice].join(" ").trim() + (v.centro_nome ? ` – ${v.centro_nome}` : "") : "");

function centriUsati(verbali) {
  const m = new Map();
  for (const { verbale: v } of verbali) if (v.centro_tipo && v.centro_codice) m.set(`${v.centro_tipo}:${v.centro_codice}`, v);
  return [...m].sort(([a], [b]) => a.localeCompare(b));
}

/** Più recente prima: per data della riunione, poi per creazione. */
const piuRecente = (a, b) => (b.verbale.data || "").localeCompare(a.verbale.data || "") || b.creato.localeCompare(a.creato);

/** Le persone già incontrate nei verbali: nome, ruolo ed email più recenti. */
function rubrica(verbali) {
  const m = new Map(), chiave = (n) => n.trim().replace(/\s+/g, " ").toLocaleLowerCase("it");
  for (const { verbale: v } of [...verbali].sort((a, b) => -piuRecente(a, b))) {
    for (const nome of [v.presiede, v.verbalizzante]) if (nome && !m.has(chiave(nome))) m.set(chiave(nome), { nome, ruolo: "", email: "" });
    for (const p of v.partecipanti) {
      if (!p.nome) continue;
      const prima = m.get(chiave(p.nome)) ?? {};
      m.set(chiave(p.nome), { nome: p.nome, ruolo: p.ruolo || prima.ruolo || "", email: (emailValida(p.email) && p.email) || prima.email || "" });
    }
  }
  return m;
}
/** L'ultimo verbale dello stesso centro di costo, escluso quello aperto. */
const precedente = (verbali, tipo, codice, escluso) =>
  verbali.filter((x) => x.id !== escluso && x.verbale.centro_tipo === tipo && x.verbale.centro_codice === codice).sort(piuRecente)[0];
/** Le azioni scritte prima della versione 2.3 non hanno un codice: ne ricevono uno fisso, ricavato dal verbale e dalla posizione. */
function idAzione(r, i, a) {
  if (a.id) return a.id;
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (const c of `${r.id}:${i}`) { h1 = Math.imul(h1 ^ c.charCodeAt(0), 16777619); h2 = Math.imul(h2 ^ c.charCodeAt(0), 2246822507); }
  return ((h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0")).slice(0, 12);
}
/** Quello che passa da una riunione alla successiva: persone, luogo e azioni non ancora fatte. */
const daRiprendere = (r) => ({ ...daRiprendereV(r.verbale), azioni: r.verbale.azioni.map((a, i) => ({ ...a, id: idAzione(r, i, a) })).filter((a) => a.stato !== "fatta") });
const daRiprendereV = (v) => ({
  luogo: v.luogo, presiede: v.presiede,
  partecipanti: v.partecipanti.map((p) => ({ ...p, presenza: "presente" })),
});
/** Ogni azione una sola volta: conta il verbale più recente in cui compare. */
function tutteLeAzioni(verbali) {
  const m = new Map();
  for (const r of [...verbali].sort(piuRecente)) {
    r.verbale.azioni.forEach((a, i) => {
      const k = idAzione(r, i, a);
      if (!m.has(k)) m.set(k, { ...a, n: i + 1, r });
    });
  }
  return [...m.values()];
}

async function paginaElenco() {
  const [elenco, imp] = await Promise.all([tutti(), impostazioni()]);
  const verbali = elenco.sort(piuRecente);
  mostra("t-elenco");
  const cerca = $("#cerca"), filtro = $("#filtro"), arch = collegamento(imp), inviati = imp.inviati ?? {};
  if (arch) {
    const st = $("#stato-archivio"), attesa = verbali.filter((r) => r.condiviso && (inviati[r.id] ?? -1) < r.versione).length;
    const righe = [arch.ruolo === "capo" ? "Archivio comune collegato: qui compaiono da soli i verbali inviati dai colleghi." : "Collegato all'archivio comune: Invia manda il verbale al responsabile."];
    if (imp.ultima_sincronia) righe.push(`Ultimo controllo: ${quando(imp.ultima_sincronia)}.`);
    if (attesa) righe.push(`${attesa === 1 ? "Un verbale" : attesa + " verbali"} in attesa di invio.`);
    if (erroreArchivio) righe.push(erroreArchivio);
    if (saltatiArchivio) righe.push(saltatiArchivio);
    const b = elemento("button", "Aggiorna", "piccolo");
    b.type = "button";
    b.addEventListener("click", async () => {
      b.disabled = true;
      try { await sincronizza(); erroreArchivio = ""; } catch (e) { erroreArchivio = e.message; }
      await disegnaPagina();
    });
    st.append(righe.join(" ") + " ", b);
    st.classList.toggle("errore-archivio", Boolean(erroreArchivio) || attesa > 0);
    st.hidden = false;
  } else {
    const st = $("#stato-archivio"), link = elemento("a", "Collegala in Impostazioni › Archivio comune");
    link.href = "#impostazioni";
    st.append("Questa app non è collegata all'archivio comune: i verbali non arrivano e non partono da soli. ", link);
    st.hidden = false;
  }
  $("#importa-elenco").addEventListener("change", async (e) => {
    if (!e.target.files.length) return;
    let testo, classe = "";
    try { testo = await importaFile([...e.target.files]); } catch (err) { testo = err.message; classe = "errore"; }
    await disegnaPagina();
    $("h1", pagina).closest(".testa").after(elemento("p", testo, "avviso " + classe));
  });
  for (const [k, v] of centriUsati(verbali)) filtro.append(new Option(nomeCentro(v), k));
  // I dati stanno solo qui: se ci sono modifiche e l'ultima esportazione ha più di una settimana, lo ricorda.
  const vecchia = !imp.copia || imp.copia < new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 16);
  $("#avviso-copia").hidden = !(vecchia && verbali.some((r) => r.modificato > imp.copia));
  $("#avviso-sigla").hidden = /^[A-Z]{1,3}$/.test(imp.sigla) || imp.archivio?.ruolo === "collega";
  const scadute = tutteLeAzioni(verbali).filter((a) => scaduta(a)).length;
  if (scadute) {
    const avviso = $("#avviso-scadute"), link = elemento("a", "Vedi le azioni");
    link.href = "#azioni";
    avviso.append(scadute === 1 ? "C'è un'azione scaduta non ancora fatta. " : `Ci sono ${scadute} azioni scadute non ancora fatte. `, link);
    avviso.hidden = false;
  }

  const disegna = () => {
    const q = cerca.value.trim().toLocaleLowerCase("it"), [tipo, codice] = filtro.value.split(/:(.*)/s);
    const visti = verbali.filter((r) => {
      const v = r.verbale;
      return (!tipo || v.centro_tipo === tipo) && (!codice || v.centro_codice === codice)
        && (!q || `${codiceDocumento(r)}\n${valori(v).join("\n")}`.toLocaleLowerCase("it").includes(q));
    });
    $("#elenco").replaceChildren(...visti.map((r) => {
      const li = elemento("li"), a = elemento("a");
      a.href = "#v-" + r.id;
      a.append(elemento("strong", r.verbale.titolo || "Senza oggetto"));
      if (r.verbale.centro_tipo) a.append(elemento("span", nomeCentro(r.verbale), "tenue"));
      const sotto = elemento("span", "", "sotto");
      const ultimo = pulisciStoria(r.storia).at(-1)?.chi;
      const invio = !arch || !r.condiviso ? "" : (inviati[r.id] ?? -1) < r.versione ? "in attesa di invio" : arch.ruolo === "capo" ? "" : "✓ inviato";
      sotto.append(elemento("span", [codiceDocumento(r), dataLunga(r.verbale.data), ultimo && "ultima modifica: " + ultimo, invio].filter(Boolean).join(" · ")),
        elemento("span", r.stato === "bozza" ? "Bozza" : "Definitivo", "stato " + r.stato));
      a.append(sotto);
      li.append(a);
      return li;
    }));
    $("#vuoto").hidden = visti.length > 0;
    $("#vuoto").textContent = verbali.length ? "Nessun verbale corrisponde alla ricerca." : "Non ci sono ancora verbali. Crea il primo con “Nuovo verbale”.";
  };
  cerca.addEventListener("input", disegna);
  filtro.addEventListener("change", disegna);
  disegna();
}
const valori = (v) => Object.values(v).flatMap((x) => (Array.isArray(x) ? x.flatMap((r) => Object.values(r)) : x));

// ---------------------------------------------------------------- scheda del verbale

const LISTE = ["partecipanti", "argomenti", "azioni"];
let chiudiPagina = async () => {};  // salva quello che resta prima di cambiare pagina
/** Stacca la scheda di prima quando lo stesso verbale viene ridisegnato. */
async function chiudiPrecedente() { const f = chiudiPagina; chiudiPagina = async () => {}; await f(); }

async function paginaVerbale(id) {
  const [imp, verbali] = await Promise.all([impostazioni(), tutti()]);
  let r = verbali.find((x) => x.id === id), esiste = Boolean(r);
  const resto = sospeso.leggi(), recupera = resto && resto.r.id === id && (r?.versione ?? 0) === resto.r.versione && r?.stato !== "definitivo";
  if (recupera) r = { ...(r ?? resto.r), verbale: pulisciVerbale(resto.v) };
  else if (resto) sospeso.metti(null);
  if (id && !r) { vai("#elenco"); return; }
  r ??= {
    id: uuid(), stato: "bozza", centro: "", anno: null, numero: null, sigla: "", revisione: 0, versione: 0,
    creato: adesso(), modificato: "", verbale: pulisciVerbale({ data: adesso().slice(0, 10), verbalizzante: utente || imp.nome }),
  };
  mostra("t-verbale");
  const form = $("#verbale"), esito = $("#esito"), bloccato = r.stato === "definitivo", centri = centriUsati(verbali), noti = rubrica(verbali);
  const lista = (nome) => $(`[data-lista="${nome}"]`, form);
  const pulsante = (nome) => $(`[data-azione="${nome}"]`, form);
  const di = (testo, classe = "") => { esito.textContent = testo; esito.className = classe; };

  const intesta = () => {
    $("#titolo").textContent = codiceDocumento(r) || (esiste ? "Bozza di verbale" : "Nuovo verbale");
    $("#stato").textContent = r.stato === "bozza" ? "Bozza" : "Definitivo";
    $("#stato").className = "stato " + r.stato;
    $("#info").textContent = (r.numero ? `Revisione ${r.revisione}. ` : "") + (esiste ? `Ultima modifica: ${quando(r.modificato)}.` : "");
    pulsante("definitivo").hidden = bloccato;
    pulsante("riapri").hidden = !bloccato;
    pulsante("correggi").hidden = bloccato;
    pulsante("elimina").hidden = !esiste || Boolean(r.numero);
    pulsante("seguito").hidden = !esiste;
    mostraFirme();
    const storia = pulisciStoria(r.storia).reverse();
    $("#cronologia").hidden = !storia.length;
    $("#cronologia-elenco").replaceChildren(...storia.map((e) => {
      const li = elemento("li");
      li.append(elemento("span", quando(e.quando), "tenue"), " ", elemento("strong", e.chi), " – " + e.cosa);
      return li;
    }));
  };
  // Si firma solo il testo definitivo: se il verbale si riapre, le firme decadono.
  const mostraFirme = () => {
    const firme = pulisciFirme(r.firme);
    const chiFirma = firmatari(r.verbale), fatte = chiFirma.filter(([k]) => firme[k]).length;
    $("#firme-nota").textContent = bloccato ? `Firme raccolte: ${fatte} su ${chiFirma.length}. Ognuno tocca Firma accanto al suo nome e scrive con il dito.` : "Si firma dopo aver premuto “Rendi definitivo”, così il testo firmato non cambia più.";
    $("#firme-elenco").replaceChildren(...(bloccato ? chiFirma : []).map(([k, ruolo, chi]) => {
      const box = elemento("div", "", "firma"), f = firme[k];
      box.append(elemento("strong", chi || ruolo));
      if (chi) box.append(elemento("span", ruolo, "tenue"));
      if (f) {
        const img = new Image();
        img.src = window.immagineFirma(f);
        img.alt = "Firma di " + (chi || ruolo);
        box.append(img, elemento("span", f.quando ? "Firmato il " + quando(f.quando) : "", "tenue"));
      }
      const b = elemento("button", f ? "Rifai la firma" : "Firma", f ? "" : "primario");
      b.type = "button";
      b.dataset.firma = k;
      box.append(b);
      if (f) {
        const t = elemento("button", "Togli");
        t.type = "button";
        t.dataset.togliFirma = k;
        box.append(" ", t);
      }
      return box;
    }));
  };
  const raccogliFirma = async (k) => {
    const [, ruolo, chi] = firmatari(r.verbale).find(([x]) => x === k), segno = await window.chiediFirma(chi ? `Firma di ${chi}` : `Firma: ${ruolo}`);
    if (!segno) return;
    di("Salvo la firma…");
    await scrivi((n) => ({ ...n, firme: { ...pulisciFirme(n.firme), [k]: { ...segno, quando: adesso() } } }), `Firma raccolta: ${chi || ruolo}`);
    intesta();
    di("Firma salvata", "ok");
  };
  const togliFirma = async (k) => {
    if (!(await chiedi("Togliere questa firma?", "Togli"))) return;
    const [, ruolo, chi] = firmatari(r.verbale).find(([x]) => x === k) ?? [];
    await scrivi((n) => { const firme = pulisciFirme(n.firme); delete firme[k]; return { ...n, firme }; }, `Firma tolta: ${chi || ruolo || k}`);
    intesta();
    di("Firma tolta", "ok");
  };
  // Le caselle crescono con il testo, così si legge sempre tutto.
  const adatta = (c) => { c.style.height = "auto"; c.style.height = `${c.scrollHeight + c.offsetHeight - c.clientHeight}px`; };
  const adattaTutte = () => form.querySelectorAll("textarea").forEach(adatta);
  const aggiungi = (nome, dati = {}) => {
    const riga = $("#t-" + nome).content.firstElementChild.cloneNode(true);
    riga.querySelectorAll("[data-c]").forEach((c) => { if (dati[c.dataset.c]) c.value = dati[c.dataset.c]; });
    const id = $('[data-c="id"]', riga);
    if (id && !id.value) id.value = nuovoId();
    lista(nome).append(riga);
    riga.querySelectorAll("textarea").forEach(adatta);
    return riga;
  };
  const raccogli = () => {
    const v = Object.fromEntries([...form.elements].filter((c) => c.name).map((c) => [c.name, c.value]));
    for (const nome of LISTE) {
      v[nome] = [...lista(nome).children].map((riga) => Object.fromEntries([...riga.querySelectorAll("[data-c]")].map((c) => [c.dataset.c, c.value])));
    }
    return pulisciVerbale(v);
  };
  // Suggerimenti per i nomi: prima chi partecipa a questa riunione, poi chi c'era nelle altre.
  const persone = () => {
    const nomi = new Set([...form.querySelectorAll('[data-lista="partecipanti"] [data-c="nome"]')].map((c) => c.value.trim()).filter(Boolean));
    for (const p of noti.values()) if (![...nomi].some((n) => stessoNome(n, p.nome))) nomi.add(p.nome);
    $("#persone").replaceChildren(...[...nomi].map((n) => new Option(n, n)));
  };
  // Riepilogo e controlli si aggiornano mentre si scrive.
  const aggiornaRiepilogo = () => {
    const v = raccogli(), n = riepilogo(v), giorno = oggi();
    const voci = [
      ["Durata", n.durata || "–"],
      ["Partecipanti", `${n.presenti} presenti` + (n.remoto ? `, ${n.remoto} da remoto` : "") + (n.assenti ? `, ${n.assenti} assenti` : "")],
      ["Argomenti", `${n.argomenti}` + (n.argomenti ? `, ${n.decisioni} con decisione` : "")],
      ["Azioni", n.azioni ? `${n.aperte} da fare, ${n.fatte} fatte` : "Nessuna"],
      ["Azioni scadute", `${n.scadute}`, n.scadute > 0],
      ["Prossima riunione", v.prossima_data ? dataBreve(v.prossima_data) + (v.prossima_ora ? ` ore ${v.prossima_ora}` : "") : "Da definire"],
    ];
    $("#riepilogo-dati").replaceChildren(...voci.map(([k, x, rosso]) => {
      const d = elemento("div", "", rosso ? "rosso" : "");
      d.append(elemento("dt", k), elemento("dd", x));
      return d;
    }));
    const lista = bloccato ? [] : controlli(v);
    $("#controlli").replaceChildren(...(lista.length ? lista.map(([grave, x]) => elemento("li", x, grave ? "grave" : ""))
      : bloccato ? [] : [elemento("li", "Nessun problema trovato nei dati inseriti.", "ok")]));
    form.querySelectorAll(".riga.azione").forEach((riga) => {
      const stato = $('[data-c="stato"]', riga).value, scad = $('[data-c="scadenza"]', riga).value;
      riga.classList.toggle("scaduta", stato !== "fatta" && Boolean(scad) && scad < giorno);
    });
    pulsante("calendario").hidden = !v.prossima_data;
  };
  /** Riempie il verbale nuovo con quanto resta aperto dal precedente dello stesso centro di costo. */
  const riprendiDa = (prec) => {
    const d = daRiprendere(prec);
    for (const k of ["luogo", "presiede"]) if (!form.elements[k].value && d[k]) { form.elements[k].value = d[k]; adatta(form.elements[k]); }
    for (const nome of ["partecipanti", "azioni"]) {
      if (!d[nome].length) continue;
      lista(nome).replaceChildren();
      d[nome].forEach((x) => aggiungi(nome, x));
    }
    const codice = codiceDocumento(prec) ? "da " + codiceDocumento(prec) : "dalla bozza";
    dopoSalvato = `Ripresi ${codice} del ${dataBreve(prec.verbale.data)}: ${d.partecipanti.length} partecipanti e ${d.azioni.length} azioni ancora da fare. Controlla presenze e stati.`;
  };
  const vuoto = () => {
    const v = raccogli();
    return !v.partecipanti.length && !v.azioni.length && !v.argomenti.length;
  };

  // ---- salvataggio automatico: una modifica per volta, in ordine
  let timer = 0, daSalvare = false, coda = Promise.resolve(), firma = "", dopoSalvato = "", rinvio = 0;
  const scrivi = (cambia, cosa = "Modificato") => {
    coda = coda.catch(() => {}).then(async () => {
      const ora = await uno(r.id);
      // Una scrittura rimasta senza risposta può essere arrivata lo stesso: è nostra, non di un altro.
      if (ora && ora.scrittura === firma && ora.versione === r.versione + 1) r = ora;
      if ((ora?.versione ?? 0) !== r.versione) throw new Error(CONFLITTO);
      const n = await cambia({ ...r });
      annota(n, typeof cosa === "function" ? cosa(n) : cosa);
      n.versione = r.versione + 1;
      n.modificato = adesso();
      n.scrittura = firma = uuid();
      await mettiVerbale(n);
      r = n;
      esiste = true;
    });
    return coda;
  };
  const salva = async () => {
    clearTimeout(timer);
    if (!daSalvare) return coda;
    daSalvare = false;
    const v = raccogli();
    try {
      await scrivi((n) => ({ ...n, verbale: v }), esiste ? "Modificato" : "Creato");
    } catch (e) {
      daSalvare = true;
      di(`${e.message} Le modifiche non sono ancora salvate.`, "errore");
      if (e.message !== CONFLITTO && form.isConnected) timer = setTimeout(() => salva().catch(() => {}), 15000);
      throw e;
    }
    if (daSalvare) sospeso.metti({ r: { ...r, verbale: null }, v: raccogli() }); else sospeso.metti(null);
    if (!form.isConnected) return undefined;
    if (attuale === "#nuovo") vai("#v-" + r.id, true);
    intesta();
    if (!daSalvare) { di(dopoSalvato ? `${dopoSalvato} Salvato.` : "Salvato", "ok"); dopoSalvato = ""; }
    if (r.condiviso) { clearTimeout(rinvio); rinvio = setTimeout(sincronizzaSilenzioso, 8000); }
    return undefined;
  };
  const cambiato = () => {
    daSalvare = true;
    di("Salvataggio…");
    persone();
    aggiornaRiepilogo();
    sospeso.metti({ r: { ...r, verbale: null }, v: raccogli() });
    clearTimeout(timer);
    timer = setTimeout(() => salva().catch(() => {}), 1200);
  };
  const nascosto = async () => {
    if (document.visibilityState === "hidden") { salva().catch(() => {}); return; }
    // Tornando qui si mostra quello che intanto è stato scritto su un altro dispositivo.
    if (!esiste || daSalvare) return;
    await coda.catch(() => {});
    const ora = await uno(r.id).catch(() => null);
    if (ora && ora.versione > r.versione && !daSalvare && form.isConnected) await paginaVerbale(r.id);
  };
  document.addEventListener("visibilitychange", nascosto);
  window.addEventListener("resize", adattaTutte);
  await chiudiPrecedente();
  chiudiPagina = async () => {
    document.removeEventListener("visibilitychange", nascosto);
    window.removeEventListener("resize", adattaTutte);
    await salva();
  };

  // ---- comandi
  const azioni = {
    async correggi() {
      if (!(await correzione?.correggiTutto())) di("Nessun errore trovato", "ok");
    },
    pdf: () => creaFile("pdf"),
    invia: () => invia(),
    condividi: () => condividi(),
    /** Nuovo verbale con stesso centro, persone e azioni aperte; data e ora dalla "prossima riunione". */
    async seguito() {
      await salva();
      const v = r.verbale, d = daRiprendere(r), dopo = v.prossima_data && v.prossima_data >= oggi() ? v.prossima_data : oggi();
      const nuovo = {
        id: uuid(), stato: "bozza", centro: "", anno: null, numero: null, sigla: "", revisione: 0, versione: 1,
        creato: adesso(), modificato: adesso(), scrittura: uuid(),
        verbale: pulisciVerbale({
          centro_tipo: v.centro_tipo, centro_codice: v.centro_codice, centro_nome: v.centro_nome, titolo: v.titolo,
          data: dopo, ora_inizio: dopo === v.prossima_data ? v.prossima_ora : "", verbalizzante: utente || imp.nome || v.verbalizzante, ...d,
          note: codiceDocumento(r) ? `Riunione che segue il verbale ${codiceDocumento(r)} del ${dataBreve(v.data)}.` : "",
        }),
      };
      di("Preparo il nuovo verbale…");
      annota(nuovo, `Creato con "Prepara prossima riunione" da ${codiceDocumento(r) || "una bozza del " + dataBreve(v.data)}`);
      await mettiVerbale(nuovo);
      vai("#v-" + nuovo.id);
    },
    /** Promemoria della prossima riunione da aprire con Outlook, Google Calendar o il calendario del telefono. */
    async calendario() {
      await salva();
      const v = r.verbale;
      if (!v.prossima_data) return;
      const giorno = v.prossima_data.replace(/-/g, ""), ora = (v.prossima_ora || "09:00").replace(":", "") + "00";
      const lunga = minuti(v.ora_fine) - minuti(v.ora_inizio) > 0 ? minuti(v.ora_fine) - minuti(v.ora_inizio) : 60;
      const fine = new Date(`${v.prossima_data}T${v.prossima_ora || "09:00"}:00`);
      fine.setMinutes(fine.getMinutes() + lunga);
      const f = (n) => String(n).padStart(2, "0"), fineIcs = `${fine.getFullYear()}${f(fine.getMonth() + 1)}${f(fine.getDate())}T${f(fine.getHours())}${f(fine.getMinutes())}00`;
      const esc = (x) => x.replace(/[\\;,]/g, (c) => "\\" + c).replace(/\n/g, "\\n");
      const piega = (riga) => riga.match(/.{1,37}/gu).join("\r\n ");
      const oggetto = `Riunione: ${v.titolo || "senza oggetto"}${nomeCentro(v) ? " – " + nomeCentro(v) : ""}`;
      const aperte = v.azioni.filter((a) => a.stato !== "fatta").map((a) => `- ${a.attivita} (${a.responsabile || "senza responsabile"}${a.scadenza ? ", entro il " + dataBreve(a.scadenza) : ""})`);
      const descr = [codiceDocumento(r) ? `Segue il verbale ${codiceDocumento(r)} del ${dataBreve(v.data)}.` : "", aperte.length ? "Azioni da verificare:\n" + aperte.join("\n") : ""].filter(Boolean).join("\n\n");
      const righe = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Cogeco 7//Verbali//IT", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
        `UID:${r.id}-prossima@verbali`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
        v.prossima_ora ? `DTSTART:${giorno}T${ora}` : `DTSTART;VALUE=DATE:${giorno}`,
        v.prossima_ora ? `DTEND:${fineIcs}` : "", `SUMMARY:${esc(oggetto)}`, v.luogo ? `LOCATION:${esc(v.luogo)}` : "",
        descr ? `DESCRIPTION:${esc(descr)}` : "", "END:VEVENT", "END:VCALENDAR"].filter(Boolean).map(piega);
      filePronto(new File([righe.join("\r\n") + "\r\n"], `Prossima riunione ${v.prossima_data} ${(v.titolo || "").replace(/[<>:"/\\|?*\n\t]/g, " ").slice(0, 60).trim()}.ics`, { type: "text/calendar" }));
    },
    docx: () => creaFile("docx"),
    async definitivo() {
      await correzione?.correggiTutto();
      const v = raccogli();
      const manca = [[v.centro_tipo && v.centro_codice, "tipo e codice del centro di costo"], [v.titolo, "l'oggetto"], [v.data, "la data"],
        [v.partecipanti.length, "almeno un partecipante"], [v.argomenti.length, "almeno un argomento"]].filter(([c]) => !c).map(([, x]) => x);
      if (manca.length) { di("Per renderlo definitivo manca: " + manca.join(", ") + ".", "errore"); return; }
      if (!r.numero && !/^[A-Z]{1,3}$/.test(imp.sigla)) { di("Prima scegli nelle Impostazioni la sigla di questo dispositivo: serve per numerare il verbale.", "errore"); return; }
      const gravi = controlli(v).filter(([g]) => g).map(([, x]) => x);
      const prima = gravi.length ? `Attenzione: ${gravi.join(" ")} ` : "";
      if (!(await chiedi(`${prima}Rendere definitivo il verbale? Riceverà il codice documento e non sarà più modificabile.`, "Rendi definitivo"))) return;
      daSalvare = true;
      await salva();
      const concludi = () => scrivi(async (n) => {
        if (!n.numero) {  // un verbale riaperto conserva il suo numero
          n.centro = `${CENTRI[v.centro_tipo][1]}-${v.centro_codice}`;
          n.anno = Number(v.data.slice(0, 4));
          n.sigla = imp.sigla;
          const uguali = (await tutti()).filter((x) => x.numero && x.centro === n.centro && x.anno === n.anno && x.sigla === n.sigla);
          n.numero = Math.max(0, ...uguali.map((x) => x.numero)) + 1;
        }
        n.stato = "definitivo";
        return n;
      }, (n) => `Reso definitivo: ${codiceDocumento(n)}${n.revisione ? " rev. " + n.revisione : ""}`);
      await (r.numero ? concludi() : conNumerazione(concludi));
      await paginaVerbale(r.id);
      scrollTo(0, 0);
    },
    async riapri() {
      if (Object.keys(pulisciFirme(r.firme)).length && !(await chiedi("Il verbale è firmato. Riaprendolo le firme vengono tolte e si dovrà firmare di nuovo.", "Riapri"))) return;
      await scrivi((n) => ({ ...n, stato: "bozza", revisione: n.revisione + 1, firme: {} }), (n) => `Riaperto per modifiche (revisione ${n.revisione})`);
      await paginaVerbale(r.id);
    },
    async elimina() {
      if (!(await chiedi("Eliminare questa bozza? Non si potrà recuperare.", "Elimina"))) return;
      clearTimeout(timer);
      daSalvare = false;
      await coda.catch(() => {});
      sospeso.metti(null);
      if (((await uno(r.id))?.versione ?? r.versione) !== r.versione) throw new Error(CONFLITTO);
      await togliVerbale(r.id);
      vai("#elenco");
    },
  };
  /** Invia all'archivio comune; se non c'è, come Condividi. */
  async function invia() {
    if (!collegamento(await impostazioni())) {
      if (await chiedi("Questa app non è collegata all'archivio comune, quindi il verbale non arriva da solo al responsabile. Per collegarla incolla il link d'invito in Impostazioni › Archivio comune. Vuoi intanto mandarlo con WhatsApp o email?", "WhatsApp / email")) await condividi();
      else di("Verbale non inviato: collega prima l'app in Impostazioni › Archivio comune.", "errore");
      return;
    }
    await salva();
    await scrivi((n) => ({ ...n, condiviso: true }), "Inviato al responsabile");
    intesta();
    if (navigator.onLine === false) { di("Nessuna rete: il verbale partirà da solo appena torna internet.", "ok"); return; }
    di("Invio…");
    try {
      await sincronizza();
      di("Verbale inviato al responsabile. Se lo modifichi, la nuova versione parte da sola.", "ok");
    } catch (e) { di(`${e.message} Il verbale resta in coda e partirà da solo.`, "errore"); }
  }
  /** Condividi: PDF da leggere + file del verbale da importare, con WhatsApp, email o altro. */
  async function condividi() {
    await salva();
    di("Preparo l'invio…");
    const { creaDocumento } = await caricaModulo();
    const imp2 = await impostazioni(), pdf = await creaDocumento("pdf", r, imp2);
    const titolo = (r.verbale.titolo || "senza oggetto").replace(/[<>:"/\\|?*\n\t]/g, " ").slice(0, 60).trim();
    const prefisso = r.numero ? `${codiceDocumento(r)} rev${r.revisione}` : `Verbale ${r.verbale.data}`;
    const file = [new File([pdf], `${prefisso} ${titolo}.pdf`, { type: "application/pdf" }), fileDati([r], `${prefisso} ${titolo} - da importare`)];
    const testo = `${testoInvio(r)}\n\nIl file "da importare" si apre nell'app Verbali: Impostazioni › Importa verbali.`;
    di("");
    const fatto = await mandaFile(file, `Verbale ${codiceDocumento(r) || r.verbale.titolo || ""}`.trim(), testo, imp2.invio_email);
    if (fatto) {
      await scrivi((n) => n, `Inviato (${fatto})`);
      intesta();
      di(fatto === "condiviso" ? "Verbale inviato." : "File scaricati e posta aperta: allega i due file e invia.", "ok");
    }
  }
  async function creaFile(formato) {
    if (!bloccato) await correzione?.correggiTutto();
    await salva();
    di("Preparo il file…");
    const { creaDocumento } = await caricaModulo();
    const blob = await creaDocumento(formato, r, await impostazioni());
    di("");
    const titolo = (r.verbale.titolo || "senza oggetto").replace(/[<>:"/\\|?*\n\t]/g, " ").slice(0, 80).trim();
    const prefisso = r.numero ? `${codiceDocumento(r)} rev${r.revisione}` : `Verbale ${r.verbale.data}`;
    filePronto(new File([blob], `${prefisso} ${titolo}.${formato}`, { type: formato === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), r);
  }
  let occupato = false;
  form.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.adesso) {
      const c = form.elements[b.dataset.adesso];
      c.value = adesso().slice(11, 16);
      cambiato();
    } else if (b.dataset.aggiungi) {
      $("[data-c]", aggiungi(b.dataset.aggiungi)).focus();
    } else if (b.classList.contains("togli")) {
      const riga = b.closest(".riga"), piena = [...riga.querySelectorAll("input, textarea")].some((c) => c.value.trim());
      if (!piena || await chiedi("Togliere questa voce?", "Togli")) { riga.remove(); cambiato(); }
    } else if ((b.dataset.azione || b.dataset.firma || b.dataset.togliFirma) && !occupato) {
      occupato = true;
      try { await (b.dataset.firma ? raccogliFirma(b.dataset.firma) : b.dataset.togliFirma ? togliFirma(b.dataset.togliFirma) : azioni[b.dataset.azione]()); } catch (err) { di(err.message || "Qualcosa non ha funzionato. Riprova.", "errore"); } finally { occupato = false; }
    }
  });
  form.addEventListener("submit", (e) => e.preventDefault());
  form.addEventListener("input", (e) => {
    const c = e.target;
    if (c.matches("textarea.una") && c.value.includes("\n")) c.value = c.value.replace(/\s*\n\s*/g, " ");
    if (c.matches("textarea")) adatta(c);
    cambiato();
  });
  form.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches("input, textarea.una")) e.preventDefault(); });
  const correzione = window.correttore?.collega(form, (c) => { if (c.matches("textarea")) adatta(c); cambiato(); });
  // Un codice già usato porta con sé tipo e denominazione.
  form.elements.centro_codice.addEventListener("change", (e) => {
    e.target.value = codiceCentro(e.target.value);
    const tipo = form.elements.centro_tipo, nome = form.elements.centro_nome;
    const trovati = centri.filter(([, c]) => c.centro_codice === e.target.value && (!tipo.value || c.centro_tipo === tipo.value));
    if (trovati.length !== 1) return;
    tipo.value = trovati[0][1].centro_tipo;
    if (!nome.value) { nome.value = trovati[0][1].centro_nome; adatta(nome); }
    const prec = !r.numero && vuoto() && precedente(verbali, tipo.value, e.target.value, r.id);
    if (prec) riprendiDa(prec);
    cambiato();
  });
  // Un nome già conosciuto porta con sé ruolo ed email.
  form.addEventListener("change", (e) => {
    const c = e.target;
    if (!c.matches('[data-lista="partecipanti"] [data-c="nome"]')) return;
    const p = noti.get(c.value.trim().replace(/\s+/g, " ").toLocaleLowerCase("it")), riga = c.closest(".riga");
    if (!p) return;
    for (const k of ["ruolo", "email"]) {
      const campo = $(`[data-c="${k}"]`, riga);
      if (!campo.value && p[k]) { campo.value = p[k]; if (campo.matches("textarea")) adatta(campo); }
    }
    cambiato();
  });

  // ---- riempimento
  $("#centri").replaceChildren(...centri.map(([, c]) => new Option(c.centro_nome, c.centro_codice)));
  for (const [k, x] of Object.entries(r.verbale)) if (!LISTE.includes(k) && form.elements[k]) form.elements[k].value = x;
  for (const nome of LISTE) {
    r.verbale[nome].forEach((x, i) => aggiungi(nome, nome === "azioni" ? { ...x, id: idAzione(r, i, x) } : x));
    if (!r.verbale[nome].length && !bloccato) aggiungi(nome);
  }
  $("fieldset", form).disabled = bloccato;
  if (r.numero) {
    form.elements.centro_tipo.disabled = form.elements.centro_codice.disabled = true;
    $("#centro-fisso").hidden = bloccato;
  }
  intesta();
  persone();
  aggiornaRiepilogo();
  adattaTutte();
  if (recupera) { cambiato(); di("Recuperate le modifiche non salvate. Salvataggio…"); }
}

// ---------------------------------------------------------------- file creati

// pdfmake e docx sono dentro la pagina; si avviano solo la prima volta che servono.
const caricati = {};
const carica = (id) => caricati[id] ??= new Promise((ok, no) => {
  const fonte = document.getElementById(id), s = document.createElement("script");
  if (!fonte) { no(new Error("Manca un componente della pagina: riscarica il file dell'app.")); return; }
  const url = URL.createObjectURL(new Blob([fonte.textContent], { type: "text/javascript" }));
  s.src = url;
  s.onload = () => { URL.revokeObjectURL(url); ok(); };
  s.onerror = () => { URL.revokeObjectURL(url); delete caricati[id]; s.remove(); no(new Error("Non riesco a preparare il file. Ricarica la pagina e riprova.")); };
  document.head.append(s);
});
async function caricaModulo() {
  await carica("lib-pdfmake");
  await carica("lib-docx");
  return window.modulo;
}

/** Testo dell'email: decisioni e azioni sono già scritte, chi la riceve le vede senza aprire l'allegato. */
function testoEmail(r) {
  const v = r.verbale, righe = ["Buongiorno,", "", `in allegato il verbale della riunione${v.data ? " del " + dataLunga(v.data) : ""}${v.titolo ? `, oggetto: ${v.titolo}` : ""}.`];
  const decisioni = v.argomenti.map((a, i) => [a, i]).filter(([a]) => a.decisione);
  if (decisioni.length) righe.push("", "DECISIONI", ...decisioni.map(([a, i]) => `- D4.${i + 1} ${a.titolo ? a.titolo + ": " : ""}${a.decisione.replace(/\s*\n\s*/g, " ")}`));
  const aperte = v.azioni.map((a, i) => [a, i]).filter(([a]) => a.stato !== "fatta");
  if (aperte.length) {
    righe.push("", "AZIONI DA SVOLGERE", ...aperte.map(([a, i]) => `- A${String(i + 1).padStart(2, "0")} ${a.attivita} – ${a.responsabile || "responsabile da definire"}${a.scadenza ? ", entro il " + dataBreve(a.scadenza) : ""}`));
  }
  if (v.prossima_data) righe.push("", `Prossima riunione: ${dataLunga(v.prossima_data)}${v.prossima_ora ? ", ore " + v.prossima_ora : ""}${v.luogo ? ", " + v.luogo : ""}.`);
  righe.push("", "Cordiali saluti");
  if (v.verbalizzante) righe.push(v.verbalizzante);
  return righe.join("\n");
}
/** Scarica il file nella cartella Download (sul telefono il browser chiede dove metterlo). */
function scarica(file) {
  const url = URL.createObjectURL(file), a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
async function copiaTesto(testo) {
  try { await navigator.clipboard.writeText(testo); return true; } catch { /* metodo di riserva */ }
  const t = elemento("textarea");
  t.value = testo;
  t.style.position = "fixed";
  t.style.opacity = "0";
  $("#pronto").append(t);
  t.select();
  let fatto = false;
  try { fatto = document.execCommand("copy"); } catch { /* niente */ }
  t.remove();
  return fatto;
}
/** File dei verbali da importare: testo semplice, così WhatsApp e la posta del telefono lo accettano. */
function fileDati(verbali, nome) {
  const dati = { tipo: "verbali-cogeco7", creata: adesso(), da: utente, verbali };
  return new File([JSON.stringify(dati)], `${nome.replace(/[<>:"/\\|?*\n\t]/g, " ").trim()}.verbali.txt`, { type: "text/plain" });
}
const testoInvio = (r) => {
  const v = r.verbale;
  return `${codiceDocumento(r) || "Bozza di verbale"}${v.titolo ? " – " + v.titolo : ""}${v.data ? " del " + dataBreve(v.data) : ""}${utente ? ". Inviato da " + utente : ""}.`;
};
/** Manda dei file: sul telefono con Condividi (WhatsApp, posta…); sul PC li scarica e apre la posta. Restituisce come è andata, o "" se annullato. */
async function mandaFile(file, oggetto, testo, email = "") {
  let puo = false;
  try { puo = Boolean(navigator.canShare?.({ files: file })); } catch { /* no */ }
  if (puo) {
    try { await navigator.share({ files: file, title: oggetto, text: testo }); return "condiviso"; } catch (e) {
      if (e?.name === "AbortError") return "";
      // alcune app non accettano più file insieme: si prova uno alla volta
      try { for (const f of file) await navigator.share({ files: [f], title: oggetto, text: testo }); return "condiviso"; } catch { /* sotto */ }
    }
  }
  file.forEach((f, i) => setTimeout(() => scarica(f), i * 400));
  const link = elemento("a");
  link.href = `mailto:${emailValida(email) ? encodeURIComponent(email) : ""}?subject=${encodeURIComponent(oggetto)}&body=${encodeURIComponent(testo + "\n\nAllegati: " + file.map((f) => f.name).join(", "))}`;
  setTimeout(() => link.click(), file.length * 400 + 200);
  return "posta";
}
/** Importa uno o più file ricevuti; restituisce il messaggio da mostrare. */
async function importaFile(lista) {
  let nuovi = 0, aggiornati = 0;
  for (const f of lista) {
    let dati;
    try { dati = JSON.parse(await f.text()); } catch { throw new Error(`"${f.name}" non è un file di verbali da importare.`); }
    const x = await ripristina(dati);
    nuovi += x.nuovi;
    aggiornati += x.aggiornati;
  }
  return `Importazione fatta: ${nuovi} verbali aggiunti, ${aggiornati} aggiornati. I verbali già presenti e più recenti non sono stati toccati.`;
}
/** Mostra il file creato. dopo: eseguito quando il file è stato salvato o condiviso. */
function filePronto(file, r = null, dopo = async () => {}) {
  const d = $("#pronto"), nota = $("#pronto-nota"), pdf = file.type === "application/pdf";
  const salva = $("#scarica"), condividi = $("#condividi"), email = $("#email"), copia = $("#copia-email");
  $("#pronto-nome").textContent = file.name;
  nota.textContent = pdf ? "Per stampare: salva il PDF, aprilo e scegli Stampa." : "";
  nota.className = "tenue";
  const premi = (b, lavoro) => {
    b.disabled = false;
    b.onclick = async () => {
      b.disabled = true;
      try { await lavoro(); } finally { b.disabled = false; }
    };
  };
  premi(salva, async () => {
    scarica(file);
    nota.textContent = "File salvato nella cartella Download" + (pdf ? ". Per stampare, aprilo e scegli Stampa." : ".");
    await dopo().catch(() => {});
  });
  // Sul telefono: WhatsApp, posta, Bluetooth, Drive… quello che il dispositivo offre.
  let puo = false;
  try { puo = Boolean(navigator.canShare?.({ files: [file] })); } catch { /* non si può */ }
  condividi.hidden = !puo;
  premi(condividi, async () => {
    try {
      await navigator.share({ files: [file], title: file.name });
      nota.textContent = "File condiviso.";
      await dopo().catch(() => {});
    } catch (e) {
      if (e?.name !== "AbortError") nota.textContent = "Condivisione non riuscita: usa Salva il file.";
    }
  });
  email.hidden = copia.hidden = !r;
  premi(email, async () => {
    const codice = codiceDocumento(r), v = r.verbale;
    // Destinatari: i partecipanti con un'email scritta nel verbale, una volta sola.
    const a = [...new Set(v.partecipanti.map((p) => p.email.toLowerCase()).filter(emailValida))];
    const oggetto = `Verbale di riunione${codice ? " " + codice : ""}${v.titolo ? " – " + v.titolo : ""}`;
    let corpo = testoEmail(r), tagliato = false;
    // Alcuni programmi di posta non accettano link troppo lunghi.
    if (corpo.length > 1500) { corpo = corpo.slice(0, 1500) + "\n[…]"; tagliato = true; }
    const link = elemento("a");
    link.href = `mailto:${a.map(encodeURIComponent).join(",")}?subject=${encodeURIComponent(oggetto)}&body=${encodeURIComponent(corpo)}`;
    link.click();
    nota.textContent = (a.length ? `Si apre il programma di posta con ${a.length === 1 ? "un destinatario" : a.length + " destinatari"} e il testo già scritti. ` : "Si apre il programma di posta con il testo già scritto: aggiungi i destinatari. ")
      + "Allega tu il file: premi prima Salva il file. L'email parte quando il dispositivo trova internet."
      + (tagliato ? " Il testo era lungo ed è stato accorciato: usa Copia testo email per averlo intero." : "");
  });
  premi(copia, async () => {
    nota.textContent = (await copiaTesto(testoEmail(r))) ? "Testo dell'email copiato: incollalo dove vuoi." : "Non riesco a copiare il testo su questo dispositivo.";
  });
  if (!d.open) d.showModal();
}
$("#chiudi").addEventListener("click", () => $("#pronto").close());

// ---------------------------------------------------------------- scadenzario delle azioni

async function paginaAzioni() {
  const azioni = tutteLeAzioni(await tutti());
  mostra("t-scadenzario");
  const cerca = $("#cerca-azioni"), stato = $("#filtro-stato"), resp = $("#filtro-resp");
  const responsabili = [...new Set(azioni.map((a) => a.responsabile).filter(Boolean))].sort((a, b) => a.localeCompare(b, "it"));
  for (const x of responsabili) resp.append(new Option(x, x));
  const giorno = oggi(), settimana = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  const prove = {
    aperte: (a) => a.stato !== "fatta", scadute: (a) => scaduta(a, giorno), fatte: (a) => a.stato === "fatta", tutte: () => true,
    settimana: (a) => a.stato !== "fatta" && Boolean(a.scadenza) && a.scadenza >= giorno && a.scadenza <= settimana,
  };
  let visti = [];
  const disegna = () => {
    const q = cerca.value.trim().toLocaleLowerCase("it");
    visti = azioni.filter((a) => prove[stato.value](a) && (!resp.value || a.responsabile === resp.value)
      && (!q || [a.attivita, a.responsabile, nomeCentro(a.r.verbale), a.r.verbale.titolo, codiceDocumento(a.r)].join("\n").toLocaleLowerCase("it").includes(q)))
      .sort((a, b) => (a.scadenza || "9999").localeCompare(b.scadenza || "9999") || a.r.creato.localeCompare(b.r.creato) || a.n - b.n);
    $("#righe-azioni").replaceChildren(...visti.map((a) => {
      const tr = elemento("tr", "", scaduta(a, giorno) ? "scaduta" : ""), link = elemento("a", codiceDocumento(a.r) || `Bozza del ${dataBreve(a.r.verbale.data)}`);
      link.href = "#v-" + a.r.id;
      const dove = elemento("td");
      dove.append(link, elemento("span", ` A${String(a.n).padStart(2, "0")}` + (a.r.verbale.centro_tipo ? ` · ${nomeCentro(a.r.verbale)}` : ""), "tenue"));
      const st = scaduta(a, giorno) ? ["Scaduta", "scaduta"] : [STATI_AZIONE[a.stato], a.stato];
      tr.append(elemento("td", a.scadenza ? dataBreve(a.scadenza) : "Senza scadenza"), elemento("td", a.responsabile || "–"),
        elemento("td", a.attivita || "–"), elemento("td", st[0], "stato " + st[1]), dove);
      return tr;
    }));
    $("#vuoto-azioni").hidden = visti.length > 0;
    $("#conta-azioni").textContent = `${visti.length} ${visti.length === 1 ? "azione" : "azioni"} su ${azioni.length}.`;
  };
  for (const c of [cerca, stato, resp]) c.addEventListener(c === cerca ? "input" : "change", disegna);
  $("#esporta-azioni").addEventListener("click", () => {
    const cella = (x) => `"${String(x ?? "").replace(/"/g, '""')}"`;
    const righe = [["Scadenza", "Responsabile", "Attività", "Stato", "Verbale", "N.", "Centro di costo", "Oggetto riunione", "Data riunione"],
      ...visti.map((a) => [dataBreve(a.scadenza).replace("–", ""), a.responsabile, a.attivita, scaduta(a, giorno) ? "Scaduta" : STATI_AZIONE[a.stato],
        codiceDocumento(a.r) || "Bozza", `A${String(a.n).padStart(2, "0")}`, nomeCentro(a.r.verbale), a.r.verbale.titolo, dataBreve(a.r.verbale.data)])];
    // Punto e virgola e BOM: Excel in italiano lo apre già diviso in colonne e con le lettere accentate giuste.
    filePronto(new File(["\ufeff" + righe.map((x) => x.map(cella).join(";")).join("\r\n")], `Azioni ${giorno}.csv`, { type: "text/csv" }));
  });
  disegna();
}

// ---------------------------------------------------------------- impostazioni e copie

async function paginaImpostazioni(messaggio = "", classe = "") {
  const imp = await impostazioni(), quanti = (await tutti()).length;
  mostra("t-impostazioni");
  if (messaggio) $("h1", pagina).after(elemento("p", messaggio, "avviso " + classe));
  const form = $("#impostazioni");
  for (const k of ["nome", "sigla", "azienda", "recapiti", "invio_email"]) form.elements[k].value = imp[k] ?? "";
  if (!form.elements.nome.value) form.elements.nome.value = utente;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const b = $("button", form), nuove = Object.fromEntries(["nome", "sigla", "azienda", "recapiti", "invio_email"].map((k) => [k, pulisci(form.elements[k].value, 1000)]));
    nuove.sigla = nuove.sigla.toUpperCase();
    b.disabled = true;
    try { await imposta(nuove); } catch (err) { b.disabled = false; $("#esito-imp").textContent = err.message; return; }
    if (nuove.nome) { utente = nuove.nome; mostraUtente(); }
    await paginaImpostazioni("Impostazioni salvate.");
    scrollTo(0, 0);
  });
  $("#ultima-copia").textContent = `Verbali su questo dispositivo: ${quanti}. ` + (imp.copia ? `Ultima esportazione: ${quando(imp.copia)}.` : "Nessuna esportazione ancora fatta.");
  $("#copia").addEventListener("click", async () => {
    const sigla = (await impostazioni()).sigla || "";
    filePronto(fileDati(await tutti(), `Verbali ${sigla} ${adesso().slice(0, 16).replace("T", " ").replace(":", ".")}`.replace("  ", " ")), null, () => imposta({ copia: adesso() }));
  });
  $("#ripristina").addEventListener("change", async (e) => {
    if (!e.target.files.length) return;
    try {
      await paginaImpostazioni(await importaFile([...e.target.files]));
    } catch (err) {
      await paginaImpostazioni(err.message, "errore");
    }
    scrollTo(0, 0);
  });
  // ---- archivio comune
  const arch = collegamento(imp), esitoArch = (x, errore = false) => { $("#esito-archivio").textContent = x; $("#esito-archivio").className = errore ? "avviso-testo" : "tenue"; };
  $("#archivio-scollegato").hidden = Boolean(arch);
  $("#archivio-collegato").hidden = !arch;
  $("#archivio-capo").hidden = arch?.ruolo !== "capo";
  if (arch) $("#archivio-ruolo").textContent = arch.ruolo === "capo" ? "Questo dispositivo è collegato come responsabile: qui arrivano i verbali dei colleghi." : "Questo dispositivo è collegato come collega: con Invia i verbali vanno al responsabile.";
  $("#invito-collega").addEventListener("click", async () => {
    const x = leggiInvito($("#invito").value);
    if (!x) { esitoArch("Questo non è un link d'invito valido: copialo intero dal messaggio ricevuto.", true); return; }
    if (await collegaConInvito(x)) await paginaImpostazioni("Collegato all'archivio comune.");
  });
  $("#collega-capo").addEventListener("click", async (e) => {
    const url = $("#url-script").value.trim();
    if (!URL_SCRIPT.test(url)) { esitoArch("L'indirizzo deve iniziare con https://script.google.com/ e finire con /exec.", true); return; }
    e.target.disabled = true;
    esitoArch("Collegamento in corso…");
    try {
      const x = await chiamaArchivio({ url, chiave: "" }, { azione: "configura" });
      await imposta({ archivio: { url, chiave: x.capo, ruolo: "capo", invio: x.invio }, ricevuto_fino: 0 });
      sincronizzaSilenzioso();
      await paginaImpostazioni("Archivio comune collegato. Ora manda ai colleghi il link d'invito.");
    } catch (err) { e.target.disabled = false; esitoArch(err.message, true); }
  });
  const mandaLink = async (testo, titolo) => {
    try { if (navigator.share) { await navigator.share({ title: titolo, text: testo }); return; } } catch (err) { if (err?.name === "AbortError") return; }
    esitoArch((await copiaTesto(testo)) ? "Link copiato: incollalo in un messaggio." : testo);
  };
  if (arch?.ruolo === "capo") {
    $("#link-colleghi").addEventListener("click", () => mandaLink(`Apri questo link per collegare l'app Verbali COGECO7 e inviarmi i verbali:\n${linkInvito(arch.url, arch.invio, "collega")}\n\nSe l'app è già installata, copia il link e incollalo nell'app in Impostazioni › Archivio comune.`, "Invito app Verbali"));
    $("#link-capo").addEventListener("click", () => mandaLink(linkInvito(arch.url, arch.chiave, "capo"), "Link del responsabile"));
  }
  $("#prova-archivio").addEventListener("click", async (e) => {
    e.target.disabled = true;
    esitoArch("Provo il collegamento…");
    try {
      if (arch.ruolo === "capo") {
        const x = await chiamaArchivio(arch, { azione: "ricevi", dopo: 0 });
        esitoArch(`Collegamento funzionante. Nell'archivio ci sono ${x.verbali.length} verbali inviati.`);
        const esito = await sincronizza();
        if (esito.cambiati) esitoArch(`Collegamento funzionante. Arrivati adesso ${esito.cambiati} verbali: li trovi nell'elenco.`);
      } else {
        await chiamaArchivio(arch, { azione: "invia", verbali: [] });
        const x = await sincronizza();
        esitoArch(`Collegamento funzionante.${x.inviati ? ` Inviati adesso ${x.inviati} verbali in attesa.` : " Nessun verbale in attesa di invio."}`);
      }
    } catch (err) { esitoArch(err.message, true); } finally { e.target.disabled = false; }
  });
  $("#scollega").addEventListener("click", async () => {
    if (!(await chiedi("Scollegare questo dispositivo dall'archivio comune? I verbali già presenti restano qui.", "Scollega"))) return;
    await imposta({ archivio: null });
    await paginaImpostazioni("Dispositivo scollegato dall'archivio comune.");
  });
  $("#versione").textContent = `Versione ${VERSIONE}`;
}

async function ripristina(dati, salta = false) {
  if (dati?.tipo !== "verbali-cogeco7" || !Array.isArray(dati.verbali)) throw new Error("Questo file non è un'esportazione dei verbali.");
  const intero = (x) => (Number.isInteger(x) && x >= 0 ? x : 0);
  const momento = (x) => (/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(x) ? x : adesso());
  const lista = dati.verbali.map((r) => {
    const numero = intero(r?.numero) || null;
    if (typeof r?.id !== "string" || !/^[\w-]{8,64}$/.test(r.id) || (numero && (!/^(CAN|INT)-[A-Z0-9._-]{1,20}$/.test(r.centro) || !/^[A-Z]{1,3}$/.test(r.sigla) || !intero(r.anno)))) {
      throw new Error("Il file è danneggiato: non è stato importato nulla.");
    }
    return {
      id: r.id, stato: numero && r.stato === "definitivo" ? "definitivo" : "bozza", centro: numero ? r.centro : "", anno: numero ? r.anno : null,
      numero, sigla: numero ? r.sigla : "", revisione: intero(r.revisione), versione: intero(r.versione), creato: momento(r.creato),
      modificato: momento(r.modificato), verbale: pulisciVerbale(r.verbale),
      firme: numero && r.stato === "definitivo" ? pulisciFirme(r.firme) : {}, storia: pulisciStoria(r.storia), condiviso: r.condiviso === true,
    };
  });
  let nuovi = 0, aggiornati = 0;
  const presenti = await tutti(), daMettere = [], saltati = [];
  const codici = new Map(presenti.filter((x) => x.numero).map((x) => [codiceDocumento(x), x.id]));
  for (const r of lista) {
    const ora = presenti.find((x) => x.id === r.id), codice = codiceDocumento(r);
    if (codice && codici.has(codice) && codici.get(codice) !== r.id) {
      if (salta) { saltati.push(codice); continue; }
      throw new Error(`Due verbali diversi hanno lo stesso codice ${codice}: non è stato importato nulla. Controlla che ogni dispositivo abbia una sigla diversa nelle Impostazioni.`);
    }
    if (codice) codici.set(codice, r.id);
    if (!ora || ora.versione < r.versione) daMettere.push([r, ora]);
  }
  for (const [r, ora] of daMettere) {
    try { await mettiVerbale(r); } catch (e) { throw new Error(`${e.message} Importati ${nuovi + aggiornati} verbali su ${daMettere.length}: ripeti l'importazione per completarla.`); }
    if (ora) aggiornati++; else nuovi++;
  }
  return { nuovi, aggiornati, saltati };
}

// ---------------------------------------------------------------- archivio comune (Google Drive del responsabile)
// I verbali inviati vanno in uno script Google del responsabile. Indirizzo e chiave arrivano con il link d'invito:
// non sono scritti nel codice, che è pubblico.

const SITO = "https://gseritti-commits.github.io/verbali-cogeco7/";
const URL_SCRIPT = /^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/;
const collegamento = (imp) => (imp.archivio?.url && imp.archivio?.chiave ? imp.archivio : null);
async function chiamaArchivio(arch, dati) {
  let risposta, x;
  try {
    risposta = await fetch(arch.url, { method: "POST", body: JSON.stringify({ ...dati, chiave: arch.chiave ?? "" }), redirect: "follow" });
  } catch {
    throw new Error(navigator.onLine === false ? "Archivio comune non raggiungibile: serve internet."
      : "Lo script Google non risponde. Controlla che sia pubblicato come Applicazione web con «Esegui come: Me» e «Chi ha accesso: Chiunque», e che l'indirizzo finisca con /exec.");
  }
  try { x = await risposta.json(); } catch {
    throw new Error("Google ha risposto con una pagina invece che con i dati: lo script non è pubblicato per «Chiunque», oppure l'indirizzo non è quello che finisce con /exec.");
  }
  if (!x?.ok) throw new Error(x?.errore || "Errore dell'archivio comune.");
  return x;
}
const linkInvito = (url, chiave, ruolo) => `${SITO}#${ruolo === "capo" ? "responsabile" : "collega"}=${encodeURIComponent(btoa(JSON.stringify({ u: url, k: chiave })))}`;
function leggiInvito(testo) {
  const m = /#(collega|responsabile)=([^&\s]+)/.exec(testo ?? "");
  if (!m) return null;
  try {
    const x = JSON.parse(atob(decodeURIComponent(m[2])));
    if (URL_SCRIPT.test(x.u) && /^[a-f0-9]{20,64}$/.test(x.k)) return { url: x.u, chiave: x.k, ruolo: m[1] === "responsabile" ? "capo" : "collega" };
  } catch { /* link rovinato */ }
  return null;
}
async function collegaConInvito(arch) {
  const ora = collegamento(await impostazioni());
  // Il responsabile che apre per prova il link dei colleghi non perde il suo ruolo.
  if (ora?.ruolo === "capo" && arch.ruolo === "collega" && ora.url === arch.url) {
    await chiedi("Questo dispositivo è già collegato come responsabile: il link dei colleghi serve ai loro telefoni. Non cambio nulla.", "Va bene");
    return false;
  }
  const capo = arch.ruolo === "capo";
  // Il link dei colleghi collega da solo: il collega apre la pagina, compila e preme Invia.
  if (!capo && !ora) {
    await imposta({ archivio: arch, ricevuto_fino: 0 });
    sincronizzaSilenzioso();
    return true;
  }
  if (!capo && ora?.url === arch.url && ora.chiave === arch.chiave) return false;
  const domanda = capo ? "Collegare questo dispositivo all'archivio comune come responsabile? Qui compariranno i verbali inviati dai colleghi."
    : "Collegare quest'app all'archivio comune? Con il tasto Invia i tuoi verbali arriveranno al responsabile.";
  if (!(await chiedi(domanda, "Collega"))) return false;
  await imposta({ archivio: arch, ricevuto_fino: 0 });
  sincronizzaSilenzioso();
  return true;
}

let sincronizzando = null, erroreArchivio = "", saltatiArchivio = "";
/** Manda i verbali inviati e modificati; sul dispositivo del responsabile riceve quelli dei colleghi. */
function sincronizza() {
  sincronizzando ??= (async () => {
    const imp = await impostazioni(), arch = collegamento(imp);
    if (!arch) return { cambiati: 0, inviati: 0 };
    const inviati = { ...(imp.inviati ?? {}) };
    const daInviare = (await tutti()).filter((r) => r.condiviso && (inviati[r.id] ?? -1) < r.versione);
    for (let i = 0; i < daInviare.length; i += 5) {
      const gruppo = daInviare.slice(i, i + 5), x = await chiamaArchivio(arch, { azione: "invia", verbali: gruppo });
      for (const r of gruppo) if (x.salvati?.includes(r.id)) inviati[r.id] = r.versione;
      await imposta({ inviati });
    }
    let cambiati = 0;
    if (arch.ruolo === "capo") {
      const x = await chiamaArchivio(arch, { azione: "ricevi", dopo: Math.max(0, (imp.ricevuto_fino ?? 0) - 120000) });
      const arrivati = (Array.isArray(x.verbali) ? x.verbali : []).map((r) => ({ ...r, condiviso: true }));
      if (arrivati.length) {
        const esito = await ripristina({ tipo: "verbali-cogeco7", verbali: arrivati }, true);
        cambiati = esito.nuovi + esito.aggiornati;
        if (esito.saltati.length) saltatiArchivio = `Non ricevuti ${esito.saltati.join(", ")}: hanno lo stesso codice di un altro verbale. Ogni dispositivo deve avere una sigla diversa.`;
        for (const r of arrivati) if ((inviati[r.id] ?? -1) < r.versione) inviati[r.id] = r.versione;  // arrivano dall'archivio: non si rimandano
      }
      await imposta({ inviati, ricevuto_fino: Number(x.ora) || Date.now() });
    }
    await imposta({ ultima_sincronia: adesso() });
    return { cambiati, inviati: daInviare.length };
  })().finally(() => { sincronizzando = null; });
  return sincronizzando;
}
/** In sottofondo: senza rete non fa nulla; i verbali restano in coda. */
async function sincronizzaSilenzioso() {
  if (navigator.onLine === false) return;
  try {
    const x = await sincronizza();
    erroreArchivio = "";
    if (attuale === "#elenco" && (x.cambiati || x.inviati) && !$("#cerca")?.value) disegnaPagina();
  } catch (e) { erroreArchivio = e.message; }
}
window.addEventListener("online", sincronizzaSilenzioso);
setInterval(() => { if (document.visibilityState === "visible") sincronizzaSilenzioso(); }, 3 * 60000);

// ---------------------------------------------------------------- navigazione

let attuale = "";
/** Cambia pagina; soloNome aggiorna l'indirizzo senza ridisegnare. */
function vai(meta, soloNome = false) {
  if (soloNome) { attuale = meta; location.replace(meta); } else location.hash = meta;
}
let giro = 0;
async function naviga() {
  const invito = leggiInvito(location.hash);
  if (invito) {
    location.replace("#elenco");
    try {
      if (await collegaConInvito(invito)) attuale = "";
    } catch { /* si vede nelle Impostazioni */ }
  }
  const meta = location.hash || "#elenco";
  // Versione nuova dell'app pronta: si applica uscendo dal verbale (le modifiche sono già salvate).
  if (window.aggiornamentoPronto && !/^#(v-|nuovo)/.test(meta) && attuale && /^#(v-|nuovo)/.test(attuale)) {
    try { await chiudiPagina(); } catch { /* resta il recupero automatico */ }
    location.reload();
    return;
  }
  if (meta === attuale) return;
  const mio = ++giro;
  try {
    await chiudiPagina();
  } catch {  // non si perde quello che non è stato salvato
    if (mio !== giro) return;
    if (!(await chiedi("Le ultime modifiche non sono state salvate. Uscire lo stesso?", "Esci"))) { location.replace(attuale); return; }
    sospeso.metti(null);
  }
  if (mio !== giro) return;
  chiudiPagina = async () => {};
  attuale = meta;
  for (const d of ["#pronto", "#firma"]) if ($(d).open) $(d).close();
  await disegnaPagina();
}
async function disegnaPagina() {
  const meta = attuale;
  document.querySelectorAll(".barra nav a").forEach((a) => {
    const qui = a.getAttribute("href") === meta || (a.getAttribute("href") === "#elenco" && !["#azioni", "#impostazioni"].includes(meta));
    if (qui) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  const attesa = setTimeout(() => pagina.replaceChildren(elemento("p", "Carico…", "vuoto")), 150);
  try {
    if (meta === "#nuovo") await paginaVerbale(null);
    else if (meta.startsWith("#v-")) await paginaVerbale(meta.slice(3));
    else if (meta === "#impostazioni") await paginaImpostazioni();
    else if (meta === "#azioni") await paginaAzioni();
    else await paginaElenco();
  } catch (e) {
    const b = elemento("button", "Riprova");
    b.onclick = disegnaPagina;
    clearTimeout(attesa);
    pagina.replaceChildren(elemento("p", e.message || "Qualcosa non ha funzionato.", "avviso errore"), b);
  } finally { clearTimeout(attesa); }
  scrollTo(0, 0);
}
window.addEventListener("hashchange", naviga);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") sincronizzaSilenzioso();
  if (document.visibilityState === "visible" && attuale === "#elenco" && !$("#cerca")?.value && !$("#filtro")?.value) disegnaPagina();
});

// Avvio: si riparte da quello che era aperto e non ancora salvato.
const daRecuperare = sospeso.leggi();
if (daRecuperare?.r?.id && location.hash !== "#v-" + daRecuperare.r.id) location.replace("#v-" + daRecuperare.r.id);
$("#utente").addEventListener("click", () => { chiediNome(false).catch(() => {}); });
(async () => {
  try {
    utente = (await impostazioni()).nome || "";
    mostraUtente();
    if (!utente) await chiediNome(true);
  } catch { /* l'errore dell'archivio si vede nella pagina */ }
  await naviga();
  sincronizzaSilenzioso();
})();
