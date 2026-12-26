# So'ssoldi — Prompt di progetto per Claude Code

> Web app installabile (PWA) per tracciare le spese di casa di una coppia.
> Tono ironico e caldo, interfaccia chiara e giocosa, dati sincronizzati tra due telefoni Android anche offline.
>
> **Questo documento è la fonte di verità**: descrive l'app com'è oggi, comprese le funzioni aggiunte dopo le
> fasi iniziali. Quando una funzione cambia, si aggiorna anche qui. Le idee non ancora realizzate stanno in `IDEE.md`.

---

## 0. Come lavorare

Sei lo sviluppatore di questo progetto. Leggi tutto il documento prima di scrivere codice.

- Sviluppa **per fasi** (sezione 14). Alla fine di ogni fase fermati e riepiloga: cosa hai fatto, come provarlo sul telefono e cosa resta aperto. Aspetta il mio via prima della fase successiva.
- Se un requisito è ambiguo o in conflitto con un vincolo tecnico, **chiedi** invece di scegliere da solo. Se una libreria o un'API citata qui è cambiata, verifica la documentazione aggiornata e segnalamelo.
- Obiettivo di costo: **zero euro**. Non introdurre servizi a pagamento o a consumo oltre a quelli previsti qui. Ogni scelta che potrebbe generare costi va segnalata prima.
- Tutti i testi dell'interfaccia in **italiano**. Codice, nomi di variabili e commenti tecnici in inglese.
- Produci e mantieni aggiornato un file `SETUP.md` con le istruzioni passo passo per me (configurazione Firebase, Google Cloud, Apps Script, deploy, installazione sul telefono). Io conosco lo sviluppo web ma non ho mai configurato Firebase: scrivi istruzioni concrete, con i nomi esatti dei menu.

---

## 1. Contesto

- **Utenti**: una coppia. Due account Google, due telefoni Android, Chrome come browser.
- **Scopo**: registrare le spese di casa in pochi secondi, anche senza campo, e vedere a colpo d'occhio dove vanno i soldi.
- **Solo spese**, nessuna entrata. Tutte le spese sono "di casa", non serve distinguere chi ha pagato né il metodo di pagamento. Le spese delle categorie scelte si possono segnare come detraibili (730) o "in garanzia" (sezioni 6.2 e 6.5).
- **Nessuna versione desktop** richiesta: progetta mobile-first. Su schermi larghi basta che l'app resti centrata con una larghezza massima di 520 px.
- **Nome**: So'ssoldi. **Sottotitolo segreto** (easter egg, sezione 9): "massì... 1000€ avanti o indietro..."

---

## 2. Stack tecnico

| Area | Scelta |
|---|---|
| Build | Vite + React + TypeScript (strict) |
| PWA | `vite-plugin-pwa` (Workbox), strategia `generateSW` o `injectManifest` a tua scelta motivata |
| Routing | React Router |
| Stile | CSS Modules + design token in CSS custom properties (`src/styles/tokens.css`). Niente framework CSS pesanti: voglio poter ritoccare i token a mano |
| Animazioni UI | `motion` (ex Framer Motion), rispettando `prefers-reduced-motion` |
| Icone | Phosphor Icons (`@phosphor-icons/react`), stile regular per la UI e duotone per le categorie (le icone delle categorie sono estratte in `src/categories/iconCatalog.ts` con `npm run build:icons`, solo nello stile duotone, e caricate a parte) |
| Grafici | Apache ECharts con import modulari (tree-shaking), caricato in lazy solo nella schermata Analisi |
| Date | `date-fns` con locale `it`, fuso orario `Europe/Rome` |
| Validazione | `zod` |
| Compressione foto | Codice nostro sul canvas del browser (`src/receipts/compress.ts`): nessun codice esterno vede gli scontrini |
| Coda offline foto | IndexedDB tramite `idb-keyval` |
| Backend | Firebase: Authentication (Google), Cloud Firestore, Cloud Storage, Hosting |
| Automazioni | Google Apps Script (cartella `apps-script/`, gestita con `clasp`) |
| Test | Vitest per la logica, Firebase Emulator Suite + `@firebase/rules-unit-testing` per le regole di sicurezza |

Usa l'SDK Firebase JS modulare nella versione stabile più recente.

---

## 3. Vincoli di costo e configurazione Firebase

Il progetto Firebase è sul piano **Blaze** (necessario per Cloud Storage), ma deve restare nelle quote gratuite. *(Aggiunta successiva: le foto sono facoltative. Un'installazione senza Cloud Storage sta sul piano Spark, senza carta di pagamento, e l'app nasconde tutto ciò che riguarda le foto; per 730 e garanzia lo scontrino allora non è richiesto.)*

- **Firestore**: database `(default)` in regione europea (`europe-west8` Milano, o `eur3`). Le quote gratuite giornaliere bastano ampiamente: tieni comunque i listener limitati al necessario (sezione 5.5).
- **Cloud Storage**: il bucket di default va creato in **`us-central1`, `us-east1` o `us-west1`**, le uniche regioni coperte dalla fascia "Always Free" di Google Cloud Storage (5 GB/mese). Scrivilo in evidenza in `SETUP.md`, perché la regione non si può cambiare dopo.
- **Niente Cloud Functions**: tutte le automazioni lato server vanno su Google Apps Script (sezione 11).
- **Hosting**: Firebase Hosting, dominio di default `*.web.app`.
- In `SETUP.md` includi la creazione di un **avviso di budget a 1 €** nella console di fatturazione Google Cloud.

---

## 4. Autenticazione e sicurezza

- Login solo con **Google**. Usa `signInWithPopup` (funziona meglio nella PWA installata) con fallback a `signInWithRedirect`; imposta `authDomain` sul dominio di Hosting per evitare problemi di cookie di terze parti.
- Accesso limitato a **due indirizzi email** in una allowlist. Chiunque altro vede una schermata gentile "Questa casa non è la tua" e viene disconnesso.
- Regole Firestore e Storage: accesso solo se `request.auth.token.email` è nella allowlist e `email_verified == true`. Le email stanno in un punto solo e ben commentato nei file delle regole; spiega in `SETUP.md` come modificarle.
- Validazione dei dati nelle regole: tipi e campi obbligatori delle spese, importo intero positivo, categoria esistente come stringa, dimensione massima 2 MB e `contentType` immagine per gli scontrini.
- La categoria di sistema "Generali" non si può eliminare (regola + UI).
- Chi crea un documento ne è l'autore (`createdBy`). Unica eccezione: il ripristino dal backup (sezione 6.5) può ricreare un documento dell'altro membro della casa lasciandogli il suo autore; le regole lo accettano solo se `createdBy` è un membro esistente.
- Scrivi i test delle regole con l'emulatore: utente autorizzato, utente non autorizzato, email non verificata, dati malformati.
- La sessione deve restare attiva offline (persistenza di Auth in IndexedDB): l'app si apre e funziona anche senza rete.

---

## 5. Modello dati (Firestore)

Tutto sotto un unico documento di casa: `households/casa`. *(Aggiunta successiva: l'app ospita più case, ognuna sotto `households/{id}` e separata dalle altre; l'abbinamento email → casa è nel secret `EMAIL_AUTORIZZATE` del repository. Qui sotto `casa` vale per qualsiasi casa; vedi SETUP.md §22.)* Importi sempre in **centesimi interi** (`amountCents`), mai decimali. Le date "di calendario" sono stringhe `YYYY-MM-DD` nel fuso di Roma, così i filtri per periodo sono semplici confronti di stringhe.

### 5.1 Collezioni

**`households/casa`**
- `name`, `createdAt`, `currency: "EUR"`

**`households/casa/members/{uid}`**
- `email`, `displayName` (modificabile, es. "Anna"), `avatarColor`, `easterEggFound: boolean`, `createdAt`

**`households/casa/categories/{id}`**
- `name`, `parentId: string | null` (null = categoria principale; **massimo due livelli**)
- `icon` (nome icona Phosphor), `color` (chiave della palette categorie, sezione 12.3)
- `order: number`, `isSystem: boolean` (true solo per "Generali")
- Solo categorie principali: `budgetMonthlyCents: number | null`, `alertThresholds: number[]` (percentuali, default `[80, 100]`)
- `animationKey: string | null` (sezione 8)
- `special: "deductible" | "warranty" | "none" | null` (facoltativo): cosa possono avere le sue spese, detrazione nel 730 o garanzia. Per una sottocategoria `null` vuol dire "come la categoria principale". Le categorie iniziali mai configurate valgono: Salute detraibile, Tecnologia e Arredamento con garanzia.
- `outOfTotals: boolean` (facoltativo, **"Fuori dai totali"**): le sue spese restano nei Movimenti (con la scritta "fuori dai totali") ma non contano in totali, confronti, budget, riepilogo del mese, Analisi e report; Home e Analisi mostrano a parte "In più, X € fuori dai totali". Su una categoria principale vale anche per tutte le sue sottocategorie. Per esempio la polizza vita, o l'addebito mensile della carta di credito quando si importa anche l'estratto della carta. "Generali" non può esserlo.
- `createdAt`, `updatedAt`, `updatedBy`

