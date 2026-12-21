# Commessa 447AQU – Decostruzione selettiva C.A.S.E. L'Aquila
## Resoconto incrociato dei costi AQU S.C.A R.L. ↔ COGECO7 SRL (dati al 30/11/2026)

Fonti: le due schede progetto/nodo stampate il 21/12/2026: AQU (29 pagine) e Cogeco7 (38 pagine).
I PDF non hanno un testo estraibile, quindi i dati sono stati letti con l'OCR. Ogni subtotale di voce,
ogni totale di nodo e il totale generale ricostruiti coincidono al centesimo con quelli stampati.

---

### 1. Totali delle due schede

| | AQU S.C.A R.L. | COGECO7 SRL |
|---|---:|---:|
| Costi | 1.474.873,13 | 1.721.230,12 |
| Ricavi | 2.256.371,80 | 2.772.946,00 |
| Saldo stampato | **+781.498,67** | **+1.051.715,88** |

---

### 2. Quadratura dei rapporti tra le due società

| Flusso | Lato emittente | Lato ricevente | Differenza | Esito |
|---|---:|---:|---:|---|
| **AQU → Cogeco**, ribaltamento dei costi consortili (ft AQU 1, 3, 5, 10, 12, 17, 20) | AQU ricavi 788.308,13 | Cogeco costi (fatture) 788.308,13 | 0,00 | ✅ Quadra |
| **Cogeco → AQU**, servizi e riaddebiti (ft 3, 111, 112, 148, 193, 194, 196, 197, 241, 242, 261, 316) | Cogeco ricavi 146.413,96 | AQU costi 135.758,24 | **10.655,72** | ⚠️ Manca la ft 316 |
| Materiali ferrosi (solo fatture da emettere / da ricevere) | Cogeco FdE 26.910,43 | AQU FdR 37.375,60 × 72% = 26.910,43 | 0,00 | ✅ Quadra (quota 72%) |
| Personale della mandataria | Cogeco 2.177,46 | AQU 2.177,46 | 0,00 | ✅ Quadra |

**La ripartizione tra i soci è corretta.** AQU ha fatturato in totale 1.094.872,40, di cui 788.308,13 a Cogeco (72%) e 306.564,27 ad AST (28%). La percentuale 72/28 si ritrova in ogni fattura.

**Unica differenza intercompany: Cogeco ft 316/01 del 14/12/2026, 10.655,69 €.** Sono i servizi del SAL 04 (art. 8 della scrittura privata), di competenza 13/10–30/11/26 (4.131,80 + 6.523,89). Cogeco l'ha registrata, AQU no: non risulta né la fattura né una fattura da ricevere. I restanti 0,03 € sono arrotondamenti sulle ft 112, 194 e 196.

Tutte le altre fatture Cogeco quadrano al centesimo con la scheda AQU:

| Ft Cogeco | Importo | Contenuto |
|---|---:|---|
| 3 | 711,05 | Scrittura privata art. 8 |
| 111 | 10.865,74 | Riaddebito costi mar/26 |
| 112 | 1.639,23 | Riaddebito costi gen–mag/26 |
| 148 | 28.299,52 | Servizi su anticipazione contrattuale e SAL |
| 193 | 2.240,90 | Riaddebito costi 2T26 |
| 194 | 34.183,06 | Servizi tecnici 2T26 |
| 196 | 989,28 | Riaddebito costi giu–set/26 |
| 197 | 10.252,95 | Scrittura privata, SAL 02 |
| 241 | 34.537,16 | Servizi e prestazioni 3T26 |
| 242 | 1.820,56 | Riaddebito costi 3T26 |
| 261 | 10.218,82 | Servizi SAL 03 |
| **316** | **10.655,69** | **Servizi SAL 04: assente in AQU** |

---

### 3. ⚠️ Possibili doppie registrazioni (punto principale)

In entrambe le schede le **fatture da ricevere e da emettere** stanno accanto alle **fatture vere** degli stessi periodi, e nel progetto non c'è nessuno storno.
Gli importi coincidono al centesimo periodo per periodo. Quindi, se lo storno non è stato fatto altrove, i costi e i ricavi della commessa risultano **contati due volte**.

#### COGECO7: costi da AQU contati due volte

| Competenza | Fattura da ricevere (giroconto) | Fattura AQU registrata |
|---|---:|---:|
| 31/12/25 | 26.099,45 (mov. 3026/00) | ft 1: 26.099,45 |
| 31/03/26 | 17.054,92 (2570/00) | ft 3 + ft 5: 17.054,92 |
| 31/05/26 | 211.042,53 (1457/00) | ft 10: 211.042,53 |
| 30/06/26 | 86.432,44 (1780/00) | ft 12: 86.432,44 |
| 30/09/26 | 401.017,02 (2553/00) | ft 17: 401.017,02 |
| 31/10/26 | 46.661,77 (2901/00) | ft 20: 46.661,77 |
| **Totale** | **788.308,13** | **788.308,13** |

