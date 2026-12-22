/**
 * Archivio comune dei verbali COGECO7, sul Google Drive di chi lo installa.
 * I colleghi mandano qui i verbali con il tasto Invia; il responsabile li vede nella sua app.
 * Le chiavi sono create da sole al primo collegamento e restano solo qui (Proprietà dello script):
 * nel codice non c'è nessun segreto.
 */
const CARTELLA = "Verbali COGECO7 - archivio";
const MAX = 300000;  // un verbale con molte firme resta sotto questa misura

function cartella_() {
  const it = DriveApp.getFoldersByName(CARTELLA);
  return it.hasNext() ? it.next() : DriveApp.createFolder(CARTELLA);
}
function risposta_(x) {
  return ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON);
}
function chiave_() {
  return Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "").slice(0, 8);
}

function doGet() {
  return risposta_({ ok: true, app: "verbali-cogeco7", configurato: Boolean(PropertiesService.getScriptProperties().getProperty("CAPO")) });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const q = JSON.parse(e.postData.contents || "{}"), p = PropertiesService.getScriptProperties();
    let capo = p.getProperty("CAPO"), invio = p.getProperty("INVIO");

    // Primo collegamento del responsabile: crea le chiavi. Dopo, solo con la chiave del responsabile.
    if (q.azione === "configura") {
      if (!capo) {
        capo = chiave_();
        invio = chiave_();
        p.setProperties({ CAPO: capo, INVIO: invio });
        cartella_();
      } else if (q.chiave !== capo) {
        return risposta_({ ok: false, errore: "L'archivio è già collegato a un responsabile. Usa il suo link oppure chiedi a lui." });
      }
      return risposta_({ ok: true, capo: capo, invio: invio });
    }
    const sonoCapo = Boolean(capo) && q.chiave === capo;
    if (!sonoCapo && !(invio && q.chiave === invio)) return risposta_({ ok: false, errore: "Chiave non valida: chiedi un nuovo link d'invito." });

    if (q.azione === "invia") {
      const c = cartella_(), salvati = [];
      for (const r of (Array.isArray(q.verbali) ? q.verbali : []).slice(0, 20)) {
        if (!r || typeof r.id !== "string" || !/^[\w-]{8,64}$/.test(r.id)) continue;
        const testo = JSON.stringify(r);
        if (testo.length > MAX) continue;
        const nome = r.id + ".json", it = c.getFilesByName(nome);
        if (it.hasNext()) {
          const f = it.next();
          let prima = -1;
          try { prima = JSON.parse(f.getBlob().getDataAsString()).versione; } catch (err) { /* file rovinato: si sostituisce */ }
          if (Number(r.versione) > Number(prima)) f.setContent(testo);
        } else {
          c.createFile(nome, testo, "application/json");
        }
        salvati.push(r.id);
      }
      return risposta_({ ok: true, salvati: salvati });
    }

    if (q.azione === "ricevi") {
      if (!sonoCapo) return risposta_({ ok: false, errore: "Solo il responsabile riceve i verbali." });
      const ora = Date.now(), dopo = Number(q.dopo) || 0, verbali = [];
      const it = cartella_().getFiles();
      while (it.hasNext()) {
        const f = it.next();
        if (f.getLastUpdated().getTime() < dopo || !/\.json$/.test(f.getName())) continue;
        try { verbali.push(JSON.parse(f.getBlob().getDataAsString())); } catch (err) { /* salta */ }
      }
      return risposta_({ ok: true, ora: ora, verbali: verbali });
    }
    return risposta_({ ok: false, errore: "Richiesta sconosciuta." });
  } catch (err) {
    return risposta_({ ok: false, errore: "Errore dell'archivio: " + err });
  } finally {
    lock.releaseLock();
  }
}

/** Da eseguire a mano solo per cambiare le chiavi (tutti i link d'invito vecchi smettono di funzionare). */
function nuoveChiavi() {
  PropertiesService.getScriptProperties().deleteAllProperties();
}
