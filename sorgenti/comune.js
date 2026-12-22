"use strict";
// Dati e testi usati sia dalle pagine sia dai documenti.
const VERSIONE = "1.5 (pagina per i colleghi: compila e invia)";
/** Identificativo casuale; funziona anche dove crypto.randomUUID non c'è (pagina aperta da file su browser vecchi). */
function uuid() {
  if (window.crypto?.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16)), h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
const AZIENDA = {
  azienda: "Cogeco 7 s.r.l.",
  recapiti: `www.cogeco7.com - info@cogeco7.it - info@pec.cogeco7.com
Via Ostiense 118 - 00154 Roma (RM) - +39 06 492421
Iscrizione nel Registro Imprese di Roma, C.F. e P.IVA 09433891000 – REA RM-1162164
Capitale sociale 500.000,00 € i.v.
SOA N. 14626/63/01 – UNI-CEI11352 ESCO
ISO9001 – ISO14001 – ISO45001 – ISO37001 – SA8000 – PDR 125 – ISO14064 – ISO20400 – ISO30415 – ISO39001 – ISO 50001 – FGAS`,
};
const PRESENZE = { presente: "Presente", remoto: "Da remoto", assente: "Assente" };
const STATI_AZIONE = { aperta: "Aperta", fatta: "Fatta" };
const CENTRI = { cantiere: ["Cantiere", "CAN"], interno: ["Interno", "INT"] };
/** Chi firma: presidente, verbalizzante e tutti gli altri presenti, anche da remoto. [chiave, ruolo, nome] */
function firmatari(v) {
  const uguale = (x) => x.trim().replace(/\s+/g, " ").toLocaleLowerCase("it"), gia = [uguale(v.presiede), uguale(v.verbalizzante)];
  return [["presiede", "Presiede", v.presiede], ["verbalizzante", "Verbalizza", v.verbalizzante],
    ...v.partecipanti.map((p, i) => ["p" + i, p.ruolo || "Partecipante", p.nome, p.presenza])
      .filter(([, , nome, presenza]) => presenza !== "assente" && !(nome && gia.includes(uguale(nome)))).map((x) => x.slice(0, 3))];
}
/** Firme disegnate a mano: elenco dei tratti (pochi KB) oppure, nelle prime, un'immagine PNG. */
function pulisciFirme(d) {
  const misura = (x) => Number.isFinite(x) && x >= 1 && x <= 2000, esito = {};
  for (const [k, f] of Object.entries(d && typeof d === "object" ? d : {})) {
    if (!/^(presiede|verbalizzante|p\d{1,3})$/.test(k) || !misura(f?.w) || !misura(f?.h)) continue;
    const firma = { w: f.w, h: f.h, quando: /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(f.quando) ? f.quando : "" };
    if (Array.isArray(f.tratti) && f.tratti.length && f.tratti.length <= 300 && f.tratti.every((x) => typeof x === "string" && x.length < 20000 && /^\d+,\d+( \d+,\d+)*$/.test(x))) firma.tratti = [...f.tratti];
    else if (typeof f.img === "string" && f.img.length < 90000 && /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(f.img)) firma.img = f.img;
    else continue;
    esito[k] = firma;
  }
  return esito;
}
const MESI = "gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre".split(" ");

const dataLunga = (iso) => {
  if (!iso) return "";
  const [a, m, g] = iso.split("-").map(Number);
  return `${g} ${MESI[m - 1]} ${a}`;
};
const dataBreve = (iso) => (iso ? iso.split("-").reverse().join("/") : "–");

/** Es. VR-CAN-2501-2026-T001. Vuoto finché il verbale non è mai stato reso definitivo. */
const codiceDocumento = (r) =>
  r.numero ? ["VR", r.centro, r.anno, r.sigla + String(r.numero).padStart(3, "0")].join("-") : "";

const pulisci = (x, massimo) =>
  (typeof x === "string" ? x : "").replace(/\r\n/g, "\n").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, "").trim().slice(0, massimo);
const dataValida = (x) => (/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(x) ? x : "");
const oraValida = (x) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(x) ? x : "");
const codiceCentro = (x) => pulisci(x, 20).toUpperCase().replace(/[^A-Z0-9._-]+/g, "-").replace(/^[-.]+|[-.]+$/g, "");

/** Tiene solo i campi noti, anche per i dati che arrivano da una copia di sicurezza. */
function pulisciVerbale(d) {
  d = d && typeof d === "object" ? d : {};
  const breve = (x) => pulisci(x, 200), lungo = (x) => pulisci(x, 20000);
  const automatici = ["presenza", "stato", "id"];  // da soli non bastano a tenere una riga
  const righe = (lista, campi) => (Array.isArray(lista) ? lista : []).slice(0, 200)
    .map((r) => Object.fromEntries(Object.entries(campi).map(([k, f]) => [k, f(r?.[k])])))
    .filter((r) => Object.entries(r).some(([k, x]) => x && !automatici.includes(k)));
  return {
    centro_tipo: Object.hasOwn(CENTRI, d.centro_tipo) ? d.centro_tipo : "",
    centro_codice: codiceCentro(d.centro_codice), centro_nome: breve(d.centro_nome),
    titolo: breve(d.titolo), data: dataValida(d.data), ora_inizio: oraValida(d.ora_inizio), ora_fine: oraValida(d.ora_fine),
    luogo: breve(d.luogo), presiede: breve(d.presiede), verbalizzante: breve(d.verbalizzante),
    partecipanti: righe(d.partecipanti, { nome: breve, ruolo: breve, email: (x) => pulisci(x, 200).replace(/\s+/g, ""), presenza: (p) => (Object.hasOwn(PRESENZE, p) ? p : "presente") }),
    argomenti: righe(d.argomenti, { titolo: breve, discussione: lungo, decisione: lungo }),
    azioni: righe(d.azioni, {
      id: (x) => (/^[a-z0-9]{6,16}$/.test(x) ? x : ""), attivita: (x) => pulisci(x, 1000), responsabile: breve, scadenza: dataValida,
      stato: (x) => (Object.hasOwn(STATI_AZIONE, x) ? x : "aperta"),
    }),
    note: lungo(d.note), prossima_data: dataValida(d.prossima_data), prossima_ora: oraValida(d.prossima_ora),
  };
}

