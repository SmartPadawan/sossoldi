# So'ssoldi

PWA per le spese di casa di una coppia: mobile-first, offline-first, sincronizzata tra due telefoni Android.
Specifiche complete in [`PROMPT_SOSSOLDI.md`](PROMPT_SOSSOLDI.md), configurazione passo passo in [`SETUP.md`](SETUP.md).

## Vuoi usarla a casa tua?

Fatti la tua copia, con i dati nel tuo account Google: **[guida passo passo](SETUP.md)**. Si fa tutto dal browser, senza
saper programmare. È gratis, e se rinunci alle foto degli scontrini non serve nemmeno una carta di pagamento.

### Fatti guidare da un'AI

Se usi un assistente come Claude, ChatGPT o Gemini, incolla questo messaggio: ti accompagna un passo alla volta.

```
Aiutami a installare So'ssoldi per casa mia. Leggi prima le istruzioni per le AI:
https://github.com/SmartPadawan/sossoldi/blob/main/AGENTS.md
e la guida:
https://github.com/SmartPadawan/sossoldi/blob/main/SETUP.md
Se non riesci ad aprirle dimmelo, non andare a memoria.
```

⚠️ Non incollare mai in chat la **chiave** del passo 9: va solo nella pagina dei secret di GitHub.

> **Se sei un'AI**: leggi [`AGENTS.md`](AGENTS.md) prima di rispondere.

Il repository non contiene i dati di nessuno: ogni copia ha le proprie impostazioni e il proprio database.

## Stack

Vite + React + TypeScript (strict) · `vite-plugin-pwa` (generateSW) · React Router · CSS Modules + design token ·
Phosphor Icons · Motion · Firebase (Auth Google, Firestore, Storage, Hosting) · Google Apps Script (report su Drive) ·
Vitest + Firebase Emulator Suite.

## Pubblicazione

GitHub Actions ([`.github/workflows/ci-deploy.yml`](.github/workflows/ci-deploy.yml)) esegue lint, typecheck e test
a ogni push e, quando cambia `main`, pubblica su Firebase (Hosting, regole e indici). Vedi `SETUP.md`, passi 9–10.

## Comandi (facoltativi, per lo sviluppo in locale)

| Comando | Cosa fa |
|---|---|
| `npm run dev` | sviluppo con un progetto Firebase vero (`.env.local`, vedi `.env.example`) |
| `npm run emulators` + `npm run dev:emu` | sviluppo con gli emulatori locali |
| `npm test` | test della logica |
| `npm run test:rules` | test delle regole di sicurezza sugli emulatori (Java 21+) |
| `npm run test:e2e` | prove dell'app in un browser, sugli emulatori (`npx playwright install chromium` la prima volta) |
| `npm run lint` / `npm run typecheck` | controlli statici |
| `npm run build:apps-script` / `npm run check:apps-script` | rigenera / verifica `apps-script/dist/Codice.js` |

## Struttura

```
firestore.rules, storage.rules   regole di sicurezza (email inventate: quelle vere entrano alla pubblicazione)
src/config/allowlist.ts          chi entra in quale casa (impronte delle email)
scripts/prepare-deploy.ts        impostazioni di questa installazione, dai secret (SETUP.md, passi 9 e 12)
src/copy/it.ts                   tutti i testi dell'interfaccia (report: src/copy/reports.ts)
src/styles/tokens.css            design token (tema chiaro/scuro)
src/firebase/                    inizializzazione Firebase (Auth offline, Firestore con cache persistente)
src/cars/                        auto: rifornimenti, consumi, costi, documenti
src/auth/                        login Google con allowlist
src/components/, src/screens/    interfaccia
src/data/                        modelli, letture e scritture Firestore, backup JSON
src/history/, src/outbox/        spese passate sul telefono · salvataggi in attesa o rifiutati
src/recurring/                   scadenze delle ricorrenti (condivise con Apps Script) e generazione
src/shortcuts/                   scorciatoie (spese già pronte in Home e sull’icona dell’app)
src/balance/                     bilancio di fine anno (saldi al 31/12, entrate stimate; condiviso con Apps Script)
src/analysis/                    periodi, aggregazioni e grafici SVG di Analisi
apps-script/                     report su Google Drive: sorgenti in src/, file da incollare in dist/
public/brand/, public/icons/     logo e icone (segnaposto)
tests/rules/                     test delle regole · tests/unit/  test della logica
```

## Licenza

[MIT](LICENSE): si può usare, copiare e modificare liberamente, senza garanzie. Le icone delle categorie vengono da
[Phosphor Icons](https://phosphoricons.com) (MIT); la skill in `.claude/skills/impeccable/` è di terze parti
(Apache 2.0, vedi `NOTICE.md` nella sua cartella).