**`households/casa/expenses/{id}`**
- `title: string` (breve, max 40 caratteri, facoltativo: se vuoto la UI mostra il nome della sottocategoria o della categoria)
- `amountCents: number`
- `date: "YYYY-MM-DD"`
- `categoryId: string` (sempre una categoria principale)
- `subcategoryId: string | null` (una spesa può avere solo la categoria principale)
- `note: string`
- `receipt: { path, width, height, sizeBytes, uploadedAt } | null`
- `receiptPending: boolean` (foto in coda di caricamento offline)
- `status: "confirmed" | "pending" | "skipped"` (solo le ricorrenti usano `pending` e `skipped`; i totali considerano **solo** `confirmed`)
- `recurringId: string | null`, `dueDate: "YYYY-MM-DD" | null`, `postponedTo: "YYYY-MM-DD" | null`
- `eventId: string | null` (facoltativo: l'evento a cui appartiene, sezione 6.5)
- `deductible: boolean | null` (facoltativo: detraibile nel 730; `null` = nessuno l'ha ancora deciso)
- `warrantyUntil: "YYYY-MM-DD" | null` (facoltativo: scadenza della garanzia)
- `importRef: string | null` (facoltativo: impronta del movimento bancario da cui è importata, o che l'ha confermata)
- `importBatchId: string | null` (facoltativo: l'import che l'ha creata, per annullarlo)
- `createdBy`, `createdAt`, `updatedBy`, `updatedAt` (timestamp del server)

I campi facoltativi sono arrivati dopo: i documenti più vecchi non li hanno e restano validi.

**`households/casa/events/{id}`**
- `name` (max 40 caratteri), `closed: boolean` (facoltativo; chiuso = non compare più tra le scelte)
- `createdBy`, `createdAt`, `updatedBy`, `updatedAt`

**`households/casa/recurring/{id}`**
- `title`, `amountCents` (per le variabili è la **stima**), `amountType: "fixed" | "variable"`
- `categoryId`, `subcategoryId`, `note`
- `frequency`: `{ type: "monthly" | "bimonthly" | "quarterly" | "semiannual" | "yearly" | "specificMonths", months?: number[] (1–12), dayOfMonth: number (1–31) }`
- `startDate`, `endDate | null`, `active: boolean`, `generatedThrough: "YYYY-MM-DD"`

**`households/casa/cars/{id}`** (Altro › Auto, aggiunte il 22/12)
- `name`, `icon`, `color`, `fuel` (benzina, diesel, ibrida, plug-in, elettrica, GPL, metano: decide le unità), `plate`, `initialKm`, `startDate`, `endDate`/`endKm` ("Concludi utilizzo", altrimenti `null`), `documents` (foto di libretto fronte/retro e polizza, in Storage sotto `cars/{id}/`), più i campi di controllo
- Le spese (e le ricorrenti) si collegano con `carId`. Un rifornimento ha anche `odometerKm` e `refuel` (`energy`, `quantity` in millesimi di litro/kg/kWh, `full`)
- `deadlines` (facoltativo): prossime scadenze di bollo (`tax`), assicurazione (`insurance`, ogni `insuranceMonths` 6 o 12, `insurer`), revisione (`inspection`, proposta da `registeredOn`: la prima dopo 4 anni, poi ogni 2, a fine mese) e tagliando (`service` e/o `serviceKm`, con gli intervalli `serviceEveryMonths` e `serviceEveryKm`)
- Una spesa auto può dire quale scadenza paga (`carDeadline`, proposta dal titolo o dalla categoria): al salvataggio la scadenza dell'auto passa alla successiva, modificabile. "Pagato il…" è l'ultima spesa con quella scadenza
- In Home il riquadro **Scadenze auto** compare 30 giorni prima (o 1.000 km prima del tagliando, o se al ritmo attuale mancano 30 giorni) e finché la scadenza non è pagata; "Segna pagato" apre la spesa già compilata. Per non leggere tutto lo storico usa solo le spese degli ultimi due mesi
- Le categorie hanno `car`: `fuel`, `car`, `none` o `null` (lo decide il nome, o la categoria principale)
- Consumo misurato da pieno a pieno (i parziali si sommano); se manca la quantità di un rifornimento, quel tratto non dà un numero

**`households/casa/shortcuts/{id}`**
- Spesa già pronta ("Caffè · 1,20 €"), comune alla coppia: `title` (max 40), `amountCents: number | null` (null = l'importo si scrive ogni volta), `categoryId`, `subcategoryId`, `note`, `icon: string | null` (facoltativo; null = quella della sottocategoria o della categoria), `order` (posizione nell'elenco)
- `createdBy`, `createdAt`, `updatedBy`, `updatedAt`. Seguono le categorie quando si eliminano, uniscono o spostano (come le ricorrenti), e sono nel backup.

**`households/casa/balances/{anno}`** (id = l'anno, es. `2026`)
- Saldi al **31 dicembre** di quell'anno (Altro › Bilancio): `year`, `accounts: { name, amountCents, investment? }[]` (1–30 conti; `amountCents` intero, anche 0 o negativo per una carta di credito che addebita a gennaio le spese di dicembre; `investment: true` per piano di accumulo, fondi, time deposit, al valore del 31/12, mancante = liquidità). Conta la **somma**: i conti valgono come un conto unico; degli investimenti si mostra a parte quanto valgono.
- `createdBy`, `createdAt`, `updatedBy`, `updatedAt`. Nel backup. Le regole non possono controllare le voci della lista una per una: lo fa l'app quando la legge.

**`households/casa/importRules/{id}`**
- Regola imparata dall'import: `key` (il negozio normalizzato, es. "coil"), `title`, `categoryId`, `subcategoryId`, `updatedBy`, `updatedAt`.

**`households/casa/importBatches/{id}`**
- Un documento per import ("Import fatti"): `createdBy`, `createdAt`, `files` (nomi dei file), `count` e `totalCents` delle spese create, `changes` (per ogni documento già in app che l'import ha cambiato, `kind: "expense" | "recurring"`, `id` e i campi com'erano prima). Si scrive una volta, non si modifica; annullare l'import lo elimina.

**`households/casa/meta/reports`**
- Stato degli export scritto da Apps Script: ultimo report mensile e annuale, link ai file, eventuale errore.

### 5.2 Categorie iniziali (seed al primo avvio)

Crea queste categorie la prima volta che un utente autorizzato entra e la collezione è vuota. Assegna icone Phosphor adatte e colori dalla palette.

- **Economia di casa**: Bollette, Affitto/Mutuo, Manutenzione, Arredamento, Tecnologia, Pulizia e casalinghi
- **Alimentari**: Supermercato, Negozi e mercato
- **Trasporti**: Carburante, Manutenzione auto, Assicurazione e bollo, Mezzi pubblici, Parcheggi e pedaggi
- **Salute**: Farmacia, Visite mediche, Dentista
- **Persona**: Abbigliamento, Cura della persona, Formazione
- **Tempo libero**: Ristoranti e bar, Svago, Viaggi, Sport e hobby
- **Abbonamenti**: Streaming, Software, Palestra
- **Regali**: Donazione, Gioco, Ricorrenze
- **Tasse e servizi**: Tasse, Banca e commissioni, Assicurazioni
- **Generali** (`isSystem: true`, senza sottocategorie di default, sempre ultima)

### 5.3 Eliminazione delle categorie

- **Categoria principale eliminata**: tutte le sue spese (confermate, in sospeso e ricorrenti collegate) passano a **"Generali"** con `subcategoryId: null`. Le sue sottocategorie vengono eliminate. Il budget sparisce con lei.
- **Sottocategoria eliminata**: le spese restano nella categoria principale con `subcategoryId: null`; lo stesso vale per le regole dell'import che puntavano a lei. Le regole di una categoria principale eliminata restano "Da rivedere" (Altro › Regole dell'import).
- Prima di eliminare mostra quante spese verranno spostate e dove. Esegui gli spostamenti con batch di scrittura suddivisi in blocchi da 500.

### 5.4 Riorganizzare le categorie
Dal foglio di una categoria (tranne "Generali"), per riorganizzare senza perdere spese:
- **Unisci a…**: la categoria sparisce dentro un'altra. Una categoria principale si unisce a un'altra principale: le sue spese e ricorrenti passano lì, le sue sottocategorie vanno sotto la nuova (quelle con lo stesso nome di una sottocategoria esistente si uniscono a quella), il suo budget sparisce. Una sottocategoria si unisce a un'altra sottocategoria (anche di un'altra categoria) o a una categoria principale (le spese restano senza sottocategoria).
- **Sposta sotto un'altra categoria…** (solo sottocategorie): la sottocategoria passa sotto un'altra categoria principale con tutte le sue spese e ricorrenti, e ne prende il colore.
- Le **regole dell'import** (`importRules`) seguono le spese allo stesso modo, così l'import dopo propone la categoria nuova; il messaggio di conferma dice quante sono.
- Come per l'eliminazione: serve la rete, prima si mostra quante spese e ricorrenti si spostano, poi prima si spostano le spese e solo dopo si cambiano o eliminano le categorie, in blocchi da 500.
- Rinominare una categoria non tocca le spese: sono collegate per id, il nome nuovo compare ovunque.

### 5.5 Offline e letture

- Firestore con `persistentLocalCache` e `persistentMultipleTabManager`: ogni inserimento, modifica ed eliminazione funziona offline e si sincronizza da solo.
- **Storico sul telefono** (`src/history/`): il listener segue solo le spese recenti; quelle più vecchie stanno in IndexedDB. La prima volta si scaricano tutte (dalla più recente, riprendendo da dove si era fermi), poi solo quelle con `updatedAt` successivo all'ultima lettura. Le eliminazioni si scoprono confrontando il numero di spese con il server (una lettura ogni 1000) e si riscaricano solo i mesi diversi. Lo usano Movimenti, Analisi, Eventi, Auto, Garanzie, Bilancio e Ricorrenti, al massimo una volta ogni due minuti. Se cambia la forma di `Expense` va alzato `FORMAT` in `src/history/store.ts`.
- **iPhone**: nel browser la schermata di accesso spiega come metterla in Home prima di entrare (l'accesso non passa all'app installata); dentro un'altra app dice di aprire il browser. Se la finestra di Google si chiude senza risposta, dopo 6 secondi il pulsante torna attivo con "Prova in un altro modo" (redirect). Il backup passa da Condividi, perché nelle app installate i download non funzionano.
- **Avvio**: chi era già dentro non aspetta il codice di accesso di Google (`src/auth/signedIn.ts`).
- **Salvataggi rifiutati** (`src/outbox/`): ogni spesa creata o modificata resta annotata in localStorage finché il server non la conferma. Se la rifiuta, anche dopo aver chiuso l'app, un riquadro in Home la mostra con "Riprova" e "Scarta"; la foto resta in coda con lei.
- **Altre modifiche rifiutate** (`src/outbox/writes.ts`, `track.ts`): ricorrenti, categorie, auto, eventi, scorciatoie, saldi, regole dell'import, scelte sul backup e modifiche in blocco sono annotate allo stesso modo. Se il server le rifiuta, anche dopo aver chiuso l'app, in Home compare cosa va rifatto ("Vai a rifarla", "Ho capito"): i valori scritti non si conservano.
- Indicatore discreto di stato: "Offline, salvo tutto e sincronizzo dopo" e, per i documenti in attesa, un'icona di sincronizzazione sulla spesa (`hasPendingWrites`).
- Listener in tempo reale solo su: categorie, ricorrenti, spese del mese corrente e del mese precedente. Per periodi più lunghi (Analisi, Movimenti con filtri) usa query puntuali per intervallo di date.

---

## 6. Schermate e navigazione

Barra di navigazione in basso, stile Airbnb (icona + etichetta): **Home · Movimenti · [ + ] · Analisi · Altro**. Il pulsante "+" centrale è grande, rotondo e color oro, e apre l'inserimento spesa.

Scorciatoie Android (pressione prolungata sull'icona, dal manifest): "Nuova spesa" apre direttamente il foglio di inserimento; "Scorciatoia 1", "2" e "3" (`/scorciatoia/1`…) usano le prime 3 scorciatoie di Altro › Scorciatoie **per posizione**. Il manifest è uguale per tutti e Android lo rilegge di rado, quindi non può mostrare i nomi: riordinando l'elenco cambia cosa fanno. L'app si apre sulla Home e salva subito la spesa (anche offline) con "Aggiunta: Caffè · 1,20 €" e Annulla; senza importo apre il foglio compilato. Una web app non può salvare senza aprirsi.

**Ventaglio del "+"**: tenendo premuto il "+" si apre a raggera un ventaglio con le 5 categorie più usate; scorrendo su uno spicchio compare un secondo anello con le sue sottocategorie; rilasciando si apre "Nuova spesa" già compilata. Se c'è un evento aperto, uno spicchio in più lo preseleziona. Rilasciare fuori annulla.

**Condividi con So'ssoldi**: l'app è una destinazione di condivisione di Android (`share_target` nel manifest). Una foto condivisa da un'altra app apre "Nuova spesa" con lo scontrino già allegato.

### 6.1 Home
1. Saluto con il nome dell'utente **solo nei giorni speciali** (sezione 10); negli altri giorni si parte dal totale.
2. **Totale del mese corrente**, grande, con confronto rispetto allo stesso giorno del mese precedente ("+12% rispetto a quest'ora il mese scorso"). Solo informazione: stesso aspetto neutro sia che si spenda di più sia di meno. Sotto, **"Ancora in arrivo: 821,97 € (affitto, Unipol, Wind Tre e altre 4)"**: le ricorrenti attive con scadenza dopo oggi e fino a fine mese (importo fisso o stima) più le bollette "da confermare" del mese, esclusi i "fuori dai totali"; un tocco apre le ricorrenti. Così il totale di metà mese non inganna. Poi "Speso da ciascuno" solo se attivato in Altro › Aspetto.
   Subito sotto, le prime 6 **scorciatoie** (Altro › Scorciatoie) come bottoni quadrati stondati, tre per riga: icona, nome, importo. Un tocco su una con importo salva subito la spesa (data di oggi, avviso con Annulla per 9 secondi); senza importo apre il foglio compilato. Senza scorciatoie non compare niente.
3. **Com'è andato il mese scorso**: nei primi 7 giorni del mese, un riepilogo chiudibile del mese precedente (totale, confronto, categorie che hanno pesato di più con un commento su quella più pesante).
   A gennaio, prima di questo, **Com'è andato l'anno**: totale e confronto con l'anno prima, "Guarda l'anno" apre la pagina di Analisi. Chiuso una volta non torna, su quel telefono.
4. **Saldi di fine anno**: dal 31 dicembre a fine gennaio, finché mancano i saldi al 31 dicembre dell'anno appena finito, un riquadro "Fine anno: i saldi dei conti" con "Segna i saldi" (apre il foglio in Altro › Bilancio). Sparisce per tutti e due appena uno li salva.
5. **Da confermare**: riquadro con le ricorrenti in sospeso (sezione 7), visibile solo se ce ne sono.
6. **Budget**: barre di avanzamento delle categorie principali con budget, ordinate per percentuale usata. Colore e icona per stato: normale, avviso (soglia superata), sforato (oltre 100%). La sezione non compare se nessuna categoria ha un budget.
7. **Ultime spese**: le 5 più recenti, tocco per modificarle, link "Vedi tutte". Le spese aggiunte dall'altra persona dopo l'ultima visita hanno un pallino "nuova" e un riepilogo ("3 nuove da Vale dall'ultima volta").

In ogni elenco di spese una freccia segnala le spese **molto più alte del solito** per quel titolo (più del doppio della media delle ultime occorrenze, con almeno 20 € di differenza): può essere un errore di battitura. Lo stesso controllo avvisa con un toast dopo il salvataggio.

### 6.2 Nuova spesa / Modifica spesa
Foglio a scorrimento dal basso (bottom sheet) a tutta altezza. Ordine dei campi:

1. **Importo**: grande, in evidenza, con tastierino numerico (`inputmode="decimal"`). Accetta virgola e punto. Focus automatico all'apertura.
2. **Titolo**: testo breve (max 40 caratteri) con **suggerimenti automatici** dai titoli usati in passato. Scegliendo un suggerimento, l'app propone anche la categoria e la sottocategoria usate l'ultima volta con quel titolo (es. "Enel" → Economia di casa › Bollette).
3. **Categoria**: chip orizzontali con le **categorie più usate** negli ultimi 60 giorni in testa, poi "Tutte" per aprire la griglia completa.
4. **Sottocategoria**: chip della categoria scelta, con "Nessuna" preselezionata. Facoltativa.
5. **Data**: scorciatoie "Oggi" (predefinita), "Ieri", e selettore di data.
6. **Nota**: facoltativa, multilinea.
7. **Evento**: facoltativo, chip con gli eventi aperti più recenti, "Nessuno" e "Nuovo evento".
8. **Scontrino**: "Scatta foto" (fotocamera posteriore) o "Scegli dalla galleria". Anteprima con possibilità di rimuoverla. Si può aggiungere anche in un secondo momento, modificando la spesa.
9. **Detraibile (730)**: interruttore, solo se la categoria (o la sottocategoria) è impostata come "Detraibile (730)" (salute, bonus mobili, ristrutturazioni…). Se è spento e nessuno l'ha mai deciso, al salvataggio l'app chiede "Non è detraibile?" ("Sì, giusto" salva come non detraibile; "È detraibile" accende l'interruttore). Una spesa detraibile **richiede lo scontrino**: senza foto non si salva.
10. **In garanzia**: interruttore con la data di scadenza (predefinita: data della spesa + 2 anni), solo se la categoria è impostata con "Garanzia" (e per ogni spesa che ha già una garanzia). Anche la garanzia **richiede lo scontrino**.
11. **Salva**: pulsante grande in fondo, attivo solo con importo e categoria validi.

Dopo il salvataggio: vibrazione breve (`navigator.vibrate(30)`), chiusura del foglio, **animazione di conferma** (sezione 8) o **easter egg** (sezione 9), poi eventuale **avviso di budget** (sezione 7.2).

In modifica:
- Chiunque dei due può modificare tutto (importo, titolo, categoria, data, nota, foto) o eliminare la spesa.
- In fondo, in piccolo: "Inserita da Anna il 12/09 · modificata da ... il 14/09".
- Eliminazione senza conferma: la spesa sparisce subito e un toast offre "Annulla" per 6 secondi; l'eliminazione vera parte dopo (o quando si chiude l'app).

### 6.3 Movimenti
- Elenco raggruppato per giorno con intestazioni fisse e totale del giorno.
- Ogni riga: icona categoria colorata, titolo, categoria › sottocategoria, importo, icona scontrino se presente, avatar di chi l'ha inserita.
- Ricerca testuale su titolo e nota.
- Filtri: periodo, categorie (menu con checkbox), con/senza scontrino, inserita da.
- Ricerca anche per **importo**: "12,50" (quell'importo, o il testo), ">100" (più di), "<10" (meno di), "20-50" (da… a…), combinabili con le parole ("pizza >20"). Sotto la casella, dei suggerimenti: con la casella vuota alcuni esempi, dopo aver scritto un numero "Più di / Meno di / Circa" quell'importo.
- Caricamento progressivo allo scorrimento.
- **Tenendo premuta una spesa** (in ogni elenco) si apre un menu: Duplica per oggi, Aggiungi a un evento, Modifica, Elimina e, solo in Movimenti, **Seleziona più spese**.
- **Selezione multipla** (Movimenti): si toccano le spese da aggiungere o togliere; una barra in basso mostra quante sono e il loro totale, con "Tutte", **Categoria** (categoria e sottocategoria), **Evento** ed **Elimina** (con un solo "Annulla" per tutte). Il gesto Indietro di Android esce dalla selezione.

### 6.4 Analisi
Vedi sezione 13.

**L'anno in breve** (`/analisi/anno/2026`, in cima ad Analisi): un anno su una pagina, con la scelta dell'anno; a gennaio si apre su quello appena finito. Totale, confronto, media mensile; dodici colonne (più caro e più leggero in evidenza, un tocco apre i movimenti del mese); categorie con la variazione; cosa è cambiato di più, in euro; le cinque spese più alte; gli eventi con lo speso nell'anno; curiosità. Conti in `src/insights/yearRecap.ts`: solo spese confermate, "fuori dai totali" a parte; l'anno in corso si confronta con gli stessi giorni dell'anno prima; se all'anno prima manca anche un solo mese niente percentuali; il mese in corso non entra nella media. Non dice chi ha speso di più, di proposito.

### 6.5 Altro
Una pagina corta, divisa per gruppi; ogni voce apre una sua pagina con "‹ Altro" in alto. In cima il **profilo**
(avatar, nome, email → Profilo), poi:

| Gruppo | Voci |
|---|---|
| **Spese** | Categorie e budget · Scorciatoie · Spese ricorrenti · Eventi · Garanzie · Bilancio |
| **Dati** | Importa estratti conto · Import fatti · Regole dell'import · Report su Drive · Backup e ripristino |
| **App** | Aspetto (tema, animazioni, cosa mostrare in Home) · Novità · Stato dell'app |

In fondo logo, nome e versione. Una nuova funzione diventa **una voce nel gruppo giusto** (o un gruppo nuovo),
non un riquadro in più: l'elenco sta in `GROUPS` di `src/screens/MoreScreen.tsx`, le pagine in `src/screens/more/`.
Per esempio: "Budget annuali" in Spese, "Chi ha speso cosa per tutti e due" in Aspetto.

- **Scorciatoie** (`/altro/scorciatoie`): spese già pronte, comuni alla coppia. Ognuna ha nome, importo **facoltativo**, categoria (e sottocategoria), nota e un'**icona sua** (facoltativa, dall'elenco delle icone; si vede in Home e nell'elenco, mentre la spesa salvata ha l'icona della sua sottocategoria); la data è sempre oggi, l'autore chi la usa, niente eventi. Si creano, modificano, eliminano (con Annulla) e si **riordinano trascinando**: l'ordine è la priorità (le prime 6 in Home, le prime 3 sull'icona dell'app, segnate in elenco). Si crea anche da una spesa: pressione lunga in Movimenti › "Salva come scorciatoia" (dati copiati, modificabili).
- **Ricorrenti**: elenco, creazione, modifica, pausa, eliminazione (sezione 7.1).
- **Bilancio** (`/altro/bilancio`): confronto tra spese ed entrate a fine anno **senza importare le entrate**.
  - Una volta l'anno si segna il saldo di ogni conto al **31 dicembre** (una riga per conto, l'app fa la somma; l'anno dopo i conti sono già in elenco, si scrivono solo i nuovi saldi). Contano la **liquidità** (conti correnti, PayPal, Satispay; la carta di credito che addebita a gennaio va in negativo, tasto ±) e gli **investimenti** (chip "Investimento" sulla riga, valore al 31 dicembre): così i soldi versati sul piano di accumulo non sembrano spesi. Nel messo da parte c'è anche l'andamento degli investimenti. La scheda dell'anno mostra liquidità e investimenti a inizio e fine anno.
  - Il bilancio dell'anno N usa i saldi al 31/12 di N−1 e di N: **messo da parte** = differenza (esatto); **speso** = spese confermate di N nei totali; **fuori dai totali** = quelle delle categorie fuori dai totali (uscite anche loro); **entrate stimate** = messo da parte + speso + fuori dai totali; quota messa da parte = messo da parte / entrate. Confronto con il bilancio dell'anno prima (entrate e speso in %).
  - Si parte dal **2027**: i saldi al 31/12/2026 sono il punto di partenza, il primo bilancio (sul 2027) arriva a gennaio 2028. Prima del 31/12/2026 la pagina spiega quando cominciare.
  - In fondo, "Saldi di fine anno": un anno per riga (totale, numero di conti, chi li ha aggiornati e quando); un tocco li modifica o li elimina.
- **Eventi**: spese di categorie diverse sotto un nome ("Vacanza Puglia 2026"), con il loro totale e il dettaglio per categoria. Un evento si crea, si rinomina, si elimina (le spese restano, senza evento). Tre stati (`closed`, `archived` sull'evento):
  - **aperto**: compare nelle scelte (foglio spesa, ventaglio del "+");
  - **chiuso**: non compare più tra le scelte ma resta nell'elenco con l'etichetta "chiuso"; "Riapri" lo riapre;
  - **archiviato** (sempre anche chiuso): esce dall'elenco e va in **Archivio** (`/altro/eventi/archivio`, link "Archivio (N)" in fondo agli eventi); "Togli dall'archivio" lo rimette in elenco, chiuso; "Riapri" lo riapre del tutto.
- **Importa estratti conto** (dettagli in `docs/IMPORT_ESTRATTI_CONTO.md`): si scelgono uno o più export CSV di Crédit Agricole (conto e **carta di credito**, "Lista Movimenti Carte di Credito"), Banca Etica, PayPal e **Satispay** (tutto resta sul telefono) e per ogni file si dice di chi è; per un conto con più carte, di chi è ogni carta (diventa "Inserita da"). L'app:
  - scarta entrate e investimenti; lascia fuori, ma spuntabili, le righe PayPal della banca (le spese si prendono dall'export PayPal, con il negozio vero), le ricariche Satispay (le spese si prendono dall'export Satispay), i prelievi e gli addebiti della carta di credito;
  - Satispay: si importano i pagamenti a negozi, a persone e i pagoPA (bollo auto…); si scartano i soldi ricevuti, le ricariche dalla banca e i pagamenti annullati. L'impronta è l'id della transazione;
  - usa la data dell'acquisto scritta nella descrizione; per PayPal scala i rimborsi e usa l'importo in euro degli acquisti in valuta;
  - riconosce le spese già in app: importate prima (ogni spesa importata ha l'impronta `importRef` del movimento) o scritte a mano (stesso importo, data entro 3 giorni, 10 per Amazon);
  - raggruppa il resto per negozio e propone la categoria: la regola imparata (`importRules`, condivisa), poi un dizionario di negozi comuni agganciato ai nomi delle categorie di casa, poi il titolo di una spesa già scritta. I negozi senza proposta si scelgono uno per uno o tutti insieme ("Metti tutti i restanti in…", che non diventa regola);
  - nella scelta della categoria (anche in Altro › Regole dell'import), dopo la categoria principale c'è **"Nuova sottocategoria"**: si scrive il nome e la sottocategoria viene creata lì (icona suggerita dal nome, colore della principale) e scelta subito; se ne esiste già una con lo stesso nome si sceglie quella;
  - con lo **storico ordini Amazon** (CSV dell'estensione "Amazon Order History Reporter") abbina ogni addebito Amazon al suo ordine (stesso importo, ordine 0–10 giorni prima; anche due o tre ordini dello stesso giorno addebitati insieme): la spesa prende il nome del prodotto ("Amazon · LEGO Botanicals…"), i prodotti nella nota e una categoria proposta dal prodotto; per questi non si imparano regole;
  - se l'addebito Amazon è **già in app** (importato prima senza gli ordini, o scritto a mano) lo propone in "Da completare con Amazon": il titolo generico ("Amazon") diventa il prodotto, i prodotti vanno nella nota e la categoria si propone dal prodotto; un titolo scritto a mano resta, al massimo si aggiunge la nota. Una spunta per spesa;
  - ricorda sul telefono di chi è ogni carta (per esempio …1234 Anna, …5678 Marco);
  - l'**estratto della carta di credito** porta ogni acquisto con la sua data (i rimborsi non sono spese). L'addebito mensile della carta sul conto (Nexi) resta escluso, ma spuntabile; si importa nella categoria "Carta di credito", se esiste, solo finché l'estratto della carta non c'è (né nei file né già importato) oppure se quella categoria è **fuori dai totali**. Se l'estratto c'è e in app ci sono già addebiti mensili in "Carta di credito" che contano nei totali, la revisione avvisa che le stesse spese conterebbero due volte (metterla fuori dai totali o eliminarli);
  - **spese ricorrenti** (sezione "Spese ricorrenti"): un addebito che paga una ricorrente già in app (stesso nome o stessa categoria, data entro 10 giorni dalla scadenza, importo plausibile) non diventa una spesa nuova: una bolletta "Da confermare" viene confermata con l'importo e la data veri; una fissa con un importo diverso viene corretta e, con la spunta "Da ora in poi … anche per la ricorrente" (sull'addebito più recente), si aggiorna anche la ricorrente; una fissa pagata come previsto è "già in app". Una spunta per addebito (senza, l'addebito resta fuori);
  - **"Tornano ogni mese"**: i negozi addebitati una volta al mese (o ogni 2 o 3 mesi) almeno tre volte di fila, che non sono ancora ricorrenti, si propongono come ricorrenti: "Crea ricorrente" apre la scheda già compilata (nome, importo fisso o variabile, frequenza, giorno, categoria, inizio dopo l'ultimo addebito visto); "Non è ricorrente" la nasconde (ricordato sul telefono). Sono esclusi Amazon e i negozi con più addebiti nello stesso mese;
  - importa con un tocco; le categorie scelte diventano regole per la volta dopo. Ogni import lascia un documento in `importBatches` per poterlo annullare. Serve la rete.
- **Import fatti**: gli ultimi 30 import (data, chi, file, spese create e totale, modifiche a spese già in app). **Annulla import** toglie le spese create (anche se modificate dopo, scontrini compresi) e rimette com'erano le spese e le ricorrenti che l'import aveva cambiato (bollette confermate, importi corretti, spese Amazon completate); se nel frattempo sono state eliminate, si saltano. Le regole imparate e le ricorrenti create da "Crea ricorrente" restano. Serve la rete.
- **Regole dell'import**: le regole imparate (negozio → categoria), con ricerca; quelle la cui categoria non c'è più (eliminata o unita) in cima, "Da rivedere". Tocco per cambiare categoria, cestino per toglierla (con "Annulla").
- **Garanzie**: gli acquisti ancora in garanzia (il primo a scadere in cima, evidenziato se scade entro 30 giorni) e quelli scaduti. Tocco per aprire la spesa e il suo scontrino.
- **Categorie e budget**: elenco a due livelli, riordino con trascinamento, creazione/modifica (nome, icona, colore, animazione, **detrazioni e garanzia**, **fuori dai totali**), unione e spostamento (sezione 5.4), scelta dell'icona tra circa 270, divise per gruppi e con una ricerca per nome in italiano ("pizza", "bollette"); una nuova categoria prende da sola l'icona che il suo nome suggerisce finché non se ne sceglie una. **Suggerisci icone** propone per tutte le categorie e sottocategorie l'icona adatta al nome (con la spunta per tenere quelle attuali), budget mensile e soglie di avviso per le categorie principali. "Detrazioni e garanzia" è una scelta sola: Nessuna, Detraibile (730) o Garanzia; una sottocategoria può anche restare "Come la categoria".
- **Report su Drive**: stato dell'ultimo export mensile e annuale (da `meta/reports`), con link diretti ai file. Per la prima casa anche lo script: come installarlo, i pulsanti che lo copiano già pronto e l'avviso quando quello installato è vecchio (`scriptVersion` in `meta/reports`).
- **Novità** (`novita.json`): cosa è cambiato, versione per versione. In una copia (fork), la prima casa vede un pallino su Altro quando il repository originale ha una versione nuova, con i passi per aggiornare.
- **Stato dell'app** (`/altro/stato`): se è tutto a posto o cosa guardare (senza rete, salvataggi in attesa o rifiutati, foto in attesa, script fallito, storico incompleto); versione, ultimo contatto col server, spazio; ultimi errori; un **resoconto** da mandare a chi aiuta, senza spese, importi, nomi, email o progetto (`src/diagnostics/`); "Riscarica le spese passate". Il resoconto si copia anche dalla schermata di errore.
- **Backup e ripristino**: due modi, anche insieme, scelti per tutta la casa (`settings/backup`). **Su Drive**: ogni settimana lo script dei report salva una copia nella cartella Backup (restano le ultime 8 e una al mese per un anno); la pagina dice quando è stata fatta l'ultima, se è vecchia, o se manca lo script (`canBackup` e `backup` in `meta/reports`). **In un file**: "Scarica il file", con un promemoria facoltativo in Home ogni N giorni (1–365), per tutti e due finché uno non lo scarica; "Più tardi" lo nasconde tre giorni su quel telefono. Stesso formato (`src/backup/format.ts`): categorie, spese, ricorrenti, eventi, scorciatoie, saldi, auto, regole dell'import, profili. E **"Ripristina da un backup"**: si sceglie il file, l'app ne mostra il contenuto e chiede conferma, poi (solo con la rete) rimette i documenti che mancano e riporta come nel file quelli cambiati. Non elimina niente di quello aggiunto dopo il backup e non tocca i profili. Chi ne era l'autore resta tale; la data di creazione diventa quella del ripristino. Le foto degli scontrini eliminati non tornano (le copie restano su Drive).
- **Profilo**: nome visualizzato e colore avatar; il riquadro **Sorpresa** (l'easter egg: un indizio finché non si trova, poi il sottotitolo segreto); account (email) ed **Esci**.
- **Aspetto**:
  - **Tema**: "Come il telefono" (predefinito), "Chiaro" o "Scuro". Vale solo su questo telefono.
  - **Animazioni** (pagina a sé, `/altro/aspetto/animazioni`): anteprima di tutte le animazioni disponibili e associazione alle categorie (condivisa).
  - **In Home › Visualizza spese di ciascuno**: se acceso, la Home mostra sotto il totale quanto ha speso ciascuno; spento (predefinito) resta solo il confronto con il mese scorso. Vale solo su questo telefono.

### 6.6 Stati vuoti, caricamento, errori
Ogni schermata ha uno stato vuoto illustrato (icona grande + battuta + azione), scheletri di caricamento (non spinner) ed errori comprensibili con un'azione per riprovare.

---

## 7. Ricorrenti e budget

### 7.1 Spese ricorrenti
- **Frequenze**: mensile, bimestrale, trimestrale, semestrale, annuale, **mesi specifici** (12 caselle da spuntare, per le bollette che non arrivano tutti i mesi). Giorno del mese 1–31; se il mese è più corto si usa l'ultimo giorno.
- **Importo fisso** (mutuo, abbonamenti): la spesa viene creata **già confermata** alla scadenza.
- **Stima automatica delle bollette**: per le variabili, quando si conferma una bolletta (a mano o dall'import degli estratti conto) la stima diventa la **media delle ultime 3 bollette confermate** (le occorrenze, più le spese con lo stesso titolo nella stessa categoria segnate prima che la ricorrente esistesse); la nuova stima va sulla ricorrente e sulle sue occorrenze ancora da confermare. Dall'import la modifica si annulla insieme all'import.
- **Importo variabile** (bollette): la spesa viene creata **"da confermare"** con l'importo stimato, e compare nel riquadro "Da confermare" della Home con tre azioni:
  - **Conferma**: apre il foglio di modifica precompilato; inserisco l'importo reale (e magari la foto) e salvo → `confirmed`.
  - **Rimanda**: scelgo una data → `postponedTo`; sparisce e ricompare in quella data con l'etichetta "rimandata".
  - **Salta**: questa occorrenza non arriverà → `skipped`.
- **Generazione delle occorrenze**: all'apertura dell'app, **solo se online**, per ogni ricorrente attiva vengono create le occorrenze con scadenza fino a oggi, a partire da `generatedThrough`. Usa **ID deterministici** (`rec_{recurringId}_{YYYYMMDD}`) e una transazione, così due telefoni non creano mai doppioni e non sovrascrivono un'occorrenza già confermata o saltata. La stessa logica è replicata in Apps Script prima di ogni report (sezione 11).
- Le spese `pending` e `skipped` non entrano mai in totali, budget, grafici o report.
- La schermata Ricorrenti mostra per ognuna la prossima scadenza e le scadenze dei prossimi 7 giorni.
- **Nell'anno** (schermata Ricorrenti): la **stima annua** si calcola **solo dai valori della scheda** di ogni ricorrente attiva: importo (per le variabili, la stima) × volte in un anno intero (mensile 12, bimestrale 6, trimestrale 4, semestrale 2, annuale 1, mesi specifici = mesi spuntati). Non contano le date di inizio e fine né i movimenti reali; quelle in pausa non contano. Accanto, per confronto, quanto è costato **davvero l'anno solare precedente** (le occorrenze confermate più le spese con lo stesso titolo e categoria segnate prima di creare la ricorrente; per le fisse entro il 15% dell'importo). Lo stesso per ogni ricorrente: "≈ 2.400 € l'anno · 2025: 1.800 €".
- Scrivi test Vitest per il calcolo delle scadenze (fine mese, anni bisestili, mesi specifici, bimestrale con mese di partenza, data di fine).

### 7.2 Budget e avvisi
- Budget **mensile** solo sulle **categorie principali**; include tutte le spese confermate della categoria e delle sue sottocategorie.
- **Soglie di avviso impostabili per categoria** nelle impostazioni (default 80% e 100%, si possono aggiungere, togliere o modificare).
- **Solo avvisi dentro l'app**, nessuna notifica push o email:
  - dopo il salvataggio di una spesa che **fa superare** una soglia (confronto prima/dopo), compare un avviso a scomparsa (toast) con battuta;
  - in Home le barre riflettono sempre lo stato.
- Ogni soglia avvisa una sola volta per categoria, per mese, per dispositivo (memorizzato in `localStorage`).

---

## 8. Animazioni di conferma

Dopo ogni salvataggio di una nuova spesa (non nelle modifiche) parte un'animazione SVG in una sovrapposizione centrata: sfondo sfumato, card arrotondata con l'animazione a circa 200 px e sotto una battuta di conferma. Si chiude da sola a fine animazione (+400 ms) o al tocco.

### 8.1 Sistema
- File in `public/animations/*.svg`. Registro in `src/animations/manifest.ts`:
  ```ts
  { key: "default", label: "Portafoglio", file: "/animations/default.svg", durationMs: 2000 }
  ```
- Ogni categoria o sottocategoria può avere un `animationKey`. Risoluzione: **sottocategoria → categoria principale → `default`**.
- Mostra l'SVG con un elemento `<img>` (così gli stili interni restano isolati), rimontandolo a ogni utilizzo con una chiave diversa, in modo che l'animazione riparta sempre dall'inizio. Precarica i file delle animazioni nella cache del service worker, perché devono funzionare anche offline. Verifica che l'animazione parta davvero da zero ogni volta.
- Con `prefers-reduced-motion` attivo, l'SVG mostra direttamente lo stato finale (lo gestisce il file stesso) e la sovrapposizione si chiude dopo 900 ms.
- Aggiungere una nuova animazione deve richiedere solo: copiare il file SVG in `public/animations/` e aggiungere una riga al manifest. Documentalo in `SETUP.md`.

### 8.2 Specifiche per i file SVG (anche per quelli che creerò io)
- `viewBox="0 0 240 240"`, quadrato, sfondo trasparente fuori dal disegno.
- Autonomo: niente JavaScript, niente risorse esterne, niente font (i testi vanno convertiti in tracciati).
- Animazione solo con CSS `@keyframes` dentro un `<style>` interno, **riproduzione singola**, `animation-fill-mode: both`, durata totale ≤ 2,5 s dichiarata anche nell'attributo `data-duration` della radice.
- Gli stili di base descrivono lo **stato finale**; `@media (prefers-reduced-motion: reduce)` disattiva le animazioni.
- Eventuali adattamenti al tema scuro con `@media (prefers-color-scheme: dark)` dentro il file.
- Nomi di classi e keyframe con un prefisso univoco per animazione (es. `ss-def-`).

### 8.3 Animazione di default
Ti fornisco il file `default.svg`: copialo in `public/animations/default.svg`. Il portafoglio si apre, una moneta sorridente fa l'occhiolino e vola via, e al suo posto compare la spunta di conferma. 2000 ms.

---

## 9. Easter egg

- Se una **nuova** spesa viene salvata con importo **esattamente 1000,00 €** (`amountCents === 100000`), la spesa viene salvata normalmente ma **al posto dell'animazione** compare un modal con:
  - il logo So'ssoldi;
  - il testo **"massì... 1000€ avanti o indietro..."**, grande, in Rubik;
  - un pulsante tipo "Eh, appunto" per chiudere.
- Il modal entra con un'animazione un po' teatrale (per esempio una leggera oscillazione o dei coriandoli color oro), ridotta al minimo con `prefers-reduced-motion`.
- Alla prima scoperta imposta `easterEggFound: true` sul profilo dell'utente: da quel momento il sottotitolo compare in Altro › Profilo, nel riquadro "Sorpresa" (prima c'è solo un indizio: "da qualche parte c'è una sorpresa").
- Eventuali avvisi di budget arrivano dopo la chiusura del modal.
- Il modal non deve essere mai citato altrove nell'interfaccia.

---

## 10. Tono e testi

- Tono **ironico e caldo**, mai offensivo o colpevolizzante sulle spese. Italiano con **qualche inflessione emiliana/parmigiana** qua e là ("mò", "mìa", "l'è", "ciò", "dai mò"), senza esagerare: il testo deve restare comprensibile a chiunque.
- **Tutti i testi** stanno in un unico file, `src/copy/it.ts`, organizzati per contesto. Dove ci sono battute, usa array di varianti scelte a caso. Io rivedrò e correggerò il dialetto, quindi tienilo facile da modificare.
- Le etichette funzionali (pulsanti, campi, menu) restano chiare e neutre: "Salva", "Annulla", "Elimina". L'ironia va nei messaggi, negli stati vuoti e nelle conferme.

Esempi di partenza (da ampliare con 4–6 varianti per contesto):

| Contesto | Esempi |
|---|---|
| Conferma spesa | "Fatto! I soldi sono andati, amen." · "Registrata. Dai mò, la prossima." · "Segnato tutto, tranquilli." |
| Avviso soglia | "Ciò, occhio: {categoria} è già al {pct}% del budget." · "{categoria} al {pct}%. Andiamo pian pianino, eh." |
| Budget sforato | "{categoria} ha sforato di {importo}. L'è la vita." · "Budget di {categoria} superato. Faremo finta di niente?" |
| Stato vuoto movimenti | "Qui non c'è mìa niente. O siete bravissimi, o vi siete dimenticati qualcosa." |
| Offline | "Niente campo? Salvo tutto e sincronizzo appena si può." |
| Eliminazione (toast con "Annulla") | "Via, sparita. Hai qualche secondo per ripensarci." |
| Da confermare | "È arrivata la bolletta? Dimmi quanto e ci penso io." |

### 10.1 Giorni speciali
In alcuni giorni la Home saluta e la battuta dopo il salvataggio cambia (testi in `src/copy/it.ts`, sezione `seasons`; date in `src/insights/seasons.ts`): Capodanno, Epifania, San Valentino, Martedì grasso, Mercoledì delle Ceneri, festa del papà, 1° aprile, Pasqua e Pasquetta, festa della mamma (seconda domenica di maggio), scadenze IMU (16 giugno e 16 dicembre, o il lunedì dopo), San Giovanni (23–24 giugno), Ferragosto, primo giorno di scuola (15 settembre, o il lunedì dopo), 29 settembre, San Michele (ironia sulle cose da fare in oratorio), 30 settembre (scadenza del 730), Halloween, Black Friday, 8 dicembre, i tre giorni prima di Santa Lucia (10–12 dicembre: le spese di nascosto dai bambini) e Santa Lucia, Natale (24–26 dicembre), San Silvestro. In più ogni installazione può avere la festa del proprio patrono, con le sue battute: secret `FESTA_LOCALE` del repository (SETUP.md §18).

---

## 11. Report automatici su Google Drive (Apps Script)

Progetto Apps Script separato in `apps-script/`, gestito con `clasp`, fuso orario `Europe/Rome` in `appsscript.json`. Gira con il **mio account Google**, quindi i file finiscono nel mio Drive; io poi condivido la cartella con l'altra persona.

### 11.1 Accesso ai dati
- Lettura/scrittura di Firestore e lettura di Cloud Storage tramite **API REST** con un **account di servizio** dedicato (ruoli minimi: Cloud Datastore User, Storage Object Viewer). La chiave JSON va nelle **Proprietà dello script**, mai nel repository. Autenticazione con JWT firmato in Apps Script.
- Se la creazione di chiavi per account di servizio fosse bloccata, alternativa: token OAuth dell'utente (`ScriptApp.getOAuthToken()` con gli scope Datastore e Storage) più l'intestazione `X-Goog-User-Project` con l'ID del progetto Firebase. Scegli e documenta in `SETUP.md`.
- Dichiara esplicitamente gli scope in `appsscript.json`.

### 11.2 Esecuzioni programmate
- **Ogni giorno all'alba**: genera le occorrenze delle ricorrenti scadute (stessa logica e stessi ID deterministici dell'app), così i report sono completi anche se nessuno ha aperto l'app. Poi, se dopo il report annuale dell'anno scorso sono cambiati i saldi al 31 dicembre (di quell'anno o dell'anno prima), **rifà il report annuale** (stesso file): i saldi si possono segnare con calma a inizio gennaio. Il confronto usa `meta/reports.bilancio` (`{ year, stamp }`, le versioni dei due documenti dei saldi).
- **Il primo di ogni mese**, di notte: report del **mese precedente**.
- **Il primo gennaio**: anche il report **annuale** dell'anno precedente.
- Funzioni manuali `runMonthlyReport(year, month)` e `runYearlyReport(year)` per rigenerare o recuperare periodi passati.
- Idempotenza: se il report esiste già, viene sostituito. Esito (link, data, eventuale errore) scritto in `households/casa/meta/reports`. In caso di errore, email a me con `MailApp`.

### 11.3 Struttura su Drive
```
So'ssoldi – Report/
  2026/
    So'ssoldi 2026-09 Settembre   (Google Sheets)
    So'ssoldi 2026 – Annuale      (Google Sheets, creato il 1° gennaio 2027)
    Scontrini/
      2026-09/  (foto copiate da Cloud Storage)
```
Le foto degli scontrini del periodo vengono copiate su Drive: fanno da backup, e i link nei fogli puntano a Drive, non a Storage (niente link pubblici).

### 11.4 Report mensile
- **Riepilogo**: totale del mese; confronto con il **mese precedente** e con lo **stesso mese dell'anno precedente** (in € e %); numero di spese; spesa media; la spesa più alta.
- **Categorie**: per ogni categoria principale: totale, budget, % di budget usato, differenza con il mese precedente e con lo stesso mese dell'anno prima. Sotto, il dettaglio per sottocategoria (compresa la riga "Senza sottocategoria").
- **Dettaglio**: una riga per spesa confermata (data, titolo, importo, categoria, sottocategoria, nota, inserita da, ricorrente sì/no, evento, link allo scontrino, fuori dai totali sì/no). Intestazione fissa e filtri attivi.
- Le spese delle categorie **fuori dai totali** sono solo nel Dettaglio: non contano in totali, confronti, categorie, spesa più alta, eventi e grafici; nel Riepilogo una riga "Fuori dai totali (non contate sopra)" con il loro totale e le categorie. Nel report annuale lo stesso; il foglio 730 invece le comprende (una spesa detraibile resta detraibile).
- **Grafici**: torta per categoria, barre di confronto con il mese precedente e con lo stesso mese dell'anno precedente.
- **Un foglio per ogni evento** con spese nel mese ("Evento – Vacanza Puglia"): speso nel mese, numero di spese, quota del totale, categorie e dettaglio.

### 11.5 Report annuale
- **Riepilogo** con confronto sull'anno precedente, media mensile, mese più caro e meno caro.
- **Matrice mensile**: categorie principali × 12 mesi, con totali di riga e colonna e formattazione condizionale leggera.
- **Categorie**: totale annuo vs budget annuo (budget mensile × 12) e confronto con l'anno precedente.
- **Dettaglio** completo e **grafici** (andamento mensile, ripartizione per categoria).
- **Bilancio** (dal 2026 in poi, o se ci sono saldi): in tutto al 31/12 dell'anno prima e dell'anno, di cui investimenti, messo da parte, speso, fuori dai totali, entrate stimate e quota messa da parte, con gli stessi conti dell'app (`src/balance/bilancio.ts`, condiviso). Dove manca un saldo "n/d" e una nota: saldi dell'anno non ancora segnati (il report si aggiorna da solo), oppure punto di partenza.
- **730**: le spese segnate come detraibili, con totale, numero, quante sono senza scontrino (evidenziate), un totale per categoria (salute, bonus mobili, ristrutturazioni…) e dettaglio con i link agli scontrini.

### 11.6 Formattazione
Valuta in formato italiano (`#.##0,00 €`), intestazioni con i colori della palette (sezione 12), larghezze colonne sensate, fogli pronti da leggere senza ritocchi. Dove non esistono dati di confronto (per esempio il primo anno) scrivi "n/d", mai zero o errori.

---

## 12. Design

Riferimento: **Airbnb**. Chiaro, arioso, giocoso, card morbide, gerarchie nette, niente affollamento. Colori pastello su base chiara.

### 12.1 Palette di base

| Nome | Hex | Uso |
|---|---|---|
| Space Indigo | `#222E50` | Testo principale, elementi scuri |
| Cerulean | `#007991` | Colore primario: pulsanti, link, elementi attivi |
| Seagrass | `#439A86` | Successo e conferme (solo riempimenti e grafici) |
| Celadon | `#BCD8C1` | Superfici tenui, chip selezionati, binari delle barre |
| Light Gold | `#E9D985` | Accento: pulsante "+", evidenziazioni, avvisi |

### 12.2 Token

Definisci i token in `src/styles/tokens.css` con i valori per il tema chiaro e il tema scuro (`prefers-color-scheme`, oppure la scelta fatta in Altro › Aspetto, applicata prima del primo disegno da uno script in `index.html`). Valori di partenza, già verificati per il contrasto WCAG AA:

| Token | Chiaro | Scuro |
|---|---|---|
| `--bg` | `#FBFBF7` | `#161D33` |
| `--surface` | `#FFFFFF` | `#1E2842` |
| `--surface-2` | `#F1F6F2` | `#26324F` |
| `--text` | `#222E50` | `#EEF3EF` |
| `--text-muted` | `#5A6480` | `#A9B4CC` |
| `--primary` | `#007991` | `#5FB8C9` |
| `--on-primary` | `#FFFFFF` | `#161D33` |
| `--primary-pressed` | `#006577` | `#7CC8D6` |
| `--accent` | `#E9D985` | `#E9D985` |
| `--on-accent` | `#222E50` | `#222E50` |
| `--success` | `#2F7A69` | `#7CC3AE` |
| `--soft` | `#BCD8C1` | `#2E4A45` |
| `--warning` | `#E9D985` (con testo `--on-accent`) | `#E9D985` |
| `--danger` | `#B54630` | `#E7866F` |

Note sul contrasto: Seagrass `#439A86` su bianco non basta per il testo (3,4:1), quindi per testi e icone di successo usa `--success`. Il Light Gold va usato solo come sfondo con testo Space Indigo, mai come colore del testo.

### 12.2 bis Skin

In Altro › Aspetto › Skin si sceglie lo stile dell'app, solo per quel telefono. "Classica" è quella descritta qui. Le altre
cambiano caratteri, forme, ombre, decorazioni e colori: Scontrino, Quaderno, Maiolica, Moka, Edicola, Lido (chiare e
scure); Neon, Terminale, Lavagna, Planetario (solo scure); Blueprint, Architetto, Acquerello, Erbario (solo chiare).
Quelle con un solo tema lo impongono, qualunque sia la scelta in Tema.

In ogni skin si cambiano il **colore base** (pulsanti, link, sfumatura di sfondi e testi) e il **colore accento** (pulsante
"+", evidenziazioni), da un elenco o con il selettore. Tutti gli altri colori si ricavano da questi due, e si correggono da
soli finché il contrasto è WCAG AA. I colori delle categorie restano quelli della sezione 12.3, corretti solo dove servisse.

### 12.3 Colori delle categorie
Palette di 12 colori pastello coordinati con la base, ognuno con una variante per il tema scuro, tra cui scegliere nelle impostazioni. Parti da: Cerulean, Seagrass, Light Gold, Celadon, Space Indigo (nel tema scuro sostituito da una variante chiara), più pesca `#F2A07B`, lavanda `#9C8ADE`, rosa `#E88FA6`, cielo `#7FB7E6`, sabbia `#C9B27C`, salvia `#8FB996`, corallo `#E8836B`. Verifica che ogni colore abbia almeno 3:1 di contrasto con la superficie in entrambi i temi e correggi le varianti dove serve. Assegna colori diversi alle categorie iniziali.

### 12.4 Tipografia
- Google Fonts, caricati con `display=swap` e salvati nella cache del service worker per l'uso offline.
- **Rubik** (600, 700) per titoli, importi e numeri grandi.
- **Karla** (400, 500, 700) per testi, etichette e campi.
- Scala: 32 / 24 / 20 / 17 / 15 / 13 px. Importi con `font-variant-numeric: tabular-nums` se il font lo supporta.
- Formati italiani ovunque: `1.234,56 €`, date "12 set 2026" / "sabato 12 settembre".

### 12.5 Forme, spazi, ombre
- Griglia di 4 px, margini laterali 20 px.
- Raggi: 12 px (chip, campi), 20 px (card), 28 px (fogli dal basso), pillola per pulsanti principali.
- Ombre morbide e diffuse, stile Airbnb: `0 6px 16px rgba(34, 46, 80, .12)`. Nel tema scuro usa superfici più chiare al posto delle ombre.
- Aree di tocco di almeno 48 × 48 px.

### 12.6 Movimento
- Micro-interazioni leggere: pulsanti che si comprimono leggermente al tocco (scale .97), fogli con molla morbida, transizioni tra grafici animate, conteggio animato del totale in Home.
- Tutto ridotto al minimo con `prefers-reduced-motion`.

### 12.7 Brand
Logo e icona li realizzo io. Prevedi dei segnaposto semplici e sostituibili in:
- `public/brand/logo.svg` (logo orizzontale), `public/brand/logo-mark.svg` (solo simbolo)
- `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (area di sicurezza per le icone adattive Android), `favicon.svg`

Documenta in `SETUP.md` formati e dimensioni esatte da fornire.

---

## 13. Analisi (grafici)

### 13.1 Periodo
Selettore in alto: **Mese corrente** (predefinito), **Mese scorso**, **Ultimi 30 giorni**, **Ultimi 3 mesi**, **Anno corrente**, **Personalizzato** (data di inizio e di fine). Sotto il selettore: totale del periodo e confronto con il periodo precedente di pari durata.

### 13.2 Tipi di grafico
Selettore a segmenti per passare da uno all'altro mantenendo periodo, filtri e livello di dettaglio:
1. **Ciambella** (predefinito), con il totale al centro.
2. **Barre orizzontali** per categoria.
3. **Linea** dell'andamento nel tempo (granularità automatica: giorno, settimana o mese in base alla durata del periodo).
4. **Barre impilate** per categoria nel tempo.

### 13.3 Approfondimento (drill-down)
- Toccando uno spicchio della ciambella (o una barra) si passa al **grafico delle sottocategorie** di quella categoria, con transizione animata. Le spese senza sottocategoria formano lo spicchio **"Senza sottocategoria"**, così i totali tornano sempre.
- In alto compare un percorso "Tutte › Economia di casa" e un pulsante **Indietro** per tornare al livello principale.
- Il livello di dettaglio vale per tutti i tipi di grafico: se passo alle barre mentre sono dentro "Economia di casa", vedo le sue sottocategorie.

### 13.4 Filtro categorie
Menu a tendina con **checkbox** per escludere categorie dal grafico, con "Seleziona tutte" e "Nessuna". Il filtro resta salvato sul dispositivo. Un'etichetta indica quando ci sono categorie escluse ("2 categorie nascoste").

### 13.5 Legenda e dettaglio
Sotto il grafico, una legenda-elenco con colore, nome, importo e percentuale per ogni voce. Toccando una voce si aprono i Movimenti filtrati per quella categoria e quel periodo. La legenda serve anche come alternativa accessibile al grafico.

Usa i colori delle categorie e i token di tema; i grafici devono essere leggibili in entrambi i temi.

---

## 14. Fasi di sviluppo

Fermati alla fine di ogni fase (sezione 0).

1. **Fondamenta**: struttura del progetto, token e font, PWA di base (manifest, service worker, installazione, avviso "nuova versione disponibile"), configurazione Firebase, login con allowlist, regole e relativi test sull'emulatore, `SETUP.md` iniziale. Deploy su Hosting e installazione di prova sul telefono.
2. **Spese**: seed delle categorie, inserimento e modifica con titolo e suggerimenti, categorie più usate, Movimenti con ricerca e filtri, funzionamento offline verificato in modalità aereo.
3. **Scontrini**: compressione (lato lungo max 1600 px, WebP o JPEG, obiettivo ≤ 300 KB), coda offline in IndexedDB con caricamento automatico al ritorno della rete, visualizzatore a schermo intero con zoom, aggiunta e sostituzione in un secondo momento.
4. **Animazioni, easter egg e testi**: sistema delle animazioni, `default.svg`, easter egg dei 1000 €, file `src/copy/it.ts` completo.
5. **Categorie e budget**: gestione categorie a due livelli con riordino ed eliminazione (sezione 5.3), budget, soglie, avvisi, barre in Home.
6. **Ricorrenti**: gestione, generazione con ID deterministici, riquadro "Da confermare" con conferma, rimanda e salta. Test sulle scadenze.
7. **Analisi**: periodi, quattro tipi di grafico, approfondimento, filtro categorie, legenda.
8. **Report Apps Script**: accesso a Firestore e Storage, ricorrenti, report mensile e annuale, copia degli scontrini, trigger, stato in `meta/reports`, schermata "Report su Drive".
9. **Rifinitura**: accessibilità (WCAG AA, etichette, focus, lettori di schermo), prestazioni (Lighthouse ≥ 90 su Performance, Accessibility e Best Practices; grafici caricati in lazy), stati vuoti ed errori, backup JSON, revisione completa di `SETUP.md`.

---

## 15. Criteri di accettazione

- Inserire una spesa dalla Home richiede al massimo 4 tocchi più la digitazione di importo e titolo.
- In modalità aereo posso inserire, modificare ed eliminare spese e allegare foto; riattivando la rete tutto compare sull'altro telefono entro pochi secondi.
- Le ricorrenti non si duplicano mai, nemmeno aprendo l'app su entrambi i telefoni contemporaneamente.
- I totali di Home, Analisi e report coincidono per lo stesso periodo.
- Un account Google non autorizzato non può leggere né scrivere nulla (verificato dai test delle regole).
- Il primo del mese trovo su Drive il report del mese precedente, completo e formattato.
- Nessun servizio a consumo supera le quote gratuite con un uso normale di due persone.
