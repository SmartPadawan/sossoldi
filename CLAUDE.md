# So'ssoldi — note per Claude

@AGENTS.md

Qui sopra: come accogliere chi arriva dal link e guidarlo nell'installazione. Da qui in poi: le note per lo sviluppo.

Specifiche complete in `PROMPT_SOSSOLDI.md`; configurazione e pubblicazione in `SETUP.md`. Le idee proposte e non
ancora realizzate stanno in `IDEE.md`: tenerlo aggiornato (togliere ciò che si realizza, aggiungere ciò che si rimanda).

## Accordi di lavoro

Valgono per chi mantiene il repository originale (`SmartPadawan/sossoldi`), non per le copie degli amici.

- Si lavora **per fasi** (sezione 14 delle specifiche): alla fine di ogni fase riepilogo (cosa è fatto, come
  provarlo sul telefono, cosa resta aperto) e attendo il via per la successiva.
- **Alla fine di ogni fase (o modifica richiesta) apro sempre la pull request verso `main`**, senza chiedere.
  Il merge lo fa l'utente; il merge su `main` pubblica su Firebase tramite GitHub Actions.
- L'utente lavora solo dal browser (GitHub web, console Firebase/Google Cloud): niente istruzioni da terminale
  locale per lui.
- Testi dell'interfaccia in italiano, tutti in `src/copy/it.ts` (quelli dei report Google Fogli in `src/copy/reports.ts`);
  codice e commenti in inglese.
- Obiettivo di costo zero: segnalare prima qualsiasi scelta che possa generare costi.

## Controlli prima di ogni push

```bash
npm run lint && npm run typecheck && npm run check:apps-script && npm test && npm run test:rules && npm run test:e2e && npm run build
```

