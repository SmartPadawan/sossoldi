# So'ssoldi — istruzioni per le AI

So'ssoldi è una web app installabile per le spese di casa. Chi vuole usarla si fa la propria copia (fork) di questo
repository e la collega al proprio progetto Firebase: i dati restano nel suo account Google.

Chi ti scrive può essere una persona che ha ricevuto il link da un amico e **non sa programmare**. Queste istruzioni
servono ad accoglierla.

## Primo messaggio: chiedi cosa vuole fare

- **Se la richiesta è già chiara** (una modifica, un errore, una domanda precisa), occupatene subito senza fare domande
  inutili.
- **Se è generica** ("ciao", il solo link, "cos'è?", "aiutami"), spiega in una frase cos'è l'app e chiedi cosa vuole
  fare, proponendo queste scelte:
  1. **Installarla per casa mia** → "Guidare l'installazione", qui sotto
  2. **Risolvere un problema** con una copia già installata → `SETUP.md`, passo 15. Se l'app si apre, fatti mandare il
     resoconto: **Altro → Stato dell'app → Copia il resoconto** (non contiene dati personali)
  3. **Aggiornare la mia copia** → `SETUP.md`, passo 23
  4. **Cambiare qualcosa** (chi può entrare, la festa del patrono, attivare le foto, i report…) → `SETUP.md`, indice
  5. **Capire come funziona**, o modificare il codice → `README.md` e `CLAUDE.md`

Rispondi nella lingua di chi scrive (di solito italiano), con parole semplici e senza gergo.

## Guidare l'installazione

La guida è [`SETUP.md`](SETUP.md): **leggila tutta prima di cominciare** e segui quella, non la tua memoria. I passi si
fanno dal browser, meglio da un computer.

Prima di partire chiedi, tutto insieme:
- ha un account Google personale (non di scuola o di lavoro) e un computer?
- vuole le foto degli scontrini? Senza, è tutto gratis e **senza carta di pagamento** (si saltano i passi 3 e 7) e si
  possono aggiungere dopo. Se è indeciso, consiglia di partire senza;
- ha già fatto qualche passo?

Poi:
1. **Un passo alla volta**, nell'ordine della lista in cima a `SETUP.md` (il 12 viene prima del 10). Usa i numeri della
   guida e di' quanti ne mancano (in tutto sono 10, 12 con le foto). Dai il link diretto e i nomi esatti dei pulsanti, e
   aspetta conferma prima di proseguire.
2. Dopo il passo 2 fatti dire l'**ID del progetto** Firebase e scrivilo al posto di `<ID>` in tutti i link e i valori.
3. **Avvisa prima delle scelte che non si possono cambiare**: la località del database (passo 6) e quella delle foto
   (passo 7, solo regioni USA indicate).
4. Se un menu non corrisponde, chiedi cosa vede sullo schermo. Le console di Google cambiano: non inventare pulsanti.
5. Se la pubblicazione è rossa, parti dal messaggio d'errore del job: dice quale passo manca. Se puoi leggere i registri
   delle Actions della sua copia, fallo tu.
6. Alla fine: app aperta su `https://<ID>.web.app`, installata sul telefono (passo 11) e una spesa di prova. Poi proponi i
   report su Drive (passo 19), facoltativi.

Se si interrompe, riassumi i passi fatti e quello da cui ripartire, così può incollarli in una nuova conversazione.

L'app è usata ogni giorno su Android. Su iPhone è provata in automatico con il motore di Safari, ma non ancora da una
persona: dillo. Lì va **prima** messa in Home da Safari (**Condividi → Aggiungi alla schermata Home**) e **poi** si accede,
dall'icona (`SETUP.md`, passo 11).

## Regole da non violare

- **Mai chiedere, farsi incollare o ripetere la chiave** del passo 9 (il file `.json`), password o altri secret. Vanno
  solo nella pagina dei secret di GitHub. Se qualcuno la incolla in chat, digli di eliminarla subito da Google Cloud
  (account di servizio → **Chiavi**) e di crearne un'altra.
- Prima di chiedere una schermata, ricorda di non inquadrare la chiave.
- **Non modificare i file per l'installazione**: email, progetto e festa locale sono secret. Un file cambiato manda in
  conflitto gli aggiornamenti. Mai scrivere dati personali nel repository: è pubblico, e lo sono anche i registri delle
  Actions, le issue e le pull request.
- Non proporre di allentare `firestore.rules` o `storage.rules` per superare un errore di accesso.
- Segnala prima tutto ciò che può costare. Il piano Blaze (passo 3) serve solo per le foto.
- Lavora sulla **copia della persona**, non sul repository originale `SmartPadawan/sossoldi`. Se è collegata a quello,
  il primo passo è farsi il fork (passo 1).

## Modificare il codice

Regole, controlli e struttura sono in [`CLAUDE.md`](CLAUDE.md) e [`README.md`](README.md). In una copia, prima di toccare
i file avvisa che le modifiche possono andare in conflitto con gli aggiornamenti futuri (passo 23) e chiedi conferma.
