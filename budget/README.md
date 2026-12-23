# Budget impresa edile

App in un solo file: `index.html`. Si apre con un doppio clic nel browser e funziona senza internet. È indipendente dai Verbali.

## Come calcola
- **Commesse**: i lavori da eseguire (contratto meno già eseguito) si distribuiscono in parti uguali tra inizio e fine, oppure mese per mese a mano. I costi "per finire" maturano in proporzione ai lavori.
- **Trattative**: escluse, pesate per probabilità o contate al 100%, a scelta.
- **Conto economico**: ricavi − costi di commessa − spese generali − ammortamenti − oneri finanziari. Imposte stimate con un'aliquota unica (27,9% modificabile).
- **Cassa**: IVA esclusa; incassi e pagamenti spostati dei mesi indicati. La ritenuta a garanzia resta fra i crediti di fine anno. Le imposte entrano in cassa solo se inserite fra gli altri movimenti.
- **Scostamenti**: consuntivi e budget cumulati da gennaio al mese scelto.

## Regole
- I dati stanno nel browser (localStorage `budget-edile-v1`) e nel file di copia (`tipo: "budget-edile"`): aggiungere campi, non rinominarli.
- L'archivio è pubblico: non caricare qui budget reali o copie di sicurezza.
- Prima di pubblicarla su GitHub Pages: il service worker dei Verbali intercetta anche `/budget/` e aprirebbe i Verbali. Va escluso quel percorso in `strumenti/pwa.py`, aumentando la versione.