La voce 08.001 di Cogeco vale 1.576.616,26, cioè **esattamente il doppio** del fatturato AQU.
Anche le consulenze notarili (Pasquini) sono doppie: proforma 333/421 per 1.126,96 più le fatture 1037 e 1038 per 1.126,96.
→ **Costi Cogeco potenzialmente sovrastimati di 789.435,09 €.**

Nota di classificazione: le ft AQU 1 e 17 sono imputate al nodo radice 447AQU. Le altre sono nel nodo 447AQU.02.01.01.

#### AQU: ricavi dai soci contati due volte

| Competenza | Fattura da emettere ai soci | Fatture emesse (Cogeco + AST) | Differenza |
|---|---:|---:|---:|
| 31/12/25 | 35.200,64 | 36.249,24 (ft 1 + 2) | −1.048,60 |
| 31/03/26 | 23.687,38 | 23.687,38 (ft 3–6) | 0,00 |
| 31/05/26 | 293.114,62 | 293.114,62 (ft 10 + 11) | 0,00 |
| 30/06/26 | 120.045,05 | 120.045,05 (ft 12 + 13) | 0,00 |
| 30/09/26 | 556.968,09 | 556.968,09 (ft 17 + 18) | 0,00 |
| 31/10/26 | 64.808,02 | 64.808,02 (ft 20 + 21) | 0,00 |
| **Totale** | **1.093.823,80** | **1.094.872,40** | −1.048,60 |

→ **Ricavi AQU potenzialmente sovrastimati di 1.093.823,80 €.**

#### AQU: costi contati due volte

| Fornitore | Fattura da ricevere | Fattura registrata |
|---|---:|---:|
| Cogeco7 (ft 3, 193, 194, 196, 197) | 48.377,22 | 48.377,22 |
| Eulero Soc. Coop. (ft 11, progettazione) | 28.441,92 | 28.441,92 |

La voce 04.025 "Progettazione strutture" (56.883,84) è il doppio della fattura Eulero.
→ **Costi AQU potenzialmente sovrastimati di 76.819,14 €.**

---

### 4. Altri punti da verificare

1. **Cogeco: rimanenza finale al 30/09/26 per 852.046,95 non stornata.** La rimanenza al 30/06 è stata stornata il 01/07. Quella al 30/09 invece è ancora tra i ricavi, mentre i SAL 03 (al 12/10) e 04 (al 30/11) fatturano lavori dello stesso periodo. Il valore della produzione rischia di essere contato due volte.
2. **Cogeco: l'anticipazione contrattuale (494.577,35) è registrata come "Ricavi da lavori".** Nei SAL ne sono stati recuperati 306.143,39. Restano 188.433,96 di anticipazione che oggi figurano come ricavo. Le ritenute dello 0,5% stornate valgono 7.653,59.
3. **AQU: fatture AST "SAL 3" (ft 275, −8.505,50) e "SAL 4" (ft 328, −11.078,90).** Sono registrate come costi negativi nella voce di ricavo 90.033. Vanno verificati la voce e il segno.
4. **AQU: costi di novembre non ancora ribaltati ai soci, circa 281.800 €.** Riguardano AST, Timia, S.E.O., Lalli, Metallurgica Abruzzese e altri. L'ultimo ribaltamento (ft 20/21) arriva al 31/10/26.
5. **Movimenti "1/99" in AQU:** ROT METAL 3.300 + 27.000 del 27/04/26 e Metallurgica Abruzzese 2.472 + 612 del 27/11/25. Non hanno una descrizione e vanno controllati.

---

### 5. Quadro rettificato (indicativo, solo se le doppie registrazioni sono confermate)

| | AQU | COGECO7 |
|---|---:|---:|
| Costi stampati | 1.474.873,13 | 1.721.230,12 |
| − doppie registrazioni | −76.819,14 | −789.435,09 |
| **Costi rettificati** | **1.398.053,99** | **931.795,03** |
| Ricavi stampati | 2.256.371,80 | 2.772.946,00 |
| − FdE duplicate / rimanenza 30/09 non stornata | −1.093.823,80 | −852.046,95 |
| **Ricavi rettificati** | **1.162.548,00** | **1.920.899,05** |
| **Saldo rettificato** | **−235.505,99** | **+989.104,02** |

Il saldo negativo di AQU è coerente con una consortile che deve ancora ribaltare circa 282 k€ di costi di novembre. Restano da chiarire le fatture AST SAL 3 e 4.
Il margine Cogeco comprende i 188.433,96 di anticipazione non ancora recuperata (punto 4.2).
