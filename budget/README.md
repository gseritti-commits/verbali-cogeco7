# Costi previsionali

App in un solo file, `index.html`, indipendente dai Verbali. Per ogni voce di costo: importi previsti mese per mese e costo consolidato ogni 3 mesi.

- **Consolida il trimestre**: blocca il trimestre; nei totali dell'anno i costi reali sostituiscono il previsto. Si può riaprire.
- **Anno aggiornato** = trimestri consolidati + previsto degli altri.
- **Dati**: nella pagina su claude.ai stanno nel suo archivio (`voci`, `anni`); aperta come file, nel browser (localStorage `costi-previsionali-v1`). Aggiungere campi, non rinominarli.
- L'archivio GitHub è pubblico: non caricarci costi reali.
- Non pubblicarla su GitHub Pages senza escludere `/budget/` dal service worker dei Verbali (`strumenti/pwa.py`), che altrimenti aprirebbe i Verbali.
