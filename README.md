# Verbali COGECO7

App per i verbali di riunione: si apre dal browser o si installa sul telefono e funziona anche senza internet.
App pubblicata: https://gseritti-commits.github.io/verbali-cogeco7/
I verbali restano sui dispositivi. Quelli inviati dai colleghi passano dallo script Google del responsabile: su questo sito non ci sono verbali.

## Cartelle
- `sorgenti/`: il codice leggibile dell'app (index.html, app.js, comune.js, modulo.js per PDF e Word, correttore.js, firma.js, style.css).
- `risorse/`: logo, caratteri Montserrat (licenza OFL), librerie pdfmake 0.2.23 e docx (licenza MIT), incorporati nell'app.
- `strumenti/`: script che uniscono sorgenti e risorse nell'app pubblicata.
- `script/Codice.gs`: lo script Google (archivio comune) da incollare in script.google.com. Non contiene chiavi: le crea lui al primo collegamento.
- `budget/`: app separata "Costi previsionali" (costi previsti per mese, consolidati ogni 3 mesi), in un solo file `index.html` scritto a mano (nessuna ricostruzione). Vedi `budget/README.md`.
- Nella cartella principale ci sono i file **pubblicati**: `index.html`, `sw.js`, `manifest.webmanifest` e le icone. Sono generati: non modificarli a mano.

## Modificare l'app
1. Modifica i file in `sorgenti/`.
2. Aumenta la versione in **due** posti: `VERSIONE` in `sorgenti/comune.js` e `VER` in `strumenti/pwa.py`. Senza il secondo i telefoni non scaricano la versione nuova.
3. Ricostruisci: `python3 strumenti/crea_app.py` (serve Python 3 con Pillow: `pip install pillow`).
4. Prova `index.html` nel browser (senza rete deve funzionare uguale), poi fai commit e push su `main`. GitHub Pages pubblica in un paio di minuti e le app installate si aggiornano da sole alla prima apertura con internet.

## Regole importanti
- I dati salvati (IndexedDB "verbali-cogeco7-offline") devono restare leggibili: aggiungi campi, non rinominarli.
- Il formato di esportazione (`tipo: "verbali-cogeco7"`) è lo stesso dell'app online in Claude: non cambiarlo.
- L'archivio è pubblico: non scrivere mai nel codice chiavi, indirizzi dello script, link d'invito o verbali.
- Se modifichi `script/Codice.gs`, il responsabile deve incollarlo di nuovo nel suo script e ripubblicarlo (Gestisci deployment → Nuova versione), così l'indirizzo resta uguale.