**Prove nel browser** (`tests/e2e/`, Playwright): l'app compilata, su emulatori, con due telefoni finti per casa. `npm run
test:e2e -- offline --trace on` ne lancia una parte. Una schermata nuova si aggiunge all'elenco di `screens.spec.ts`
(apertura, accessibilità WCAG AA, niente scorrimento orizzontale, chiaro e scuro); una funzione che scrive dati merita
una prova sua. Ogni errore in console fa fallire la prova: non allargare `NOISE` (`app.ts`) per zittirne uno vero.
Un test che passa solo al secondo tentativo è un difetto da capire. `@playwright/test` ha la versione esatta.

Apps Script (`apps-script/`): `apps-script/dist/Codice.js` è generato da `apps-script/src` (+ `src/recurring/schedule.ts`
e `src/copy/reports.ts`) con `npm run build:apps-script` e va committato. Quando cambia, nel riepilogo dire all'utente
di ricopiarlo (SETUP.md §19.6); l'app se ne accorge da sola (`apps-script/dist/versione.json`).

**Il repository è pubblico**: niente nomi, luoghi, banche o importi veri della famiglia in codice, test, documenti,
commit e pull request; mai righe copiate da estratti conto veri.

**Niente dati di un'installazione nel repository** (email, case, progetto Firebase): gli amici ne faranno una copia e
devono poter ricevere gli aggiornamenti senza conflitti. Vengono dai secret `EMAIL_AUTORIZZATE` e
`FIREBASE_SERVICE_ACCOUNT` alla pubblicazione (`scripts/prepare-deploy.ts`, `scripts/instance.ts`); nelle regole, in
`.env` e nei test ci sono solo account inventati `@example.com`. Lo script dei report legge il progetto dalla proprietà
`PROGETTO_FIREBASE` e le case da Firestore. La festa del patrono è il secret facoltativo `FESTA_LOCALE`.
Anche i **registri delle Actions sono pubblici**: mai stampare email, ID del progetto o altre impostazioni, e niente
variabili del repository (GitHub le stampa in chiaro), solo secret.

**Novità**: a ogni pull request con cambiamenti visibili si aggiunge una voce in cima a `novita.json` (numero successivo,
testo per chi usa l'app, `azione` se dopo l'aggiornamento c'è qualcosa da fare a mano). È ciò che avvisa le copie degli
amici che c'è una versione nuova, e il numero è la versione dell'app.

**Storico sul telefono** (`src/history/`): chi legge spese vecchie usa `useAllExpenses`, mai query proprie. Se cambia la
forma di `Expense` alzare `FORMAT` in `src/history/store.ts`; chi modifica molte spese sul server chiama
`historyIsStale()`. Ogni scrittura di una spesa deve impostare `updatedAt: serverTimestamp()`.

**Dati condivisi** (`src/data/data-context.ts`): `useData()` per ciò che cambia di rado (categorie, persone, eventi, auto…),
`useLiveExpenses()` solo dove servono davvero le spese recenti, perché ridisegna a ogni modifica. Una spesa non cambiata
resta lo stesso oggetto: le righe degli elenchi sono `memo` e contano su questo. Per aprire una spesa da una lista
`useOpenExpense()`, non `useExpenseSheet()`. I limiti di peso e di righe disegnate sono in `tests/e2e/speed.spec.ts`.

**Ogni scrittura si segue**: le promesse di `setDoc`/`updateDoc`/`deleteDoc`/`batch.commit` in `src/data/` passano da
`track()` (`src/outbox/track.ts`; per il modulo della spesa `follow()`), altrimenti un rifiuto ad app chiusa non lo sa nessuno.
Non serve per ciò che si fa solo con la rete e aspettando la risposta (import, ripristino, eliminare una categoria).

**Diario degli errori** (`src/diagnostics/log.ts`): tutto ciò che passa da `console.warn`/`console.error` finisce nel resoconto di
Altro › Stato dell'app. Nei messaggi niente titoli, nomi o importi; gli oggetti non vengono scritti.

**iPhone** (`src/lib/platform.ts`): usare `platform` solo per ciò che è davvero diverso (installazione, accesso, file, tastiera).
I campi di testo hanno almeno 16px, i file si salvano con `mustShare`/`downloadFile` (`src/lib/saveFile.ts`), fogli e finestre
usano `--keyboard` e `--visible-height`. Su GitHub le prove girano anche con il motore di Safari (`E2E_ENGINE=webkit`, job
**Prove come iPhone**), che nell'ambiente di Claude non c'è.

**Foto facoltative**: senza Cloud Storage `photosEnabled` (`src/firebase/config.ts`) è falso. Ogni funzione che usa foto
deve nascondersi e non bloccare niente.

Formattazione: `.prettierrc.json` (apici singoli, niente punto e virgola, 120 colonne). Molti file vecchi non
sono formattati: passare prettier solo sui file nuovi, non su quelli toccati di poco.

Icone delle categorie: l'elenco (gruppi, nomi italiani, parole per ricerca e suggerimenti) è in
`src/categories/iconMeta.ts`; dopo averlo cambiato `npm run build:icons` rigenera `src/categories/iconCatalog.ts`
(da committare).

**Librerie tenute ferme**: `rolldown` (esatta: una versione nuova cambia solo i commenti di `Codice.js`, e farebbe
ricopiare lo script a tutti per niente; aggiornarla insieme a una modifica vera dello script) e `firebase-tools` 15 (la
16 vuole Java 25 per gli emulatori e non porta altro). `playwright-core` segue `@playwright/test` (`overrides`).

Skin (Altro › Aspetto › Skin): colori di partenza in `src/theme/skins.ts`, forme e caratteri in `src/styles/skins.css`, nomi in
`it.ts` (`skins`); gli altri colori li calcola `src/theme/palette.ts`. Dopo aver cambiato `skins.ts` o `palette.ts` alzare
`LOOK_VERSION` in `src/theme/theme.ts`, o i telefoni tengono i colori salvati. Nei componenti usare solo i token, mai colori
o raggi fissi.

`npm run test:rules` usa gli emulatori Firebase (Java 21+). Per provare l'app: `npm run emulators` +
`npm run dev:emu` (in modalità emulatore `window.__emulatorSignIn(email, nome)` fa l'accesso senza popup).

## Skill di terze parti

`.claude/skills/impeccable/` (e `.claude/agents/impeccable-*.md`): skill di design
[pbakaus/impeccable](https://github.com/pbakaus/impeccable), Apache 2.0, copiata senza modifiche (fonte e commit in
`SOURCE.txt`). Si richiama con `/impeccable` (es. `/impeccable critique src/screens/HomeScreen.tsx`). Gli hook del loro
`settings.json` non sono installati di proposito; per aggiornarla si ricopia la cartella dal loro repository.

