# So'ssoldi — Guida all'installazione

Questa guida serve a farti la **tua** copia di So'ssoldi: la tua app, sul tuo indirizzo, con i dati nel tuo account
Google. Nessun altro li vede, nemmeno chi ti ha passato il link.

Tutto si fa **dal browser**, meglio se dal computer: non serve installare niente né saper programmare. Serve un po' di
pazienza, perché le console di Google hanno tanti menu. Si fa una volta sola.

**Come funziona.** Il codice sta su GitHub. **GitHub Actions** lo controlla e lo pubblica sul tuo progetto **Firebase**
(il servizio di Google che ospita l'app e i dati). Non devi modificare nessun file: le tue impostazioni sono due
**secret** della tua copia, la chiave di pubblicazione (passo 9) e le email che possono entrare (passo 12).

> **Preferisci farti accompagnare?** Un assistente AI può guidarti un passo alla volta: il messaggio da incollare è nel
> [README](README.md#fatti-guidare-da-unai). Non dargli mai la chiave del passo 9.

## Prima di cominciare: con o senza foto?

| | Senza foto | Con foto |
|---|---|---|
| Spese, budget, ricorrenti, auto, analisi, report | sì | sì |
| Foto degli scontrini e dei documenti dell'auto | no | sì |
| Carta di pagamento | **non serve** | serve (piano Blaze), restando nelle quote gratuite non si paga |
| Passi da saltare | **3** e **7** | nessuno |

Si può partire senza e aggiungere le foto quando si vuole: basta fare i passi 3 e 7 e ripubblicare (passo 10).

## La lista

- [ ] **1.** Copia del repository e Actions attive
- [ ] **2.** Progetto Firebase
- [ ] **3.** Piano Blaze e avviso di budget *(solo con le foto)*
- [ ] **4.** App web
- [ ] **5.** Accesso con Google
- [ ] **6.** Database
- [ ] **7.** Spazio per le foto *(solo con le foto)*
- [ ] **8.** Hosting
- [ ] **9.** Chiave di pubblicazione su GitHub
- [ ] **12.** Email autorizzate su GitHub
- [ ] **10.** Pubblicazione
- [ ] **11.** App sul telefono
- [ ] **19.** Report su Drive *(facoltativo, anche più avanti)*

Se dimentichi un passo, la pubblicazione si ferma e scrive quale manca.

> I nomi dei menu sono quelli della console in italiano; tra parentesi quelli inglesi.
> Google ogni tanto sposta qualche voce: se un menu non corrisponde, cerca la voce tra parentesi.

In questa guida `<ID>` è l'ID del tuo progetto Firebase (lo scegli al passo 2, lo trovi in **Impostazioni progetto**).

**Indice**

1. [Fai la tua copia del repository](#1-fai-la-tua-copia-del-repository)
2. [Crea il progetto Firebase](#2-crea-il-progetto-firebase)
3. [Solo con le foto: piano Blaze e avviso di budget a 1 €](#3-solo-con-le-foto-piano-blaze-e-avviso-di-budget-a-1-)
4. [Registra l'app web](#4-registra-lapp-web)
5. [Attiva l'accesso con Google](#5-attiva-laccesso-con-google)
6. [Crea il database Firestore](#6-crea-il-database-firestore)
7. [Solo con le foto: crea Cloud Storage (regione USA!)](#7-solo-con-le-foto-crea-cloud-storage-regione-usa)
8. [Attiva Firebase Hosting](#8-attiva-firebase-hosting)
9. [Dai a GitHub il permesso di pubblicare](#9-dai-a-github-il-permesso-di-pubblicare)
10. [Pubblica l'app](#10-pubblica-lapp)
11. [Installa l'app sul telefono](#11-installa-lapp-sul-telefono)
12. [Chi può entrare: modificare le email autorizzate](#12-chi-può-entrare-modificare-le-email-autorizzate)
13. [Logo e icone: file da fornire](#13-logo-e-icone-file-da-fornire)
14. [Costi: cosa tenere d'occhio](#14-costi-cosa-tenere-docchio)
15. [Problemi comuni](#15-problemi-comuni)
16. [Appendice: sviluppo sul computer (facoltativo)](#16-appendice-sviluppo-sul-computer-facoltativo)
17. [Aggiungere un'animazione di conferma](#17-aggiungere-unanimazione-di-conferma)
18. [Modificare i testi](#18-modificare-i-testi)
19. [Report su Drive (Apps Script)](#19-report-su-drive-apps-script)
20. [Backup dei dati](#20-backup-dei-dati)
21. [Manutenzione: cosa fare e quando](#21-manutenzione-cosa-fare-e-quando)
22. [Un'altra casa nella tua app](#22-unaltra-casa-nella-tua-app)
23. [Ricevere gli aggiornamenti](#23-ricevere-gli-aggiornamenti)

---

## 1. Fai la tua copia del repository

1. Se non ce l'hai, crea un account gratuito su <https://github.com/signup>.
2. Apri <https://github.com/SmartPadawan/sossoldi> e clicca **Fork** in alto a destra → **Create fork**.
   Ora sei nella **tua** copia: l'indirizzo comincia con il tuo nome utente. Da qui in poi lavora sempre lì.
3. Scheda **Actions** → **I understand my workflows, go ahead and enable them**. Nelle copie sono spente finché non
   le accendi.

La tua copia è pubblica come l'originale, ma non contiene niente di tuo: le impostazioni stanno nei secret, che
nessuno può leggere, e le spese stanno nel tuo progetto Firebase.

> Non modificare i file della copia, se non sai cosa stai facendo: è ciò che ti permette di ricevere gli aggiornamenti
> con un clic (passo 23).

### Come si modifica un file su GitHub (di solito non serve)

1. Apri il file nel repository.
2. Clicca la **matita** ✏️ (*Edit this file*) in alto a destra.
3. Fai la modifica, poi **Commit changes…** → scrivi una breve descrizione → **Commit changes**.

Per caricare un file (per esempio un'icona) apri la cartella → **Add file** → **Upload files** → trascina il file
→ **Commit changes**. Un file con lo stesso nome di uno esistente lo sostituisce.

---

## 2. Crea il progetto Firebase

1. Vai su <https://console.firebase.google.com> con il tuo account.
2. **Crea un progetto** (*Create a project*).
3. Nome: `So'ssoldi` (o quello che preferisci). Sotto il nome compare l'**ID progetto**: segnatelo.
4. Assistente AI (Gemini) e **Google Analytics**: **disattivali**, non servono.
5. **Crea progetto** e attendi.

---

## 3. Solo con le foto: piano Blaze e avviso di budget a 1 €

**Niente foto? Salta al passo 4.** Il piano gratuito **Spark** basta per tutto il resto e non chiede nessuna carta.

Cloud Storage (per le foto) richiede il piano Blaze. Con l'uso di due persone si resta nelle quote gratuite, ma
**crea anche l'avviso di budget**: così te ne accorgi subito se qualcosa va storto.

### 3.1 Piano Blaze

1. Nella console Firebase, in basso a sinistra, accanto a **Spark** clicca **Esegui l'upgrade** (*Upgrade*).
2. Scegli **Blaze (pagamento a consumo)** e collega o crea un **account di fatturazione Cloud** con la tua carta.

### 3.2 Avviso di budget a 1 €

1. Vai su <https://console.cloud.google.com/billing> e scegli l'account di fatturazione collegato al progetto.
2. Menu a sinistra: **Budget e avvisi** (*Budgets & alerts*) → **Crea budget** (*Create budget*).
3. **Nome**: `So'ssoldi 1 euro`. **Ambito**: in *Progetti* seleziona solo il progetto `<ID>`.
4. **Importo**: *Tipo di budget* → **Importo specificato**, **1 €**.
5. **Azioni** (soglie): **50%, 90%, 100%** della spesa effettiva, con
   **Invia avvisi via email agli amministratori e agli utenti della fatturazione**.
6. **Fine** (*Finish*).

> ⚠️ L'avviso **non blocca** la spesa: ti manda solo un'email. Se ne ricevi una, guarda in **Fatturazione** → **Report** quale
> servizio la causa e leggi il passo 14.

---

## 4. Registra l'app web

1. Console Firebase → ingranaggio accanto a **Panoramica del progetto** → **Impostazioni progetto** → **Generali**.
2. In fondo, **Le tue app** → icona **Web** (`</>`). Nickname `So'ssoldi`, **senza** spuntare Hosting → **Registra app**.
3. Compare un blocco `const firebaseConfig = { ... }`: **non serve copiarlo**. Quando pubblica, GitHub legge questi
   valori da solo con la chiave del passo 9.

**Una cosa da sapere: `authDomain`.** L'app gira su `<ID>.web.app` e usa quell'indirizzo anche per l'accesso, non il
`<ID>.firebaseapp.com` proposto da Firebase. Se l'accesso passasse da `firebaseapp.com`, Chrome lo tratterebbe come un sito di terze parti e, bloccando i cookie di terze parti,
potrebbe rompere il login. Firebase Hosting pubblica la pagina di accesso anche sul nostro dominio
(`/__/auth/handler`), quindi l'accesso resta "di casa". Serve però il passo 5.2.

> Questi valori **non sono segreti**: tutte le app web Firebase li espongono nel browser. La protezione vera sono
> le regole di sicurezza, che fanno entrare solo le email autorizzate.

---

## 5. Attiva l'accesso con Google

### 5.1 Provider Google

1. Console Firebase → **Crea** (*Build*) → **Authentication** → **Inizia** (*Get started*).
2. Scheda **Metodo di accesso** (*Sign-in method*) → **Google** → **Abilita**.
3. **Email dell'assistenza per il progetto**: il tuo indirizzo → **Salva**.
4. Scheda **Impostazioni** (*Settings*) → **Domini autorizzati** (*Authorized domains*): controlla che ci sia
   `<ID>.web.app` (di solito c'è già; se manca, **Aggiungi dominio**).

### 5.2 Indirizzo di ritorno per il login su `web.app`

1. Vai su <https://console.cloud.google.com/apis/credentials> e seleziona in alto il progetto `<ID>`.
2. In **ID client OAuth 2.0** apri **Web client (auto created by Google Service)**.
3. In **Origini JavaScript autorizzate** aggiungi `https://<ID>.web.app`.
4. In **URI di reindirizzamento autorizzati** aggiungi `https://<ID>.web.app/__/auth/handler`.
5. **Salva**. La modifica può richiedere qualche minuto.

### 5.3 Schermata di consenso

1. Sempre in Google Cloud: **Google Auth Platform** (o **API e servizi → Schermata consenso OAuth**).
2. In **Branding** metti nome app `So'ssoldi` e la tua email di assistenza.
3. In **Pubblico** (*Audience*): se lo stato è **Test**, aggiungi le email che useranno l'app tra gli **Utenti di test**,
   oppure clicca **Pubblica app**. Usiamo solo nome ed email, quindi non serve la verifica di Google.

---

## 6. Crea il database Firestore

1. Console Firebase → **Crea** → **Firestore Database** → **Crea database**.
2. Edizione: **Standard**. ID database: lascia **`(default)`**.
3. **Località**: **`europe-west8` (Milano)** (va bene anche `eur3`). ⚠️ Non si può cambiare dopo.
4. Regole: **Avvia in modalità produzione** (le nostre regole le pubblica GitHub).
5. **Crea**.

---

## 7. Solo con le foto: crea Cloud Storage (regione USA!)

**Niente foto? Salta al passo 8.** L'app nasconde da sola tutto quello che riguarda le foto.

> ## ⚠️ ATTENZIONE: scegli una regione USA
> Le foto degli scontrini sono gratis **solo** se il bucket sta in **`us-central1`**, **`us-east1`** o
> **`us-west1`**: sono le uniche regioni coperte dalla quota "Always Free" di Cloud Storage (5 GB).
> **La regione non si può cambiare dopo.** Se scegli l'Europa, paghi lo spazio fin dal primo byte.

1. Console Firebase → **Crea** → **Storage** → **Inizia**.
2. **Località del bucket**: **`US-CENTRAL1`** (vanno bene anche `US-EAST1` o `US-WEST1`).
   Non scegliere né `US` (più regioni) né una regione europea.
3. Regole: **modalità produzione** → **Crea**.
4. In cima alla pagina di Storage compare il nome del bucket (`gs://<ID>.firebasestorage.app`). Non serve copiarlo: alla
   prossima pubblicazione GitHub lo trova da solo.

> Database in Europa e foto negli USA non sono un problema: sono servizi separati.

---

## 8. Attiva Firebase Hosting

1. Console Firebase → **Crea** → **Hosting** → **Inizia** (*Get started*).
2. La procedura guidata spiega come installare la Firebase CLI: **non serve**, al posto tuo lo fa GitHub.
   Clicca **Avanti** (*Next*) a ogni passo e infine **Continua alla console** (*Continue to console*).
3. Nella pagina di Hosting compare il dominio **`<ID>.web.app`**: è l'indirizzo dell'app.
   Per ora mostra una pagina di benvenuto di Firebase; il passo 10 ci mette l'app.

---

## 9. Dai a GitHub il permesso di pubblicare

GitHub pubblica con un **account di servizio**: un utente "robot" di Google Cloud con i soli permessi per
pubblicare su Firebase. La sua chiave va custodita in un **secret** di GitHub, che nessuno può leggere dopo
averlo salvato (nemmeno tu).

### 9.1 Crea l'account di servizio

1. Vai su <https://console.cloud.google.com/iam-admin/serviceaccounts> e seleziona in alto il progetto `<ID>`.
2. **+ Crea account di servizio** (*Create service account*).
3. Nome: `github-deploy` → **Crea e continua**.
4. **Concedi a questo account di servizio l'accesso al progetto**: aggiungi questi ruoli uno per uno
   (scrivi il nome inglese nella casella di ricerca, poi **+ Aggiungi un altro ruolo**):
   - **Amministratore Firebase** (*Firebase Admin*)
   - **Visualizzatore chiavi API** (*API Keys Viewer*)
   - **Consumer di Service Usage** (*Service Usage Consumer*)
5. **Continua** → **Fine**.

### 9.2 Crea la chiave

1. Nell'elenco clicca su `github-deploy@<ID>.iam.gserviceaccount.com`.
2. Scheda **Chiavi** (*Keys*) → **Aggiungi chiave** → **Crea nuova chiave** → **JSON** → **Crea**.
3. Si scarica un file `.json`. **Trattalo come una password**: non caricarlo nel repository e non mandarlo a nessuno.

> Se compare l'errore "La creazione della chiave dell'account di servizio è disattivata" (criterio
> dell'organizzazione), stai usando un account aziendale o scolastico: usa un account Google personale.

### 9.3 Salva la chiave come secret su GitHub

1. Apri il file `.json` con un editor di testo (Blocco note, TextEdit…) e copia **tutto** il contenuto,
   dalla prima `{` all'ultima `}`.
2. Su GitHub apri il repository → **Settings** → **Secrets and variables** → **Actions**.
3. **New repository secret**.
   - **Name**: `FIREBASE_SERVICE_ACCOUNT`
   - **Secret**: incolla il contenuto del file.
4. **Add secret**.
5. **Elimina il file `.json`** dal computer (e dal cestino): la copia su GitHub basta.

Nella stessa pagina aggiungi subito anche il secret con le email autorizzate: passo **12**.

---

## 10. Pubblica l'app

Il workflow [`.github/workflows/ci-deploy.yml`](.github/workflows/ci-deploy.yml) (su GitHub: scheda **Actions** →
**Verifica e pubblica**) fa tre cose:

- a **ogni push**, su qualsiasi ramo, esegue i controlli: lint, TypeScript, verifica che il file dello script dei
  report (`apps-script/dist/Codice.js`) sia aggiornato, test della logica e test delle regole di sicurezza;
- sui rami diversi da `main` fa anche la **Prova della pubblicazione**: legge i tuoi secret e prepara tutto senza
  pubblicare, così un'impostazione sbagliata si vede prima del merge;
- quando cambia il ramo **`main`**, se i controlli passano **pubblica** su Firebase l'app (Hosting), le regole e gli
  indici di Firestore e le regole di Storage.

### Prima pubblicazione

Servono i due secret: la chiave (passo 9.3) e le email (passo 12).

1. Nella tua copia su GitHub: scheda **Actions** → a sinistra **Verifica e pubblica** → a destra **Run workflow** →
   ramo `main` → **Run workflow**.
2. Dopo circa sei minuti i job **Controlli e test**, **Prove nel browser**, **Prove come iPhone** e **Pubblica su Firebase** diventano verdi.
3. Apri `https://<ID>.web.app`: c'è So'ssoldi.

Per ripubblicare senza modifiche: **Actions** → **Verifica e pubblica** → **Run workflow** → ramo `main` → **Run workflow**.

Dopo ogni pubblicazione, sui telefoni con l'app installata compare in basso
**"È pronta una nuova versione di So'ssoldi."** con il pulsante **Aggiorna**.

Se un job diventa rosso, aprilo: il passo fallito dice cosa manca e a quale passo di questa guida tornare. Sistemato
quello, ripeti dal punto 1. Altri casi sono nel passo 15.

---

## 11. Installa l'app sul telefono

### Android

1. Sul telefono Android apri **Chrome** e vai su `https://<ID>.web.app`.
2. **Accedi con Google** (si apre la finestra di scelta dell'account).
3. Menu **⋮** → **Aggiungi a schermata Home** (*Add to Home screen*) → **Installa**.
   A volte Chrome propone da solo il banner **Installa app**.
4. Apri **So'ssoldi** dall'icona: parte a schermo intero, senza barra degli indirizzi.
5. **Scorciatoia**: tieni premuto a lungo sull'icona → **Nuova spesa**.
6. **Prova offline**: apri l'app una volta con la rete, poi attiva la modalità aereo e riaprila. Deve aprirsi
   con l'accesso già fatto e mostrare in alto la striscia gialla "Offline, salvo tutto e sincronizzo dopo".
7. **Prova il rifiuto**: da una finestra in incognito, accedi con un altro account Google. Deve comparire
   "Questa casa non è la tua".

### iPhone

Prima si mette in Home, **poi** si accede: l'accesso fatto in Safari non vale per l'icona.

1. Apri **Safari** e vai su `https://<ID>.web.app`. Se il link ti è arrivato in una chat, aprilo in Safari.
2. Tocca **Condividi** (il quadrato con la freccia in su; può stare dentro **…**) → **Aggiungi alla schermata Home** →
   **Aggiungi**. Se compare l'interruttore **Apri come app web**, lascialo acceso.
3. Apri **So'ssoldi** dalla nuova icona e **Accedi con Google**. Se non succede niente, dopo qualche secondo compare
   **Prova in un altro modo**.
4. **Prova offline**: come al punto 6 qui sopra.

Rispetto ad Android, su iPhone:

- non ci sono le scorciatoie tenendo premuta l'icona, e non si può condividere una foto **verso** So'ssoldi: lo scontrino si
  aggiunge da dentro l'app;
- il telefono non vibra;
- il backup si salva con **Salva** → **Salva su File**.

> So'ssoldi viene provato a ogni modifica con il motore di Safari, ma chi lo mantiene usa Android. Se qualcosa non va su un
> iPhone vero, manda il resoconto (**Altro → Stato dell'app**).

Ripeti sugli altri telefoni, ognuno con il proprio account autorizzato.

---

## 12. Chi può entrare: modificare le email autorizzate

L'elenco è un **secret** del repository, `EMAIL_AUTORIZZATE`. Così le email non compaiono nei file, e nemmeno nel codice
dell'app che si scarica dal sito.

1. Su GitHub apri il repository → **Settings** → **Secrets and variables** → **Actions**.
2. La prima volta: **New repository secret**, **Name** `EMAIL_AUTORIZZATE`. Le volte dopo: matita accanto al suo nome.
3. In **Secret** scrivi le email separate da virgola:

   ```
   la-tua-email@gmail.com, altra-email@gmail.com
   ```

4. **Add secret** (o **Update secret**).
5. Ripubblica: **Actions** → **Verifica e pubblica** → **Run workflow** → ramo `main` → **Run workflow**.

> GitHub non fa rileggere un secret: per cambiare **una** email devi riscrivere l'elenco **completo**. Tienine una copia
> nelle tue note.

**Più case.** Ogni account appartiene a una **casa** e vede solo i dati di quella. Se scrivi solo email, la casa è una
e si chiama `casa`. Per averne altre (passo 22) scrivi una riga per casa, la tua per prima:

```
casa: la-tua-email@gmail.com, altra-email@gmail.com
amici: email-amici@gmail.com
```

Il nome prima dei due punti (lettere senza accenti e numeri, senza spazi) indica dove stanno i dati di quella casa:
**non cambiarlo mai**. Se per sbaglio lo cambi, la pubblicazione si ferma e ti avvisa, e l'app resta com'era. Se vuoi
davvero chiudere una casa, nella stessa pagina crea il secret `CASE_DA_CHIUDERE` con il suo nome. I dati restano su
Firestore. Lo script dei report continua a lavorare anche per quella casa e la cartella resta condivisa: per smettere,
cancella i dati dalla console Firebase e togli la condivisione su Drive.

Per una casa nuova vedi il passo 22.

---

## 13. Logo e icone: file da fornire

Ora ci sono dei segnaposto (una moneta sorridente). Per sostituirli carica su GitHub file con **lo stesso nome e le
stesse dimensioni** (vedi "Come si modifica un file su GitHub" al passo 1):

| File | Formato | Dimensioni | Note |
|---|---|---|---|
| `public/brand/logo.svg` | SVG | proporzione **10:3** (es. `viewBox="0 0 320 96"`) | logo orizzontale per l'avvio e la schermata di accesso (viene mostrato a 240 × 72 px: tieni la proporzione, o l'avvio "salta"). Testi **convertiti in tracciati**, sfondo trasparente. Per il tema scuro puoi usare `@media (prefers-color-scheme: dark)` dentro l'SVG |
| `public/brand/logo-mark.svg` | SVG | quadrato (es. `viewBox="0 0 96 96"`) | solo simbolo, sfondo trasparente |
| `public/icons/favicon.svg` | SVG | quadrato | icona della scheda del browser |
| `public/icons/icon-192.png` | PNG | 192 × 192 px | icona dell'app |
| `public/icons/apple-touch-icon.png` | PNG | 180 × 180 px | icona su iPhone: sfondo **pieno**, senza trasparenze (gli angoli li arrotonda lui) |
| `public/icons/icon-512.png` | PNG | 512 × 512 px | icona dell'app e schermata di avvio |
| `public/icons/icon-maskable-512.png` | PNG | 512 × 512 px | icona adattiva Android: sfondo **pieno** fino ai bordi, disegno entro il **cerchio centrale di 410 px di diametro** (area sicura dell'80%). Puoi controllarla su <https://maskable.app> |
| `public/icons/shortcut-new-96.png` | PNG | 96 × 96 px | icona della scorciatoia "Nuova spesa" |
| `public/icons/shortcut-1-96.png` (anche `-2`, `-3`) | PNG | 96 × 96 px | icone di "Scorciatoia 1", "2" e "3" (fulmine con il numero) |

Android aggiorna l'icona dell'app installata con calma (anche qualche giorno); per vederla subito disinstalla e
reinstalla l'app.

---

## 14. Costi: cosa tenere d'occhio

| Servizio | Quota gratuita (indicativa) | Uso previsto |
|---|---|---|
| Firestore | 50.000 letture, 20.000 scritture e 20.000 eliminazioni al giorno; 1 GiB | con due case: circa 15.000 letture e 50 scritture al giorno |
| Cloud Storage (solo regioni USA) | 5 GB; 5.000 caricamenti e 50.000 letture al mese | foto compresse sotto i 300 KB |
| Hosting | 10 GB di spazio, 360 MB di traffico al giorno | pochi MB |
| Authentication (Google) | gratuita | pochi utenti |
| GitHub Actions | gratis per i repository pubblici; per i privati una quota al mese | circa 10 minuti a pubblicazione |
| Apps Script | gratuito con il tuo account Google | 1 esecuzione al giorno + report mensili |

- **Niente Cloud Functions**: le automazioni girano su Apps Script (passo 19).
- **Le letture sono la voce più alta**: ogni apertura dell'app dopo più di mezz'ora rilegge le spese degli ultimi due
  mesi (circa 350 documenti per casa). Con due case e 4 persone che aprono l'app 10 volte al giorno si usa circa un
  terzo della quota. Superarla per qualche giorno costerebbe pochi centesimi.
- **Tutte le case stanno nello stesso database**: la quota gratuita vale per un solo database per progetto, quindi
  non crearne un secondo per un'altra casa (si pagherebbe dalla prima lettura).
- I report leggono qualche centinaio di documenti al mese e scaricano da Storage solo le foto nuove del mese
  (pochi MB): restano dentro le quote gratuite.
- Le quote possono cambiare: in caso di dubbio controlla <https://firebase.google.com/pricing>.
- **Senza foto (piano Spark)** non si può spendere niente: se una quota finisse, l'app smetterebbe di sincronizzare fino al
  giorno dopo.
- **Con le foto (piano Blaze)** l'avviso di budget a 1 € (passo 3.2) è la rete di sicurezza.

---

## 15. Problemi comuni

**L'app si apre, ma qualcosa non torna.** Guarda in **Altro → Stato dell'app**: dice se ci sono salvataggi in attesa o
rifiutati, foto da caricare, lavori dello script falliti. **Copia il resoconto** prepara un testo da mandare a chi ti aiuta:
non contiene spese, importi, nomi o email. Se in Movimenti mancano spese vecchie, lì c'è anche **Riscarica le spese
passate**.

**Il job "Pubblica su Firebase" fallisce con "Manca il secret FIREBASE_SERVICE_ACCOUNT".** Rifai il passo 9.3:
il nome del secret deve essere esattamente `FIREBASE_SERVICE_ACCOUNT`.

**Il job fallisce con "Failed to authenticate" o con un errore sulla chiave.** Prima della pubblicazione il
workflow controlla la chiave e scrive il motivo preciso:
- *"non è un JSON valido"*: nel secret non c'è tutto il file. Apri di nuovo il file `.json`, copia tutto dalla
  prima `{` all'ultima `}` e aggiorna il secret: **Settings** → **Secrets and variables** → **Actions** → matita
  accanto a `FIREBASE_SERVICE_ACCOUNT` → incolla → **Update secret**. Se il file l'hai già cancellato, crea una
  nuova chiave (passo 9.2).
- *"non è la chiave di un account di servizio"*: hai incollato un altro file.
  Rifai i passi 9.2 e 9.3.
- *"Google ha rifiutato la chiave"*: la chiave è stata eliminata o non è più valida. Creane una nuova (passo 9.2)
  e aggiorna il secret (passo 9.3).

Dopo aver aggiornato il secret: **Actions** → l'esecuzione fallita → **Re-run jobs** → **Re-run failed jobs**.

**Il job fallisce con un messaggio su `EMAIL_AUTORIZZATE`.** Il messaggio dice la riga e il problema. Riscrivi l'elenco
come al passo 12.

**"Nel progetto Firebase manca ancora…"** Il messaggio elenca i passi da completare. Falli e ripubblica (passo 10).

**"Non riesco a capire se nel progetto c'è lo spazio per le foto".** Di solito basta riprovare. Se le foto non ti
servono, crea il secret `FOTO` con valore `no`.

**Non trovo il campo per lo scontrino.** L'app è installata senza foto. Per averle fai i passi 3 e 7, poi ripubblica
(passo 10); se avevi creato il secret `FOTO`, eliminalo.

**"Con questo elenco nessuno entrerebbe più nella casa…"** Il nome di una casa è diverso da prima, o manca la sua riga.
Correggi `EMAIL_AUTORIZZATE` (passo 12). Non è stato pubblicato niente: l'app funziona come prima.

**Il job fallisce con `403`, `PERMISSION_DENIED` o `does not have permission`.** Manca un ruolo all'account di
servizio (passo 9.1). Su <https://console.cloud.google.com/iam-admin/iam> cerca `github-deploy`, clicca la matita e
controlla i tre ruoli. Poi **Actions** → **Re-run jobs**.

**Il job fallisce con "Hosting site not found" o simili.** Manca il passo 8.

**All'apertura compare "Configurazione Firebase mancante".** L'app è stata compilata senza passare
dalla pubblicazione di GitHub: ripubblica (passo 10).

**La finestra di Google si apre e si richiude, o compare `redirect_uri_mismatch`.**
Manca l'URI `https://<ID>.web.app/__/auth/handler` nel client OAuth (passo 5.2), oppure la modifica non è ancora
attiva: aspetta qualche minuto.

**"Questa casa non è la tua" con un account giusto.** Riscrivi `EMAIL_AUTORIZZATE` (passo 12) controllando
l'email, ripubblica e guarda che la pubblicazione sia andata a buon fine.

**Al primo avvio compare "serve la rete per preparare le categorie".** La prima volta che uno dei due entra,
l'app crea le categorie iniziali: serve la connessione solo quella volta. Dopo, tutto funziona anche offline.

**Uno scontrino resta "in caricamento".** La foto parte dal telefono che l'ha scattata, appena quel telefono ha la
rete e l'app è aperta. Finché non parte, sull'altro telefono compare "Lo scontrino sta arrivando dall'altro telefono".

**Il telefono non mostra la nuova versione.** Chiudi e riapri l'app: compare l'avviso **Aggiorna**.
L'app controlla gli aggiornamenti a ogni apertura e poi una volta all'ora.

**Compare "Qualcosa si è inceppato".** È la schermata di emergenza al posto di una pagina bianca: tocca **Ricarica
l'app**. I dati salvati sono al sicuro su Firestore (e quelli scritti offline restano sul telefono finché non si
sincronizzano). Se ricompare sempre nello stesso punto, segnalalo
(**Issues** del repository originale) scrivendo cosa stavi facendo. Sono pubbliche: non metterci dati personali.

---

## 16. Appendice: sviluppo sul computer (facoltativo)

Non serve per usare l'app: GitHub ripete tutti i controlli a ogni modifica. Se un giorno vuoi
lavorare in locale servono **Node.js 24+** e **Java 21+** (per gli emulatori):

```bash
npm install
npm run dev                          # app su un progetto vero (valori in .env.local, vedi .env.example)
npm run emulators                    # in un terminale: emulatori locali, interfaccia su http://127.0.0.1:4000
npm run dev:emu                      # in un altro: app collegata agli emulatori (.env.emulator)
npm test                             # test della logica
npm run test:rules                   # test delle regole sugli emulatori
npm run test:e2e                     # prove dell'app in un browser, sugli emulatori
npm run build:apps-script            # rigenera apps-script/dist/Codice.js (da committare)
```

Con gli emulatori, **Accedi con Google** apre una finestra finta: **Add new account**, inserisci un'email (`anna@example.com`,
`marco@example.com` o, nell'altra casa, `mina@example.com`; un'altra qualsiasi per vedere il rifiuto) → **Sign in with Google.com**.

---

## 17. Aggiungere un'animazione di conferma

Dopo ogni nuova spesa parte un'animazione SVG. Si sceglie così: quella della **sottocategoria**, se c'è; altrimenti
quella della **categoria principale**; altrimenti **Portafoglio** (`default`). Le associazioni si fanno nell'app, in
**Altro → Animazioni**.

### Regole per il file SVG

- `viewBox="0 0 240 240"` (quadrato), sfondo trasparente fuori dal disegno.
- **Autonomo**: niente JavaScript, niente immagini o risorse esterne, niente font (i testi vanno convertiti in
  tracciati).
- Animazione **solo con CSS** (`@keyframes` dentro un `<style>` nel file), **una sola riproduzione**
  (`animation-fill-mode: both`), durata totale **al massimo 2,5 s**, scritta anche sulla radice:
  `<svg ... data-duration="1800">`.
- Gli stili di base descrivono lo **stato finale**; `@media (prefers-reduced-motion: reduce)` spegne le animazioni
  (chi ha "riduci animazioni" attivo vede subito lo stato finale).
- Tema scuro, se serve: `@media (prefers-color-scheme: dark)` dentro il file.
- Classi e keyframe con un **prefisso unico** per animazione, es. `ss-car-` per un carrello.

### Passi (da GitHub web)

1. Apri la cartella [`public/animations`](public/animations) → **Add file** → **Upload files** → carica il tuo SVG
   (es. `carrello.svg`, nome in minuscolo senza spazi) → **Commit changes**.
2. Apri [`src/animations/manifest.ts`](src/animations/manifest.ts) → matita ✏️ → aggiungi una riga nell'elenco:

   ```ts
   { key: 'carrello', label: 'Carrello', file: '/animations/carrello.svg', durationMs: 1800 },
   ```

   `key` è il nome interno (minuscolo, senza spazi), `label` il nome mostrato nell'app, `durationMs` lo stesso numero
   di `data-duration`.
3. **Commit changes**. I controlli su GitHub verificano le regole qui sopra: se il job **Controlli e test** diventa
   rosso, aprilo e cerca `animation "carrello"` per vedere quale regola non è rispettata.
4. Dopo la pubblicazione, in **Altro → Animazioni** trovi l'anteprima e il pulsante **Associa alle categorie**.

---

## 18. Modificare i testi

Tutti i testi dell'app sono in [`src/copy/it.ts`](src/copy/it.ts), divisi per contesto. Dove ci sono battute
(`[ ... ]`) l'app ne sceglie una a caso: puoi cambiarle, aggiungerne o toglierne (almeno una deve restare).
Le parole tra graffe, come `{nome}` o `{categoria}`, vengono sostituite dall'app: lasciale scritte uguali.
Si modifica da GitHub con la matita ✏️, come al passo 1.

I testi dei **report su Google Fogli** sono a parte, in [`src/copy/reports.ts`](src/copy/reports.ts): finiscono dentro
lo script di Apps Script, quindi dopo una modifica va rigenerato `Codice.js` con `npm run build:apps-script` (i controlli
su GitHub diventano rossi finché non è aggiornato) e poi ricopialo come al passo 19.6.

### La festa del vostro patrono (facoltativa)

Nei giorni speciali (Natale, Pasqua, Ferragosto…) l'app saluta in Home e cambia le battute dopo ogni spesa. Potete
aggiungere un giorno tutto vostro, senza toccare i file:

1. Su GitHub: **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.
2. **Name**: `FESTA_LOCALE`. **Secret**: la data nella prima riga (giorno/mese), poi una battuta per riga. Quelle con
   `{nome}` sono i saluti in Home, le altre compaiono dopo aver salvato una spesa. Ne serve almeno una per tipo:

   ```
   07/12
   Buon Sant'Ambrogio, {nome}! Oggi offre Milano. Magari.
   Segnata. Panettone compreso?
   ```

3. **Add secret**, poi ripubblica: **Actions** → **Verifica e pubblica** → **Run workflow** → ramo `main`.


---

## 19. Report su Drive (Apps Script)

Uno script di **Google Apps Script** gira da solo con il tuo account Google:

- **ogni giorno verso le 5** registra le spese ricorrenti scadute (come fa l'app all'apertura), così i report sono
  completi anche se nessuno ha aperto l'app;
- **il 1° di ogni mese verso le 3** crea su Drive il report del mese precedente (Google Fogli) e copia le foto degli
  scontrini;
- **il 1° gennaio** crea anche il report annuale dell'anno precedente;
- **una volta a settimana**, se lo hai scelto nell'app, salva una copia completa dei dati (passo 20).

Lo script lavora **per ogni casa** (passo 22) che è già stata aperta nell'app. Su Drive trovi:

```
So'ssoldi – Report/               (la vostra casa)
  2026/
    So'ssoldi 2026-09 Settembre   (Google Fogli)
    So'ssoldi 2026 – Annuale      (creato il 1° gennaio 2027)
    Scontrini/
      2026-09/                    (copie delle foto: fanno anche da backup)
  Backup/                         (se attivo: le copie settimanali dei dati)
So'ssoldi – Report (amici)/       (un'altra casa: condivisa in sola lettura con i suoi account)
  2026/
    ...
```

Lo stato dell'ultimo report (con i link) si vede nell'app in **Altro → Report su Drive**. Se qualcosa va storto ti
arriva un'email e l'errore compare anche lì.

> **Come accede ai dati.** Lo script usa il **tuo accesso Google** (niente chiavi da copiare): per questo va creato
> con l'account che amministra il progetto Firebase. Le regole di sicurezza dell'app valgono per l'app; lo script
> passa dai permessi di Google Cloud (IAM) del tuo account.

### 19.1 Con quale account

Usa l'account Google con cui hai **creato il progetto Firebase** (è "Proprietario" del progetto): i report finiranno
nel suo Drive, poi condividerai la cartella.

Se vuoi usare un **altro** account (per esempio quello personale, se il progetto l'hai creato con un altro), dagli
prima i permessi:

1. Apri <https://console.cloud.google.com/iam-admin/iam> con l'account proprietario e seleziona il progetto `<ID>`.
2. **Concedi l'accesso** (*Grant access*) → in **Nuove entità** scrivi l'email dell'altro account.
3. Aggiungi questi tre ruoli (**+ Aggiungi un altro ruolo** per ognuno):
   - **Utente Cloud Datastore** (*Cloud Datastore User*): legge le spese e registra le ricorrenti;
   - **Visualizzatore oggetti Storage** (*Storage Object Viewer*): legge le foto degli scontrini;
   - **Consumer di Service Usage** (*Service Usage Consumer*): addebita le chiamate (gratuite) al progetto Firebase.
4. **Salva**.

### 19.2 Crea lo script e incolla il codice

1. Apri <https://script.google.com> con l'account scelto → **Nuovo progetto**.
2. In alto clicca su **Progetto senza titolo** e rinominalo `So'ssoldi – Report`.
3. A sinistra **Impostazioni progetto** (⚙️) → spunta **Mostra il file manifest "appsscript.json" nell'editor**.
4. In un'altra scheda, **sempre dal computer**, apri l'app (`https://<ID>.web.app`) → **Altro** → **Report su Drive**.
5. Premi **Copia lo script**. Nell'**Editor** (`< >`) apri `Codice.gs`, cancella tutto e incolla.
6. Premi **Copia appsscript.json**. Nell'editor apri `appsscript.json`, cancella tutto e incolla.
7. **Salva** (icona del dischetto o Ctrl+S).

Lo script copiato dall'app contiene già l'ID del tuo progetto.

> Si può copiare anche da GitHub ([`Codice.js`](apps-script/dist/Codice.js) e
> [`appsscript.json`](apps-script/dist/appsscript.json), pulsante **Copy raw file**). In quel caso l'ID va scritto a mano:
> **Impostazioni progetto** (⚙️) → **Proprietà script** → **Aggiungi proprietà script**, **Proprietà**
> `PROGETTO_FIREBASE`, **Valore** `<ID>`.

### 19.3 Prima esecuzione: autorizzazioni e prova

1. Nella barra in alto scegli la funzione **`verificaAccesso`** → **Esegui**.
2. Compare **Autorizzazione necessaria** → **Rivedi autorizzazioni** → scegli l'account.
3. Google avvisa **"Google non ha verificato questa app"**: è normale, lo script è tuo. Clicca **Avanzate** →
   **Vai a So'ssoldi – Report (non sicuro)** → controlla l'elenco e **Consenti**. I permessi servono a: leggere e
   scrivere i dati di So'ssoldi su Firestore, leggere le foto su Storage, creare file e cartelle su Drive e fogli
   Google, mandarti le email di errore, programmare le esecuzioni.
4. In basso, nel **Log di esecuzione**, devi vedere righe come `Firestore OK: 42 categorie, 2 persone` e `Drive OK`.
   Se c'è un errore, vedi il 19.8.
5. Scegli la funzione **`installaTrigger`** → **Esegui**: programma le esecuzioni automatiche (va fatto una volta
   sola; le trovi in **Attivatori** ⏰ a sinistra).
6. Vuoi un report subito? Scegli **`runMonthlyReport`** → **Esegui**: crea il report del mese scorso. Il link è nel
   log e in **Altro → Report su Drive**.

### 19.4 Condividi la cartella

Su <https://drive.google.com> clic destro su **So'ssoldi – Report** → **Condividi** → aggiungi l'email dell'altra
persona (ruolo **Visualizzatore**, o **Editor** se deve poter modificare i fogli) → **Invia**. I report e le foto
dentro la cartella diventano visibili anche a lei, compresi quelli futuri.

### 19.5 Rifare il report di un periodo

Un report già esistente viene **sostituito** (stesso file, stesso link). Per rifarne uno o recuperare un mese passato:

1. **Impostazioni progetto** (⚙️) → **Proprietà script** → **Aggiungi proprietà script**:
   - **Proprietà**: `PERIODO_DA_RECUPERARE`
   - **Valore**: `2026-03` per un mese, oppure `2026` per un anno → **Salva proprietà script**.
2. **Editor** → funzione **`recuperaReport`** → **Esegui**.

(Senza proprietà: `runMonthlyReport` rifà il mese scorso, `runYearlyReport` l'anno scorso.)

### 19.6 Aggiornare lo script

Quando lo script installato è vecchio, l'app lo dice in **Altro → Report su Drive** ("C'è uno script nuovo"). Intanto
quello vecchio continua a funzionare. Dal computer:

1. Apri il progetto **So'ssoldi – Report** su <https://script.google.com>.
2. Ripeti i punti 5, 6 e 7 del 19.2.
3. Esegui una volta `verificaAccesso`; se Google chiede di nuovo le autorizzazioni, come al 19.3. Poi ricarica la pagina
   dell'app: deve dire "Lo script dei report è aggiornato".

Gli attivatori restano.

> Chi usa `clasp` dal computer: copia [`apps-script/.clasp.json.example`](apps-script/.clasp.json.example) in
> `apps-script/.clasp.json` con l'ID dello script e lancia `npx clasp push` dalla cartella `apps-script`.

### 19.7 Costi

Apps Script è gratuito con un account Google. Lo script legge poche centinaia di documenti al mese e scarica da
Storage solo le foto del mese (una volta sola): dentro le quote gratuite di Firestore e Storage.

### 19.8 Problemi con lo script

- **"Non so su quale progetto Firebase lavorare"**: lo script non è stato copiato dall'app. Ripeti il 19.6.
- **`Storage 404`** o foto mai copiate: l'archivio delle foto ha un nome diverso da `<ID>.firebasestorage.app`. Copia il
  nome dalla console Firebase → **Storage** (senza `gs://`) nella proprietà `ARCHIVIO_FOTO`.
- **`Firestore 403: ... Permission denied`** o **`... serviceusage ...`**: l'account che esegue lo script non ha i
  permessi sul progetto `<ID>`. Usa l'account proprietario, oppure assegna i tre ruoli del 19.1.
- **`Storage 403`**: manca il ruolo **Visualizzatore oggetti Storage** (19.1).
- **"Tempo di esecuzione massimo superato"**: succede solo con tantissime foto nuove da copiare. Rilancia lo stesso
  periodo (19.5): le foto già copiate vengono saltate.
- **Non arriva l'email di errore**: controlla lo spam; il mittente è il tuo stesso account.
- **Le spese ricorrenti create dallo script risultano "inserite da Qualcuno"**: lo script cerca la persona con la
  stessa email dell'account che lo esegue; se è un account diverso da quelli dell'app, compare come "Qualcuno".
  Nelle altre case usa la prima persona della casa.
- **Nel log manca una casa**: compare dopo che i suoi abitanti sono entrati nell'app la prima volta.

---

## 20. Backup dei dati

I dati stanno su Firestore, che Google replica già su più data center; i report mensili su Drive sono una seconda
copia leggibile. Il backup serve soprattutto contro gli errori: una spesa eliminata per sbaglio, un import da rifare.
In **Altro → Backup e ripristino** scegli come tenerlo, in un modo o in tutti e due. La scelta vale per tutta la casa.

### Automatico, su Drive

1. Serve lo script dei report (passo 19). Se l'app dice che lo script installato non sa ancora fare i backup, aggiornalo
   (passo 19.6).
2. Attiva **Una copia ogni settimana**. La prima arriva entro il mattino dopo.
3. Per averla subito: nell'editor di Apps Script scegli la funzione **eseguiBackup** e premi **Esegui**.

Le copie sono in **So'ssoldi – Report → Backup**: restano le ultime 8, più l'ultima di ogni mese per un anno; le altre
finiscono nel Cestino di Drive. Se qualcosa va storto arriva un'email, e l'app avvisa se l'ultima copia è vecchia. Per le
altre case (passo 22) le copie stanno nel Drive di chi gestisce l'app, nella cartella condivisa con loro.

### In un file, a mano

1. Tocca **Scarica il file**: il telefono salva `sossoldi-backup-AAAA-MM-GG.json` nei **Download**.
2. Tienilo dove preferisci (computer, chiavetta, un altro cloud).
3. Se vuoi un promemoria, attiva **Ricordamelo** e scegli ogni quanto: a settimana, al mese, ogni 3 mesi o ogni tot
   giorni. L'avviso compare in Home a tutti e due, finché uno non scarica il file.

Se compare "Senza rete ho esportato quello che c'è su questo telefono", rifallo con la rete: offline il file contiene solo
i dati già presenti sul telefono, e per il promemoria non conta.

### Cosa contiene, e come si rimette

Categorie, spese (anche quelle da confermare e saltate), ricorrenti, eventi, scorciatoie, saldi, auto, regole dell'import e
profili. Le foto degli scontrini non ci sono: le copie sono su Drive (passo 19).

Per rimettere i dati: **Altro → Backup e ripristino → Ripristina da un backup** e scegli il file, scaricato o preso da
Drive. Torna quello che manca o è cambiato; quello aggiunto dopo resta.

Il backup legge una volta ogni documento: con qualche migliaio di spese resta dentro la quota gratuita giornaliera.

---

## 21. Manutenzione: cosa fare e quando

| Quando | Cosa |
|---|---|
| Se compare un pallino su **Altro** | c'è una versione nuova: passo 23 |
| Se in **Report su Drive** c'è scritto "C'è uno script nuovo" | passo 19.6 |
| Il 1° del mese | arriva il report su Drive; se c'è un problema ti arriva un'email |
| Ogni tanto, se non hai attivato la copia su Drive | **Scarica il file** del backup (passo 20): l'app può ricordartelo |
| Se arriva l'email dell'avviso di budget (passo 3.2) | guarda in **Fatturazione** → **Report** cosa la causa (passo 14) |
| Per aggiungere una persona o cambiare email | passo 12 |
| Per far usare l'app a un'altra famiglia | passo 22, oppure mandale il link di questa guida |

---

## 22. Un'altra casa nella tua app

Per una famiglia che vuole usare l'app ci sono due strade: farsi la propria copia con questa guida (dati solo suoi, ma
un po' di lavoro), oppure entrare nella tua, come spiegato qui (due minuti, ma i dati stanno nel tuo progetto).

L'app può ospitare più **case** nello stesso progetto Firebase. Ogni casa ha le sue spese, categorie, ricorrenti,
scontrini e report, e **non vede quelli delle altre** (lo garantiscono le regole di sicurezza, con test automatici).
Tutti usano lo stesso indirizzo `https://<ID>.web.app` e ricevono gli stessi aggiornamenti.

> **Da sapere.** Il progetto è tuo: dalla console Firebase tu puoi vedere i dati di tutte le case. Dall'app invece
> ognuno vede solo la propria. Dillo ai tuoi amici.

### 22.1 Aggiungere una casa

1. Aggiungi una riga per la nuova casa nel secret `EMAIL_AUTORIZZATE` e ripubblica (passo 12). Riscrivi anche le righe
   delle case che ci sono già.
2. Se la schermata di consenso è ancora in **Test** (passo 5.3), aggiungi le nuove email tra gli **Utenti di test**,
   altrimenti Google non le fa entrare.

Lo script dei report trova la nuova casa da solo, dopo il primo accesso.

### 22.2 Cosa fanno i tuoi amici

1. Aprono `https://<ID>.web.app` sul telefono, accedono con il loro account Google e installano l'app (passo 11).
2. Al primo accesso l'app prepara la loro casa con le categorie iniziali, come era successo a voi.
3. Il 1° del mese successivo lo script crea nel **tuo** Drive la cartella `So'ssoldi – Report (amici)` e la
   condivide con loro in **sola lettura** (ricevono un'email da Google). La trovano in Drive → **Condivisi con me**.
   Con clic destro → **Organizza** → **Aggiungi scorciatoia** la mettono nel loro Drive.
4. Nell'app, in **Altro → Report su Drive**, ogni report ha i pulsanti **Excel** e **PDF** per scaricarne una copia e
   tenerla dove vogliono.

I report e le copie degli scontrini delle altre case occupano spazio nel **tuo** Drive (circa 0,5 GB l'anno in tutto
con due case). Gli errori dello script arrivano solo a te.

---

## 23. Ricevere gli aggiornamenti

Quando esce una versione nuova, nella tua app compare un **pallino su Altro**. In **Altro → Novità** trovi cosa cambia e
il pulsante per andare alla tua copia. Decidi tu quando aggiornare: quella che hai continua a funzionare.

1. Apri la tua copia su GitHub (**Altro → Novità → Apri la tua copia**).
2. Clicca **Sync fork** → **Update branch**.
3. Dopo circa cinque minuti, sul telefono compare **"È pronta una nuova versione di So'ssoldi."** → **Aggiorna**.

I tuoi dati e le tue impostazioni non cambiano. Se una novità ha scritto **Da fare a mano**, segui quell'indicazione.

> Se GitHub dice che la copia è in conflitto (*This branch has conflicts*), vuol dire che hai modificato dei file.
> **Discard commits** butta via le tue modifiche e prende la versione originale: i dati e i secret non si toccano.
>
> Se non parte nessuna pubblicazione, controlla che le **Actions** siano attive (passo 1) e lanciala a mano (passo 10).

Per controllare se c'è una versione nuova, l'app della prima casa legge ogni tanto un file pubblico del repository
originale su GitHub. Non invia nessun dato.
