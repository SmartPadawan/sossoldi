# Idee da realizzare

Funzionalità proposte e non ancora fatte. Quando una viene realizzata si toglie da qui; quando se ne aggiunge
una nuova si scrive qui sotto con una riga sul perché.

## In corso: condividere l'app dal repository

Ogni amico fa la propria copia (fork) del repository e la collega al proprio Firebase. Fatte le fasi A (configurazione
fuori dai file), B (repository pubblico, senza dati di famiglia) e C (guida, foto facoltative, script dei report dall'app,
avviso di versione nuova). Manca:

- **D. Prova con un amico volontario.**

## Prossime (richieste del 28/09)

- **Tricount negli eventi** (in attesa: prima vanno chiarite le domande). Dividere le spese di un evento tra i partecipanti e calcolare chi deve quanto a chi.
  Domande da chiarire prima:
  - partecipanti solo i due di casa o anche persone esterne (amici in vacanza, senza account)?
  - per ogni spesa serve sapere **chi ha pagato** (oggi non si registra, le specifiche dicono che "tutte le
    spese sono di casa") e **tra chi si divide** (tutti in parti uguali, o quote diverse);
  - il saldo si segna come "saldato" nell'app?

- **Auto, più avanti** (le due fasi del 22/12 sono fatte): storico degli interventi, cambio gomme stagionale, colonna
  Auto nei report su Drive. Scartata: scadenza delle patenti.

- **"Trova ricorrenti" sulle spese già in app** (proposta l'1/10). In Altro › Spese ricorrenti, la stessa analisi di
  "Tornano ogni mese" fatta sulle spese già registrate, con "Crea ricorrente" già compilato.
- **Import: Amazon pagato altrove.** Gli ordini non addebitati sulle carte importate restano fuori (vedi
  `docs/IMPORT_ESTRATTI_CONTO.md`).

## Proposte il 23/12

- **Backup automatico su Drive.** Lo script dei report salva ogni settimana una copia completa e tiene le ultime. Oggi il
  backup è solo manuale e non contiene le regole dell'import.
- **Riepilogo dell'anno.** Come quello del mese, a gennaio: totale, categorie, spesa più alta, mese più caro.
- **Andamento delle ricorrenti.** Quanto è aumentata ogni bolletta o abbonamento nel tempo.
- **iPhone**: provare accesso, pressione lunga e offline; istruzioni nella guida.
- **Ottimizzazione a tappe** (la prima, storico sul telefono e salvataggi rifiutati, è fatta):
  1. *Rete di sicurezza*: prove automatiche nel browser su GitHub, poi aggiornamento delle librerie.
  2. *Avvio e fluidità*: il primo avvio scarica circa 590 kB compressi; pesano le icone delle categorie (60) e le
     animazioni (46). La compressione delle foto scarica un componente da un sito esterno (jsdelivr): tenerlo nell'app. I dati condivisi (`DataProvider`) ridisegnano tutte le schermate a ogni modifica: dividerli.
  3. *Dati*: backup automatico; avviso di rifiuto anche per ricorrenti, categorie, auto e modifiche in blocco.
  4. *Diagnosi*: una pagina "Stato" con ultima sincronizzazione, spese in attesa e ultimi errori, da mandare a chi aiuta.

## Rimandate

- **Scorciatoie anche in "Nuova spesa".** Le scorciatoie (Altro › Scorciatoie) sono in Home e
  sull'icona dell'app; si potrebbero mostrare anche come chip in cima a "Nuova spesa".
- **Previsione di fine mese.** "A questo ritmo chiudi il mese intorno a 1.450 €", e per ogni budget "Alimentari:
  a questo ritmo 520 € su 450". Avvisa prima di sforare invece di mostrare barre rosse a fine mese.
- **Budget annuali.** Per le categorie che non hanno una spesa regolare ogni mese (Regali, Vacanze, Manutenzione
  auto). Oggi i budget sono solo mensili.

## Da valutare

- **Leggere l'importo dalla foto dello scontrino.** Riconoscimento del testo sul telefono: gratuito, ma aggiunge
  qualche MB all'app e non è sempre affidabile.
- **Promemoria per le bollette "Da confermare".** Le specifiche escludono le notifiche push; l'unica strada a
  costo zero sarebbe un'email giornaliera da Apps Script, quindi andrebbe prima cambiata la regola.
- **Eventi nel report annuale.** Oltre al foglio per evento nel report mensile (già fatto), un foglio con i
  totali per evento nel report annuale.
- **"Chi ha speso cosa" per tutti e due.** Oggi la scelta in Altro › Aspetto vale solo sul telefono dove si
  attiva; si potrebbe salvarla nel profilo.

## Da valutare (fuori dalle regole iniziali)

Proposte il 29/09, cambierebbero una regola delle specifiche.

- **Entrate e risparmio del mese** (oggi "solo spese"): stipendi ed entrate, e in Home quanto è avanzato.
- **Chi ha pagato e metodo di pagamento** (oggi "tutte le spese sono di casa"): base anche per il tricount.
- **Obiettivi di risparmio** ("Vacanza estate: 1.500 €") con una barra che cresce; richiede le entrate.
- **Accesso in sola lettura per una terza persona** (oggi due email): per esempio il commercialista, anche solo ai
  report.
- **Domande in linguaggio naturale** ("quanto in ristoranti quest'estate?"): probabilmente a pagamento e con i dati
  verso un servizio esterno, quindi contro l'obiettivo di costo zero.

## Scartate

- **Notifiche push** (29/09): restano solo gli avvisi dentro l'app.