// ---------------------------------------------------------------- automatismi (versione 2.3)

const emailValida = (x) => /^[^\s@<>,;:"()[\]]+@[^\s@<>,;:"()[\]]+\.[A-Za-z]{2,}$/.test(x ?? "");
const nuovoId = () => uuid().replace(/-/g, "").slice(0, 12);
const oggi = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const minuti = (h) => (h ? Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5)) : null);
/** Es. "1 h 30 min"; vuoto se manca un orario o la fine è prima dell'inizio. */
function durata(v) {
  const a = minuti(v.ora_inizio), b = minuti(v.ora_fine);
  if (a === null || b === null || b <= a) return "";
  const m = b - a;
  return [Math.floor(m / 60) ? `${Math.floor(m / 60)} h` : "", m % 60 ? `${m % 60} min` : ""].filter(Boolean).join(" ");
}
const scaduta = (a, giorno = oggi()) => a.stato !== "fatta" && Boolean(a.scadenza) && a.scadenza < giorno;
const stessoNome = (a, b) => (a ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase("it") === (b ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase("it");

/** Numeri del verbale, mostrati nella scheda e usati nell'email. */
function riepilogo(v) {
  const conta = (f) => v.partecipanti.filter(f).length, giorno = oggi();
  return {
    presenti: conta((p) => p.presenza === "presente"), remoto: conta((p) => p.presenza === "remoto"), assenti: conta((p) => p.presenza === "assente"),
    argomenti: v.argomenti.length, decisioni: v.argomenti.filter((a) => a.decisione).length,
    azioni: v.azioni.length, aperte: v.azioni.filter((a) => a.stato !== "fatta").length, fatte: v.azioni.filter((a) => a.stato === "fatta").length,
    scadute: v.azioni.filter((a) => scaduta(a, giorno)).length, durata: durata(v),
  };
}

/** Controlli sul contenuto: [grave, testo]. Le gravi vengono ricordate prima di rendere definitivo. */
function controlli(v) {
  const esito = [], azione = (i) => `Azione A${String(i + 1).padStart(2, "0")}`;
  if (v.ora_inizio && v.ora_fine && minuti(v.ora_fine) <= minuti(v.ora_inizio)) esito.push([true, "L'ora di fine non è dopo l'ora di inizio."]);
  if (v.prossima_data && v.data && v.prossima_data <= v.data) esito.push([true, "La prossima riunione non è dopo la data di questa."]);
  if (v.prossima_ora && !v.prossima_data) esito.push([false, "Per la prossima riunione c'è l'ora ma manca la data."]);
  const nomi = v.partecipanti.map((p) => p.nome).filter(Boolean);
  nomi.forEach((n, i) => { if (nomi.findIndex((x) => stessoNome(x, n)) !== i) esito.push([false, `${n} è scritto due volte tra i partecipanti.`]); });
  v.partecipanti.forEach((p) => { if (p.email && !emailValida(p.email)) esito.push([true, `L'email di ${p.nome || "un partecipante"} non sembra giusta: ${p.email}`]); });
  nomi.push(...[v.presiede, v.verbalizzante].filter(Boolean));
  v.azioni.forEach((a, i) => {
    if (!a.attivita) esito.push([false, `${azione(i)}: manca la descrizione dell'attività.`]);
    if (!a.responsabile) esito.push([false, `${azione(i)}: manca il responsabile.`]);
    else if (nomi.length && !nomi.some((x) => stessoNome(x, a.responsabile))) esito.push([false, `${azione(i)}: ${a.responsabile} non è tra i partecipanti.`]);
    if (!a.scadenza) esito.push([false, `${azione(i)}: manca la scadenza.`]);
    else if (v.data && a.scadenza < v.data && a.stato !== "fatta") esito.push([true, `${azione(i)}: la scadenza è prima della data della riunione.`]);
  });
  v.argomenti.forEach((a, i) => { if (!a.titolo && (a.discussione || a.decisione)) esito.push([false, `Argomento 4.${i + 1}: manca il titolo.`]); });
  return esito;
}

/** Chi ha fatto cosa e quando: [{ chi, quando, cosa }], dal più vecchio. Viaggia con il verbale anche in Esporta/Importa. */
function pulisciStoria(x) {
  return (Array.isArray(x) ? x : []).slice(-300).map((e) => ({
    chi: pulisci(e?.chi, 200) || "Sconosciuto", quando: /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(e?.quando) ? e.quando : "", cosa: pulisci(e?.cosa, 300),
  })).filter((e) => e.cosa && e.quando);
}
