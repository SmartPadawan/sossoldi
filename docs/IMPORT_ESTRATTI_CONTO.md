# Import degli estratti conto — analisi (29–30/09/2026)

**Realizzato** (Altro › Importa estratti conto, codice in `src/import/`): lettura dei formati (compresa la carta
di credito Crédit Agricole), esclusioni, doppioni, revisione per negozio, regole imparate (Altro › Regole
dell'import), ordini Amazon, ricorrenti (`src/import/recurring.ts`), annullare un import (Altro › Import fatti).
Quel poco che resta è in `IDEE.md`. Qui i formati degli export e le scelte fatte guardando file veri, che non sono nel
repository (dati personali).

- Con una **carta di credito** (per esempio Nexi) in banca c'è solo un addebito mensile: la somma degli acquisti del mese
  prima più le spese. L'estratto della carta ("Lista Movimenti Carte di Credito") ha una riga per acquisto con la sua
  data. Con l'estratto l'addebito mensile resta fuori, oppure la categoria "Carta di credito" va messa **fuori dai
  totali** per vederlo senza contarlo due volte.
- Un conto condiviso può avere **più carte**: si chiede di chi è ciascuna.
- L'export **Amazon** (estensione del browser) va bene con date in inglese ("19 September 2026") e totali "€15.98"; la
  versione per il sito in italiano può avere "il:" al posto della data ed "e" al posto del totale. Si può caricare anche
  dopo, insieme all'estratto già importato: le spese Amazon già in app si completano (titolo, nota, categoria).

## Formati

Satispay (csv dell'app, "Transactions"): separatore `,`, colonne Data (`gg/mm/aaaa hh:mm`), Nome, Descrizione
(`@nomeutente` per le persone), Importo (`"-€22,00"`), Tipo con emoji ("👤 a una Persona", "👤 da una Persona",
"🏛️ PagoPA", "🏦 Dalla Banca"), Stato ("✅ Approvato", "❌ Annullato"), Disponibilità, ID. Si tengono i pagamenti
approvati in uscita (persone, pagoPA come il bollo auto, negozi); le ricariche dalla banca e i soldi ricevuti no.

Carta di credito Crédit Agricole (csv): separatore `;`, colonne Data operazione, Carta (`****1234`), Descrizione
(negozio e città, con spazi intorno), Importo (virgola decimale, positivo per gli acquisti, negativo per i rimborsi),
Divisa.

| | Banca Etica (csv) | Crédit Agricole (csv) | PayPal (csv) |
|---|---|---|---|
| Separatore | `,` | `;` | `,` con virgolette, BOM UTF-8 |
| Colonne | Data contabile, Valuta, Dare, Avere, Divisa, Causale, Descrizione | Data Op., Data Val., Causale, Descrizione, Importo, Divisa | Data, Ora, Fuso orario, Descrizione, Valuta, Lordo, Tariffa, Netto, Saldo, Codice transazione, Nome, … |
| Importi | punto decimale, uscite in Dare (negative) | virgola decimale, apostrofo iniziale (`'-200,00`), segno | virgola decimale, segno |
| Tipo | codice: `(2` carta, `TE` addebito diretto (SDD), `TP` bonifico periodico, `48` bonifico ricevuto, `6N` fondi, `49`/`4Y`/`4K`/`KK`/`6K`/`18` commissioni e bolli, `0Q`/`0R` time deposit | parola: PAGAMENTO TRAMITE POS, PAGAMENTO UTENZE (SDD), GIROCONTO/BONIFICO, DISPOSIZIONE DI PAGAMENTO, COMMISSIONI/SPESE, INTERESSI/COMPETENZE | Pagamento da cellulare, Express Checkout, preautorizzato utenza, Bonifico bancario sul conto PayPal, Conversione di valuta, Blocco/Storno, Rimborso |
| Negozio | tra `C/O` e `CARTA N.` | dopo `C/O` (poi città e paese a 3 lettere); SDD: dopo `SDD A :` | colonna Nome |
| Data dell'acquisto | nel testo `DEL gg/mm/aa` (la contabile arriva fino a 13 giorni dopo) | nel testo `DEL gg/mm/aa ORE hh:mm` | colonna Data (g/m/aaaa) |

- L'**xlsx** di Banca Etica ha lo stesso contenuto del csv: si usa il **csv**, leggere xlsx richiederebbe una libreria
  in più.

## Cosa non è una spesa (da scartare o segnalare)

- Entrate: buste paga, rimborsi, regali ricevuti, soldi ricevuti su PayPal da amici (quote di regali di gruppo:
  materiale utile per il **tricount**).
- **Investimenti: si saltano sempre** (piano di accumulo su broker, sottoscrizione fondi, time deposit).
- **Giroconti tra i propri conti** (per esempio tra Crédit Agricole e Banca Etica): stesso importo con segno opposto
  negli export dei due conti.
- Righe tecniche PayPal: ricarica dalla banca, blocco/storno, conversione (per gli acquisti in dollari l'importo
  in euro sta nella riga di conversione).
- **Le righe "PAYPAL" della banca si scartano**: la spesa si prende dall'export PayPal, che ha il negozio vero ed
  include anche i pagamenti fatti col saldo PayPal (che dalla banca non si vedono).
- Una **polizza vita** (addebito mensile fisso) invece **va registrata**: ricorrente fissa in una categoria
  sua (es. "Risparmio e previdenza › Polizza vita"). Se non deve contare, la categoria si
  mette "fuori dai totali".

## Doppioni

- Stesso importo e data dell'acquisto entro ±3 giorni (±10 per Amazon, che addebita alla spedizione) → "già
  presente". Più candidati → si chiede.
- Ogni riga importata tiene un'impronta (banca + data + importo + descrizione): reimportare lo stesso file non
  duplica niente.

## Ricorrenti (fisse e variabili) — fatto

Un addebito "è" una ricorrente se il nome ha una parola in comune con il titolo della ricorrente (3+ lettere,
esclusi "per", "spa", "conto"…) oppure se il negozio va nella stessa categoria (e sottocategoria, se la ricorrente
ne ha una); la data deve essere entro 10 giorni dalla scadenza.
- Fissa già registrata: stesso importo → "già presente"; importo diverso (tra metà e il doppio) → si corregge la
  spesa e, con la spunta, la ricorrente (dall'addebito più recente).
- Variabile in "Da confermare" (tra 0,3 e 3,5 volte la stima): l'import la conferma con l'importo e la data veri.
  Le bollette da confermare non contano più come "scritte a mano" nel controllo dei doppioni.
- Non ancora creata: stesso negozio una volta al mese (o ogni 2 o 3 mesi) almeno tre volte di fila → "Crea
  ricorrente", con la scheda già compilata. Per esempio affitto (bonifico periodico),
  telefono, streaming; "Non è ricorrente" le nasconde su quel telefono.

## Categorizzazione (tre livelli)

1. **Dizionario iniziale** di nomi comuni → categoria (supermercati, carburante, pedaggi, farmacie con domanda
   730, telefonia, bollette, streaming, assicurazioni, commissioni bancarie…).
2. **Regole imparate**, condivise tra i telefoni: la prima scelta per un negozio diventa la regola (con il titolo
   pulito, es. "COIL MILANO DUOMO" → "Coil"). Le regole puntano alla categoria per **id**: rinominare non
   cambia niente; eliminando una sottocategoria la regola scende alla categoria principale; eliminando una
   categoria principale la regola diventa "da rivedere" (non finisce in Generali); "Unisci a…" e "Sposta sotto…"
   devono spostare anche le regole.
3. **Storia dell'app**: titoli già usati per quel negozio.

Casi particolari:
- **Amazon**: dalla banca solo "AMZN Mktp" e l'importo. Consigliato: segnare la spesa quando si ordina (l'import la
  riconosce); il resto in un gruppo "Da decidere" (categoria scelta a mano, non imparata). Più avanti: abbinare lo
  storico ordini di Amazon ("Richiedi i tuoi dati") per data e importo.
- **Mooney Spa** (via PayPal): usato per acquisti su negozi online, **non** per pagoPA o bollo.

## Flusso proposto

1. Altro › Importa estratto conto (o "Condividi con So'ssoldi" del file): la banca si riconosce dalle colonne.
2. Revisione raggruppata per negozio ("CONAD ×28 → Alimentari › Supermercato ✓" con un tocco), più sezioni "Già
   presenti", "Non sono spese", "Da decidere".
3. Importa: spese confermate con l'impronta del movimento; l'intero import si annulla da Altro › Import fatti.

Tutto sul telefono, nessun servizio esterno: costo zero. Da fare in 3 PR: lettori + doppioni; revisione + regole;
ricorrenti.
