// So'ssoldi – automatic reports. GENERATED FILE: do not edit here.
// Source: apps-script/src (npm run build:apps-script). Setup: SETUP.md, "Report su Drive".
var VERSIONE_SCRIPT = '77f826b2'

var PROGETTO_FIREBASE = ''
var ARCHIVIO_FOTO = ''

var SoSsoldi = (function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	/** The accounts count as a single one: only their sum matters. */
	function balanceTotal(accounts) {
		return accounts.reduce((sum, account) => sum + account.amountCents, 0);
	}
	/** The part of the total that is invested. */
	function investedTotal(accounts) {
		return balanceTotal(accounts.filter((account) => account.investment));
	}
	/**
	* The balance sheet of `year`, or null without the balances at 31 December
	* of both the year before (start) and the year (end).
	*/
	function yearBilancio(year, start, end, spentCents, outOfTotalsCents) {
		if (!start || !end) return null;
		const startCents = balanceTotal(start);
		const endCents = balanceTotal(end);
		const savedCents = endCents - startCents;
		const incomeCents = savedCents + spentCents + outOfTotalsCents;
		return {
			year,
			startCents,
			endCents,
			investedStartCents: investedTotal(start),
			investedEndCents: investedTotal(end),
			savedCents,
			spentCents,
			outOfTotalsCents,
			incomeCents,
			savedShare: incomeCents > 0 ? savedCents / incomeCents : null
		};
	}
	// src/copy/reports.ts
	/**
	* Texts of the Google Sheets reports written by Apps Script (apps-script/).
	* Kept apart from it.ts so that editing the app's texts doesn't touch the
	* script: after changing this file run `npm run build:apps-script` and paste
	* the new apps-script/dist/Codice.js into the Apps Script editor (SETUP.md §19).
	*/
	const reports = {
		rootFolder: "So’ssoldi – Report",
		houseRootFolder: "{radice} ({casa})",
		receiptsFolder: "Scontrini",
		backupFolder: "Backup",
		noBackupWanted: "Nessuna casa ha scelto il backup su Drive: si attiva nell’app, in Altro › Backup e ripristino.",
		monthlyName: "So’ssoldi {anno}-{mm} {mese}",
		yearlyName: "So’ssoldi {anno} – Annuale",
		sheets: {
			summary: "Riepilogo",
			categories: "Categorie",
			detail: "Dettaglio",
			charts: "Grafici",
			matrix: "Matrice mensile",
			event: "Evento – {nome}",
			tax: "730",
			bilancio: "Bilancio"
		},
		na: "n/d",
		yes: "Sì",
		no: "No",
		monthlyTitle: "Spese di {periodo}",
		yearlyTitle: "Spese del {anno}",
		eventTitle: "Evento “{nome}” · {periodo}",
		eventTotal: "Speso nel mese per l’evento",
		eventShare: "Quota del totale del mese",
		taxTitle: "Spese detraibili del {anno} (730)",
		taxTotal: "Totale detraibile",
		taxMissing: "Senza scontrino",
		taxMissingNote: "Aggiungi la foto dello scontrino nell’app, poi rigenera il report.",
		taxEmpty: "Nessuna spesa segnata come detraibile quest’anno.",
		bilancio: {
			title: "Bilancio del {anno}",
			onAccounts: "In tutto al 31/12/{anno}",
			invested: "Di cui investimenti al 31/12/{anno}",
			saved: "Messo da parte (in negativo: presi dai risparmi)",
			spent: "Speso nell’anno",
			outOfTotals: "Fuori dai totali (usciti anche questi)",
			income: "Entrate stimate",
			savedShare: "Quota delle entrate messa da parte",
			formula: "Entrate stimate = messo da parte + speso + fuori dai totali. Le entrate non vengono importate: si ricavano dai saldi dei conti segnati nell’app (Altro › Bilancio).",
			scope: "Contano i soldi sui conti (anche PayPal e Satispay) e gli investimenti al loro valore del 31 dicembre: nel messo da parte c’è anche come sono andati.",
			missingEnd: "I saldi al 31/12/{anno} non sono ancora stati segnati: quando li segnate nell’app (Altro › Bilancio), questo report si aggiorna da solo il mattino dopo.",
			missingStart: "Manca il saldo al 31/12/{prima}: questo è il punto di partenza, il primo bilancio sarà quello del {dopo}."
		},
		generatedAt: "Generato il {data}",
		total: "Totale del mese",
		yearTotal: "Totale dell’anno",
		count: "Numero di spese",
		average: "Spesa media",
		max: "Spesa più alta",
		monthlyAverage: "Media mensile",
		maxMonth: "Mese più caro",
		/** Summary line: expenses of categories "fuori dai totali" (in the detail, not in the totals). */
		outOfTotals: "Fuori dai totali (non contate sopra)",
		minMonth: "Mese meno caro",
		comparison: "Confronto",
		vsPreviousMonth: "Rispetto a {periodo}",
		vsSameMonthLastYear: "Rispetto a {periodo}",
		vsPreviousYear: "Rispetto al {anno}",
		difference: "Differenza",
		change: "Variazione",
		base: "Allora",
		columns: {
			category: "Categoria",
			subcategory: "Sottocategoria",
			total: "Totale",
			budget: "Budget",
			budgetYear: "Budget annuo",
			budgetUsed: "% del budget",
			vsPreviousMonth: "vs mese prec.",
			vsSameMonthLastYear: "vs {anno}",
			vsPreviousYear: "vs {anno}",
			vsPreviousYearPct: "Variazione",
			date: "Data",
			title: "Titolo",
			amount: "Importo",
			note: "Nota",
			author: "Inserita da",
			recurring: "Ricorrente",
			receipt: "Scontrino",
			event: "Evento",
			outOfTotals: "Fuori dai totali",
			month: "Mese"
		},
		openReceipt: "Apri",
		noSubcategory: "Senza sottocategoria",
		generali: "Generali",
		totalRow: "Totale",
		someone: "Qualcuno",
		charts: {
			byCategory: "Spese per categoria",
			comparison: "Confronto per categoria",
			trend: "Andamento mensile",
			thisMonth: "{periodo}",
			previousMonth: "{periodo}",
			sameMonthLastYear: "{periodo}"
		},
		months: [
			"Gennaio",
			"Febbraio",
			"Marzo",
			"Aprile",
			"Maggio",
			"Giugno",
			"Luglio",
			"Agosto",
			"Settembre",
			"Ottobre",
			"Novembre",
			"Dicembre"
		],
		errorSubject: "So’ssoldi: {lavoro} non riuscito",
		noHouses: "Nessuna casa trovata: apri l’app e accedi almeno una volta, poi riprova.",
		jobOfHouse: "{lavoro} ({casa})",
		byHandFailed: "Non riuscito per almeno una casa: l’errore è nel log qui sotto e nell’email.",
		errorBody: "Ciao, il lavoro \"{lavoro}\" di So’ssoldi non è andato a buon fine.\n\nErrore: {errore}\n\nPuoi rilanciarlo a mano dall’editor di Apps Script (vedi SETUP.md, \"Report su Drive\").",
		jobs: {
			daily: "generazione delle spese ricorrenti",
			monthly: "report mensile",
			yearly: "report annuale",
			backup: "backup settimanale"
		}
	};
	// src/copy/it.ts
	/** Replaces {placeholders} with values: fill('Ciao {nome}', { nome: 'Anna' }). */
	function fill(template, values) {
		return template.replace(/\{(\w+)\}/g, (match, key) => key in values ? String(values[key]) : match);
	}
	// src/backup/format.ts
	/**
	* What a backup is, the same for the file downloaded from the app
	* (data/backup.ts) and for the copies the report script leaves on Drive
	* (apps-script/src/backup.ts): "Ripristina" reads both. No date library here:
	* it would end up in the script to paste.
	*/
	/** Collections of a house that end up in the file. */
	const BACKUP_COLLECTIONS = [
		"categories",
		"expenses",
		"recurring",
		"members",
		"events",
		"shortcuts",
		"balances",
		"cars",
		"importRules"
	];
	const PREFIX = "sossoldi-backup-";
	const SUFFIX = ".json";
	function backupFileName(day) {
		return `${PREFIX}${day}${SUFFIX}`;
	}
	function dayOf(name) {
		if (!name.startsWith(PREFIX) || !name.endsWith(SUFFIX)) return null;
		const day = name.slice(16, -5);
		return /^\d{4}-\d\d-\d\d$/.test(day) ? day : null;
	}
	const KEEP_LATEST = 8;
	const KEEP_MONTHS = 12;
	/**
	* The copies on Drive no longer needed: kept are the latest eight and, for
	* mistakes noticed late, the last one of each of the latest twelve months.
	* Names that aren't ours are never returned.
	*/
	function backupsToDelete(names) {
		const ours = names.map((name) => ({
			name,
			day: dayOf(name)
		})).filter((f) => f.day !== null).sort((a, b) => a.day < b.day ? 1 : -1);
		const keep = new Set(ours.slice(0, KEEP_LATEST).map((f) => f.name));
		const months = /* @__PURE__ */ new Set();
		for (const { name, day } of ours) {
			const month = day.slice(0, 7);
			if (months.has(month)) continue;
			if (months.size === KEEP_MONTHS) break;
			months.add(month);
			keep.add(name);
		}
		return ours.filter((f) => !keep.has(f.name)).map((f) => f.name);
	}
	/** Whether Drive needs a new copy today. */
	function driveBackupDue(last, today) {
		return last === null || (Date.parse(today) - Date.parse(last)) / 864e5 >= 7;
	}
	// apps-script/src/values.ts
	/** A timestamp read from Firestore (kept as an ISO string). */
	var Timestamp = class {
		constructor(iso) {
			this.iso = iso;
		}
	};
	function decodeValue(value) {
		var _value$arrayValue$val, _value$mapValue$field;
		if ("nullValue" in value) return null;
		if ("booleanValue" in value) return value.booleanValue;
		if ("integerValue" in value) return Number(value.integerValue);
		if ("doubleValue" in value) return value.doubleValue;
		if ("timestampValue" in value) return new Timestamp(value.timestampValue);
		if ("stringValue" in value) return value.stringValue;
		if ("arrayValue" in value) return ((_value$arrayValue$val = value.arrayValue.values) !== null && _value$arrayValue$val !== void 0 ? _value$arrayValue$val : []).map(decodeValue);
		if ("mapValue" in value) return decodeFields((_value$mapValue$field = value.mapValue.fields) !== null && _value$mapValue$field !== void 0 ? _value$mapValue$field : {});
		return null;
	}
	function decodeFields(fields) {
		const out = {};
		for (const [key, value] of Object.entries(fields)) out[key] = decodeValue(value);
		return out;
	}
	function encodeValue(value) {
		if (value === null || value === void 0) return { nullValue: null };
		if (typeof value === "boolean") return { booleanValue: value };
		if (typeof value === "number") return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
		if (typeof value === "string") return { stringValue: value };
		if (value instanceof Timestamp) return { timestampValue: value.iso };
		if (Array.isArray(value)) return { arrayValue: { values: value.map(encodeValue) } };
		return { mapValue: { fields: encodeFields(value) } };
	}
	function encodeFields(data) {
		const out = {};
		for (const [key, value] of Object.entries(data)) out[key] = encodeValue(value);
		return out;
	}
	// apps-script/src/backup.ts
	/**
	* The weekly copy on Drive (Altro › Backup e ripristino): the same file the
	* app downloads, so the app can restore it.
	*/
	/** As the app writes them: timestamps as ISO strings, to the millisecond. */
	function toJson(value) {
		if (value instanceof Timestamp) return new Date(value.iso).toISOString();
		if (Array.isArray(value)) return value.map(toJson);
		if (value === null || typeof value !== "object") return value;
		return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, toJson(v)]));
	}
	function backupContent(fs, household, now) {
		const rows = {};
		for (const name of BACKUP_COLLECTIONS) rows[name] = fs.list(`${household}/${name}`).map((d) => ({
			id: d.id,
			...toJson(d.data)
		}));
		if (rows.categories.length === 0) throw new Error("Backup vuoto: non ho letto nessuna categoria.");
		const backup = {
			app: "sossoldi",
			version: 1,
			exportedAt: now.toISOString(),
			fromCache: false,
			...rows
		};
		return {
			text: JSON.stringify(backup),
			expenses: rows.expenses.length
		};
	}
	/** Whether the house asked for the copies on Drive, and the last one is old enough. */
	function wantsBackup(fs, household, today, force) {
		var _fs$get, _fs$get2;
		if (((_fs$get = fs.get(`${household}/settings/backup`)) === null || _fs$get === void 0 ? void 0 : _fs$get.data.drive) !== true) return false;
		const last = (_fs$get2 = fs.get(`${household}/meta/reports`)) === null || _fs$get2 === void 0 ? void 0 : _fs$get2.data.backup;
		return force || driveBackupDue(typeof (last === null || last === void 0 ? void 0 : last.day) === "string" ? last.day : null, today);
	}
	/** Writes today's copy (replacing one already made today) and bins the ones too old. Returns its link. */
	function saveBackup(folder, today, content) {
		var _files$get2;
		const name = backupFileName(today);
		const files = /* @__PURE__ */ new Map();
		const found = folder.getFiles();
		while (found.hasNext()) {
			var _files$get;
			const file = found.next();
			if (!file.isTrashed()) files.set(file.getName(), [...(_files$get = files.get(file.getName())) !== null && _files$get !== void 0 ? _files$get : [], file]);
		}
		const created = folder.createFile(name, content.text, "application/json");
		const old = [...(_files$get2 = files.get(name)) !== null && _files$get2 !== void 0 ? _files$get2 : [], ...backupsToDelete([...files.keys(), name]).flatMap((n) => {
			var _files$get3;
			return (_files$get3 = files.get(n)) !== null && _files$get3 !== void 0 ? _files$get3 : [];
		})];
		for (const file of old) file.setTrashed(true);
		return created.getUrl();
	}
	// apps-script/src/config.ts
	function scriptVersion() {
		return VERSIONE_SCRIPT;
	}
	function property(name) {
		var _PropertiesService$ge;
		return ((_PropertiesService$ge = PropertiesService.getScriptProperties().getProperty(name)) !== null && _PropertiesService$ge !== void 0 ? _PropertiesService$ge : "").trim();
	}
	function projectId() {
		const id = PROGETTO_FIREBASE || property("PROGETTO_FIREBASE");
		if (!id) throw new Error("Non so su quale progetto Firebase lavorare: copia lo script dall'app (Altro > Report su Drive), che lo scrive da sola.");
		return id;
	}
	function bucket() {
		return ARCHIVIO_FOTO || property("ARCHIVIO_FOTO") || `${projectId()}.firebasestorage.app`;
	}
	/**
	* The house being worked on: every job runs once per house (see
	* eachHouse in main.ts), each in its own households/{id} and Drive folder.
	*/
	let current = null;
	function setHousehold(house) {
		current = house;
	}
	function currentHouse() {
		if (!current) throw new Error("No house selected");
		return current;
	}
	/** Firestore path of the current house, "households/{id}". */
	function household() {
		return `households/${currentHouse().id}`;
	}
	const TIME_ZONE = "Europe/Rome";
	const GENERALI_ID = "generali";
	// apps-script/src/firestore.ts
	var FirestoreError = class extends Error {
		constructor(status, message) {
			super(message);
			this.status = status;
		}
	};
	var Firestore = class {
		constructor(http, projectId, token) {
			this.http = http;
			this.projectId = projectId;
			this.token = token;
		}
		get database() {
			return `projects/${this.projectId}/databases/(default)`;
		}
		/** Full resource name of a document path. */
		name(path) {
			return `${this.database}/documents/${path}`;
		}
		url(suffix) {
			return `https://firestore.googleapis.com/v1/${suffix}`;
		}
		call(method, url, body) {
			const response = this.http(url, {
				method,
				headers: {
					Authorization: `Bearer ${this.token()}`,
					"X-Goog-User-Project": this.projectId,
					"Content-Type": "application/json"
				},
				body: body === void 0 ? void 0 : JSON.stringify(body)
			});
			if (response.status < 200 || response.status >= 300) {
				let message = response.text;
				try {
					var _error$message, _error;
					message = (_error$message = (_error = JSON.parse(response.text).error) === null || _error === void 0 ? void 0 : _error.message) !== null && _error$message !== void 0 ? _error$message : message;
				} catch {}
				throw new FirestoreError(response.status, `Firestore ${response.status}: ${message}`);
			}
			return response.text ? JSON.parse(response.text) : {};
		}
		toDoc(raw) {
			var _path$split$pop, _raw$fields;
			const path = raw.name.slice(`${this.database}/documents/`.length);
			return {
				id: (_path$split$pop = path.split("/").pop()) !== null && _path$split$pop !== void 0 ? _path$split$pop : "",
				path,
				data: decodeFields((_raw$fields = raw.fields) !== null && _raw$fields !== void 0 ? _raw$fields : {}),
				updateTime: raw.updateTime
			};
		}
		get(path) {
			try {
				return this.toDoc(this.call("get", this.url(this.name(path))));
			} catch (error) {
				if (error instanceof FirestoreError && error.status === 404) return null;
				throw error;
			}
		}
		/** Every document of a collection (paged). */
		list(collectionPath) {
			const docs = [];
			let pageToken = "";
			do {
				var _page$documents, _page$nextPageToken;
				const query = `pageSize=300${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ""}`;
				const page = this.call("get", this.url(`${this.name(collectionPath)}?${query}`));
				docs.push(...((_page$documents = page.documents) !== null && _page$documents !== void 0 ? _page$documents : []).map((d) => this.toDoc(d)));
				pageToken = (_page$nextPageToken = page.nextPageToken) !== null && _page$nextPageToken !== void 0 ? _page$nextPageToken : "";
			} while (pageToken);
			return docs;
		}
		/** Documents of `collectionId` under `parentPath` with from <= field <= to, in order. */
		rangeQuery(parentPath, collectionId, field, from, to) {
			const structuredQuery = {
				from: [{ collectionId }],
				where: { compositeFilter: {
					op: "AND",
					filters: [{ fieldFilter: {
						field: { fieldPath: field },
						op: "GREATER_THAN_OR_EQUAL",
						value: { stringValue: from }
					} }, { fieldFilter: {
						field: { fieldPath: field },
						op: "LESS_THAN_OR_EQUAL",
						value: { stringValue: to }
					} }]
				} },
				orderBy: [{
					field: { fieldPath: field },
					direction: "ASCENDING"
				}]
			};
			return this.call("post", this.url(`${this.name(parentPath)}:runQuery`), { structuredQuery }).filter((r) => r.document).map((r) => this.toDoc(r.document));
		}
		beginTransaction() {
			return this.call("post", this.url(`${this.database}/documents:beginTransaction`), { options: { readWrite: {} } }).transaction;
		}
		/** Reads documents inside a transaction; null for the missing ones, in input order. */
		batchGet(paths, transaction) {
			if (paths.length === 0) return [];
			const rows = this.call("post", this.url(`${this.database}/documents:batchGet`), {
				documents: paths.map((p) => this.name(p)),
				...transaction ? { transaction } : {}
			});
			const found = /* @__PURE__ */ new Map();
			for (const row of rows) if (row.found) found.set(row.found.name, this.toDoc(row.found));
			return paths.map((p) => {
				var _found$get;
				return (_found$get = found.get(this.name(p))) !== null && _found$get !== void 0 ? _found$get : null;
			});
		}
		commit(writes, transaction) {
			this.call("post", this.url(`${this.database}/documents:commit`), {
				writes,
				...transaction ? { transaction } : {}
			});
		}
		rollback(transaction) {
			this.call("post", this.url(`${this.database}/documents:rollback`), { transaction });
		}
		/** Sets the given fields (others untouched), creating the document if needed. */
		merge(path, data) {
			this.commit([{
				update: {
					name: this.name(path),
					fields: encodeFields(data)
				},
				updateMask: { fieldPaths: Object.keys(data).map((k) => `\`${k}\``) }
			}]);
		}
	};
	// apps-script/src/gas.ts
	/** Apps Script adapters (UrlFetchApp, OAuth token, dates in Rome). */
	const http = (url, request) => {
		const response = UrlFetchApp.fetch(url, {
			method: request.method,
			headers: request.headers,
			payload: request.body,
			muteHttpExceptions: true
		});
		return {
			status: response.getResponseCode(),
			text: response.getContentText()
		};
	};
	/** The token of the account running the script, with the scopes of appsscript.json. */
	function token() {
		return ScriptApp.getOAuthToken();
	}
	function firestore() {
		return new Firestore(http, projectId(), token);
	}
	/** Today in Rome, "YYYY-MM-DD". */
	function todayRome() {
		return Utilities.formatDate(/* @__PURE__ */ new Date(), TIME_ZONE, "yyyy-MM-dd");
	}
	function nowLabel() {
		return Utilities.formatDate(/* @__PURE__ */ new Date(), TIME_ZONE, "dd/MM/yyyy HH:mm");
	}
	function myEmail() {
		return Session.getEffectiveUser().getEmail();
	}
	// apps-script/src/report.ts
	function pad$1(n) {
		return String(n).padStart(2, "0");
	}
	function daysInMonth$1(year, month) {
		return new Date(Date.UTC(year, month, 0)).getUTCDate();
	}
	function monthPeriod(year, month) {
		return {
			year,
			month,
			from: `${year}-${pad$1(month)}-01`,
			to: `${year}-${pad$1(month)}-${pad$1(daysInMonth$1(year, month))}`,
			label: `${reports.months[month - 1]} ${year}`
		};
	}
	/** The month before (year, month). */
	function previousMonth(year, month) {
		return month === 1 ? {
			year: year - 1,
			month: 12
		} : {
			year,
			month: month - 1
		};
	}
	function counted(expenses) {
		return expenses.filter((e) => e.status === "confirmed");
	}
	function sum(expenses) {
		return expenses.reduce((total, e) => total + e.amountCents, 0);
	}
	/**
	* Compare a total with a base period. `periodHasData` false (the base period
	* has no expenses at all, e.g. the first year) → n/d; otherwise a category
	* with nothing back then compares with 0.
	*/
	function compare(total, base, periodHasData = base.length > 0) {
		if (!periodHasData) return {
			base: null,
			diff: null,
			pct: null
		};
		const baseTotal = sum(base);
		return {
			base: baseTotal,
			diff: total - baseTotal,
			pct: baseTotal > 0 ? (total - baseTotal) / baseTotal : null
		};
	}
	function index(lookup) {
		var _lookup$events;
		const byId = new Map(lookup.categories.map((c) => [c.id, c]));
		const byOrder = (a, b) => a.order - b.order || a.name.localeCompare(b.name, "it");
		const mains = lookup.categories.filter((c) => c.parentId === null).sort(byOrder);
		const members = new Map(lookup.members.map((m) => [m.uid, m.displayName || m.email]));
		const events = new Map(((_lookup$events = lookup.events) !== null && _lookup$events !== void 0 ? _lookup$events : []).map((e) => [e.id, e.name]));
		const out = new Set(lookup.categories.filter((c) => c.outOfTotals).map((c) => c.id));
		for (const c of lookup.categories) if (c.parentId && out.has(c.parentId)) out.add(c.id);
		return {
			byId,
			out,
			mains,
			subsOf: (id) => lookup.categories.filter((c) => c.parentId === id).sort(byOrder),
			memberName: (uid) => {
				var _members$get;
				return (_members$get = members.get(uid)) !== null && _members$get !== void 0 ? _members$get : reports.someone;
			},
			eventName: (id) => {
				var _events$get;
				return id ? (_events$get = events.get(id)) !== null && _events$get !== void 0 ? _events$get : "" : "";
			}
		};
	}
	/** Main category id; unknown or deleted ones count as Generali (as in the app). */
	function mainId(e, idx) {
		const main = idx.byId.get(e.categoryId);
		return main && main.parentId === null ? main.id : GENERALI_ID;
	}
	/** Subcategory id, or null when missing or no longer under that main category. */
	function subId(e, idx) {
		const sub = e.subcategoryId ? idx.byId.get(e.subcategoryId) : void 0;
		return sub && sub.parentId === mainId(e, idx) ? sub.id : null;
	}
	function isOut(e, idx) {
		return idx.out.has(e.categoryId) || e.subcategoryId !== null && idx.out.has(e.subcategoryId);
	}
	/** Confirmed expenses split into counted and "fuori dai totali". */
	function splitOut(expenses, idx) {
		const all = counted(expenses);
		return {
			counted: all.filter((e) => !isOut(e, idx)),
			out: all.filter((e) => isOut(e, idx))
		};
	}
	function outOfTotals(out, idx) {
		const byPath = /* @__PURE__ */ new Map();
		for (const e of out) {
			var _idx$byId$get$name, _idx$byId$get, _byPath$get;
			const main = mainName(mainId(e, idx), idx);
			const sub = subId(e, idx);
			const name = sub ? `${main} › ${(_idx$byId$get$name = (_idx$byId$get = idx.byId.get(sub)) === null || _idx$byId$get === void 0 ? void 0 : _idx$byId$get.name) !== null && _idx$byId$get$name !== void 0 ? _idx$byId$get$name : ""}` : main;
			byPath.set(name, ((_byPath$get = byPath.get(name)) !== null && _byPath$get !== void 0 ? _byPath$get : 0) + e.amountCents);
		}
		return {
			total: sum(out),
			count: out.length,
			categories: [...byPath].map(([name, total]) => ({
				name,
				total
			})).sort((a, b) => b.total - a.total)
		};
	}
	function mainName(id, idx) {
		var _idx$byId$get$name2, _idx$byId$get2;
		return (_idx$byId$get$name2 = (_idx$byId$get2 = idx.byId.get(id)) === null || _idx$byId$get2 === void 0 ? void 0 : _idx$byId$get2.name) !== null && _idx$byId$get$name2 !== void 0 ? _idx$byId$get$name2 : reports.generali;
	}
	function detailRows(expenses, idx) {
		return [...expenses].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)).map((e) => {
			var _idx$byId$get$name3, _idx$byId$get3, _e$receipt$path, _e$receipt;
			const main = mainId(e, idx);
			const sub = subId(e, idx);
			const subName = sub ? (_idx$byId$get$name3 = (_idx$byId$get3 = idx.byId.get(sub)) === null || _idx$byId$get3 === void 0 ? void 0 : _idx$byId$get3.name) !== null && _idx$byId$get$name3 !== void 0 ? _idx$byId$get$name3 : "" : "";
			return {
				id: e.id,
				date: e.date,
				title: e.title.trim() || subName || mainName(main, idx),
				amountCents: e.amountCents,
				category: mainName(main, idx),
				subcategory: subName,
				note: e.note,
				author: idx.memberName(e.createdBy),
				recurring: e.recurringId !== null,
				event: idx.eventName(e.eventId),
				receiptPath: (_e$receipt$path = (_e$receipt = e.receipt) === null || _e$receipt === void 0 ? void 0 : _e$receipt.path) !== null && _e$receipt$path !== void 0 ? _e$receipt$path : null,
				outOfTotals: isOut(e, idx)
			};
		});
	}
	/** Main category ids in category order, "Generali" (and unknown ones) at its place. */
	function orderedMainIds(idx) {
		const ids = idx.mains.map((c) => c.id);
		return ids.includes("generali") ? ids : [...ids, GENERALI_ID];
	}
	function byMain(expenses, idx) {
		const groups = /* @__PURE__ */ new Map();
		for (const e of expenses) {
			var _groups$get;
			const id = mainId(e, idx);
			groups.set(id, [...(_groups$get = groups.get(id)) !== null && _groups$get !== void 0 ? _groups$get : [], e]);
		}
		return groups;
	}
	function monthlyReport(input, lookup) {
		const idx = index(lookup);
		const period = monthPeriod(input.year, input.month);
		const prev = previousMonth(input.year, input.month);
		const split = splitOut(input.current, idx);
		const current = split.counted;
		const previous = splitOut(input.previous, idx).counted;
		const lastYear = splitOut(input.lastYear, idx).counted;
		const total = sum(current);
		const detail = detailRows([...current, ...split.out], idx);
		const cur = byMain(current, idx);
		const pre = byMain(previous, idx);
		const ly = byMain(lastYear, idx);
		const diffOrNull = (value, base, periodBase) => periodBase.length === 0 ? null : value - sum(base !== null && base !== void 0 ? base : []);
		const categories = [];
		for (const id of orderedMainIds(idx)) {
			var _cur$get, _category$budgetMonth;
			const category = idx.byId.get(id);
			const list = (_cur$get = cur.get(id)) !== null && _cur$get !== void 0 ? _cur$get : [];
			const budget = (_category$budgetMonth = category === null || category === void 0 ? void 0 : category.budgetMonthlyCents) !== null && _category$budgetMonth !== void 0 ? _category$budgetMonth : null;
			if (list.length === 0 && !pre.get(id) && !ly.get(id) && budget === null) continue;
			const catTotal = sum(list);
			const subIds = [...idx.subsOf(id).map((s) => s.id), null];
			const subs = [];
			for (const sid of subIds) {
				var _pre$get, _ly$get, _idx$byId$get$name4, _idx$byId$get4;
				const inSub = (e) => subId(e, idx) === sid;
				const subCur = list.filter(inSub);
				const subPre = ((_pre$get = pre.get(id)) !== null && _pre$get !== void 0 ? _pre$get : []).filter(inSub);
				const subLy = ((_ly$get = ly.get(id)) !== null && _ly$get !== void 0 ? _ly$get : []).filter(inSub);
				if (subCur.length === 0 && subPre.length === 0 && subLy.length === 0) continue;
				const subTotal = sum(subCur);
				subs.push({
					name: sid ? (_idx$byId$get$name4 = (_idx$byId$get4 = idx.byId.get(sid)) === null || _idx$byId$get4 === void 0 ? void 0 : _idx$byId$get4.name) !== null && _idx$byId$get$name4 !== void 0 ? _idx$byId$get$name4 : "" : reports.noSubcategory,
					total: subTotal,
					diffPrevious: diffOrNull(subTotal, subPre, previous),
					diffLastYear: diffOrNull(subTotal, subLy, lastYear)
				});
			}
			categories.push({
				id,
				name: mainName(id, idx),
				total: catTotal,
				budget,
				budgetUsed: budget ? catTotal / budget : null,
				diffPrevious: diffOrNull(catTotal, pre.get(id), previous),
				diffLastYear: diffOrNull(catTotal, ly.get(id), lastYear),
				subs
			});
		}
		const byEvent = /* @__PURE__ */ new Map();
		for (const e of current) {
			var _byEvent$get;
			if (e.eventId && idx.eventName(e.eventId)) byEvent.set(e.eventId, [...(_byEvent$get = byEvent.get(e.eventId)) !== null && _byEvent$get !== void 0 ? _byEvent$get : [], e]);
		}
		const events = [...byEvent].map(([id, list]) => ({
			id,
			name: idx.eventName(id),
			total: sum(list),
			count: list.length,
			categories: [...byMain(list, idx)].map(([mid, items]) => ({
				name: mainName(mid, idx),
				total: sum(items)
			})).sort((a, b) => b.total - a.total),
			detail: detailRows(list, idx)
		}));
		events.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "it"));
		const max = detail.reduce((best, row) => row.outOfTotals || best && row.amountCents <= best.amountCents ? best : row, null);
		return {
			period,
			previous: monthPeriod(prev.year, prev.month),
			lastYear: monthPeriod(input.year - 1, input.month),
			total,
			count: current.length,
			average: current.length ? Math.round(total / current.length) : null,
			max,
			vsPrevious: compare(total, previous),
			vsLastYear: compare(total, lastYear),
			categories,
			detail,
			events,
			outOfTotals: outOfTotals(split.out, idx)
		};
	}
	function yearlyReport(year, currentAll, previousAll, lookup, balances) {
		const idx = index(lookup);
		const split = splitOut(currentAll, idx);
		const current = split.counted;
		const previous = splitOut(previousAll, idx).counted;
		const total = sum(current);
		const monthOf = (e) => Number(e.date.slice(5, 7)) - 1;
		const monthTotals = Array.from({ length: 12 }, () => 0);
		for (const e of current) monthTotals[monthOf(e)] += e.amountCents;
		const cur = byMain(current, idx);
		const pre = byMain(previous, idx);
		const matrix = [];
		const categories = [];
		for (const id of orderedMainIds(idx)) {
			var _cur$get2, _idx$byId$get$budgetM, _idx$byId$get5, _pre$get2;
			const list = (_cur$get2 = cur.get(id)) !== null && _cur$get2 !== void 0 ? _cur$get2 : [];
			const budget = (_idx$byId$get$budgetM = (_idx$byId$get5 = idx.byId.get(id)) === null || _idx$byId$get5 === void 0 ? void 0 : _idx$byId$get5.budgetMonthlyCents) !== null && _idx$byId$get$budgetM !== void 0 ? _idx$byId$get$budgetM : null;
			if (list.length === 0 && !pre.get(id) && budget === null) continue;
			const months = Array.from({ length: 12 }, () => 0);
			for (const e of list) months[monthOf(e)] += e.amountCents;
			const catTotal = sum(list);
			matrix.push({
				name: mainName(id, idx),
				months,
				total: catTotal
			});
			const budgetYear = budget ? budget * 12 : null;
			categories.push({
				name: mainName(id, idx),
				total: catTotal,
				budgetYear,
				budgetUsed: budgetYear ? catTotal / budgetYear : null,
				vsPreviousYear: compare(catTotal, (_pre$get2 = pre.get(id)) !== null && _pre$get2 !== void 0 ? _pre$get2 : [], previous.length > 0)
			});
		}
		const active = monthTotals.map((t, i) => ({
			month: i + 1,
			total: t
		})).filter((m) => m.total > 0);
		const maxMonth = active.reduce((b, m) => !b || m.total > b.total ? m : b, null);
		const minMonth = active.reduce((b, m) => !b || m.total < b.total ? m : b, null);
		return {
			year,
			total,
			count: current.length,
			vsPreviousYear: compare(total, previous),
			monthlyAverage: Math.round(total / 12),
			maxMonth,
			minMonth,
			matrix,
			monthTotals,
			categories,
			detail: detailRows([...current, ...split.out], idx),
			tax: taxSection([...current, ...split.out], idx),
			outOfTotals: outOfTotals(split.out, idx),
			bilancio: balances ? bilancioSection(year, balances, total, sum(split.out)) : null
		};
	}
	/** Same numbers as the app's Altro › Bilancio. Before the first year-end balances there is no sheet. */
	function bilancioSection(year, balances, spent, out) {
		if (year < 2026 && !balances.start && !balances.end) return null;
		return {
			start: balances.start ? balanceTotal(balances.start) : null,
			end: balances.end ? balanceTotal(balances.end) : null,
			investedStart: balances.start ? investedTotal(balances.start) : null,
			investedEnd: balances.end ? investedTotal(balances.end) : null,
			result: yearBilancio(year, balances.start, balances.end, spent, out)
		};
	}
	function taxSection(expenses, idx) {
		const deductible = expenses.filter((e) => e.deductible);
		const categories = [...byMain(deductible, idx)].map(([id, list]) => ({
			name: mainName(id, idx),
			total: sum(list),
			count: list.length
		})).sort((a, b) => b.total - a.total);
		return {
			total: sum(deductible),
			count: deductible.length,
			missingReceipts: deductible.filter((e) => !e.receipt).length,
			categories,
			detail: detailRows(deductible, idx)
		};
	}
	/** "So'ssoldi 2026-09 Settembre" */
	function monthlyFileName(year, month) {
		return fill(reports.monthlyName, {
			anno: year,
			mm: pad$1(month),
			mese: reports.months[month - 1]
		});
	}
	/** "So'ssoldi 2026 – Annuale" */
	function yearlyFileName(year) {
		return fill(reports.yearlyName, { anno: year });
	}
	/** Receipt copy on Drive: "2026-09-12 Enel (abc123).jpg" — the id makes it findable again. */
	function receiptFileName(row) {
		var _row$receiptPath$matc, _row$receiptPath;
		const extension = (_row$receiptPath$matc = (_row$receiptPath = row.receiptPath) === null || _row$receiptPath === void 0 || (_row$receiptPath = _row$receiptPath.match(/\.(jpe?g|png|webp)$/i)) === null || _row$receiptPath === void 0 || (_row$receiptPath = _row$receiptPath[1]) === null || _row$receiptPath === void 0 ? void 0 : _row$receiptPath.toLowerCase()) !== null && _row$receiptPath$matc !== void 0 ? _row$receiptPath$matc : "jpg";
		const title = row.title.replace(/[\\/:*?"<>|]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
		return `${row.date} ${title} (${row.id}).${extension}`;
	}
	/** The expense id inside a receipt file name, or null. */
	function receiptIdFromName(name) {
		var _name$match$, _name$match;
		return (_name$match$ = (_name$match = name.match(/\(([^()]+)\)\.[a-z]+$/i)) === null || _name$match === void 0 ? void 0 : _name$match[1]) !== null && _name$match$ !== void 0 ? _name$match$ : null;
	}
	// apps-script/src/drive.ts
	/**
	* Drive layout, one root per house (all in the Drive of the account running
	* the script):
	*   So'ssoldi – Report/{anno}/  reports of the owner's house
	*   So'ssoldi – Report ({casa})/{anno}/  reports of every other house,
	*     shared (view only) with that house's accounts
	*   …/{anno}/Scontrini/{anno}-{mm}/  receipt copies
	*   …/Backup/  weekly copies of the data, if the house wants them
	*/
	function isOwnersHouse() {
		return currentHouse().owner;
	}
	/** Script property holding the root folder id (the owner's house keeps the original key). */
	function rootKey() {
		return isOwnersHouse() ? "ROOT_FOLDER_ID" : `ROOT_FOLDER_ID_${currentHouse().id}`;
	}
	function rootName() {
		return isOwnersHouse() ? reports.rootFolder : fill(reports.houseRootFolder, {
			radice: reports.rootFolder,
			casa: currentHouse().id
		});
	}
	function child(parent, name) {
		const found = parent.getFoldersByName(name);
		while (found.hasNext()) {
			const folder = found.next();
			if (!folder.isTrashed()) return folder;
		}
		return parent.createFolder(name);
	}
	/** The current house's report root, remembered by id (it survives a rename). */
	function rootFolder() {
		const props = PropertiesService.getScriptProperties();
		const key = rootKey();
		const id = props.getProperty(key);
		if (id) try {
			const folder = DriveApp.getFolderById(id);
			if (!folder.isTrashed()) return shared(folder);
		} catch {}
		const folder = child(DriveApp.getRootFolder(), rootName());
		props.setProperty(key, folder.getId());
		return shared(folder);
	}
	/**
	* Another house's folder is shared, view only, with its accounts: they find
	* it in "Condivisi con me" and can download the reports. Whatever is inside
	* (years, reports, receipts) inherits the access.
	*/
	function shared(folder) {
		if (isOwnersHouse()) return folder;
		const me = myEmail().toLowerCase();
		const already = new Set([...folder.getViewers(), ...folder.getEditors()].map((u) => u.getEmail().toLowerCase()));
		for (const email of currentHouse().emails) if (email !== me && !already.has(email)) folder.addViewer(email);
		return folder;
	}
	function yearFolder(year) {
		return child(rootFolder(), String(year));
	}
	function backupFolder() {
		return child(rootFolder(), reports.backupFolder);
	}
	function receiptsFolder(year, month) {
		return child(child(yearFolder(year), reports.receiptsFolder), `${year}-${String(month).padStart(2, "0")}`);
	}
	function download(path) {
		const url = `https://storage.googleapis.com/storage/v1/b/${bucket()}/o/${encodeURIComponent(path)}?alt=media`;
		const response = UrlFetchApp.fetch(url, {
			headers: { Authorization: `Bearer ${token()}` },
			muteHttpExceptions: true
		});
		const status = response.getResponseCode();
		if (status === 404) return null;
		if (status !== 200) throw new Error(`Storage ${status}: ${response.getContentText().slice(0, 200)}`);
		return response.getBlob();
	}
	/**
	* Copies the receipts of these rows (same month) to Drive, once: a copy
	* already there (found by the expense id in its name) is reused.
	* Returns expense id → Drive link.
	*/
	function copyReceipts(rows, year, month) {
		const links = /* @__PURE__ */ new Map();
		const withReceipt = rows.filter((r) => r.receiptPath);
		if (withReceipt.length === 0) return links;
		const folder = receiptsFolder(year, month);
		const existing = /* @__PURE__ */ new Map();
		const files = folder.getFiles();
		while (files.hasNext()) {
			const file = files.next();
			const id = receiptIdFromName(file.getName());
			if (id && !file.isTrashed()) existing.set(id, file);
		}
		for (const row of withReceipt) {
			let file = existing.get(row.id);
			if (!file) {
				const blob = download(row.receiptPath);
				if (!blob) continue;
				file = folder.createFile(blob.setName(receiptFileName(row)));
			}
			links.set(row.id, file.getUrl());
		}
		return links;
	}
	/** An existing spreadsheet with this name in the folder, or a new one there. */
	function spreadsheetIn(folder, name) {
		const found = folder.getFilesByName(name);
		while (found.hasNext()) {
			const file = found.next();
			if (!file.isTrashed() && file.getMimeType() === MimeType.GOOGLE_SHEETS) return SpreadsheetApp.openById(file.getId());
		}
		const spreadsheet = SpreadsheetApp.create(name);
		DriveApp.getFileById(spreadsheet.getId()).moveTo(folder);
		return spreadsheet;
	}
	// apps-script/src/model.ts
	/** A nested map value, or null. */
	function map(value) {
		return value && typeof value === "object" && !Array.isArray(value) && !(value instanceof Timestamp) ? value : null;
	}
	function str(data, key, fallback = "") {
		const value = data[key];
		return typeof value === "string" ? value : fallback;
	}
	function strOrNull(data, key) {
		const value = data[key];
		return typeof value === "string" && value !== "" ? value : null;
	}
	function num(data, key, fallback = 0) {
		const value = data[key];
		return typeof value === "number" ? value : fallback;
	}
	function toCategory(doc) {
		const budget = doc.data.budgetMonthlyCents;
		return {
			id: doc.id,
			name: str(doc.data, "name", doc.id),
			parentId: strOrNull(doc.data, "parentId"),
			order: num(doc.data, "order"),
			budgetMonthlyCents: typeof budget === "number" && budget > 0 ? budget : null,
			outOfTotals: doc.data.outOfTotals === true
		};
	}
	function toMember(doc) {
		return {
			uid: doc.id,
			email: str(doc.data, "email"),
			displayName: str(doc.data, "displayName")
		};
	}
	function toExpense(doc) {
		const d = doc.data;
		const receipt = map(d.receipt);
		const status = str(d, "status", "confirmed");
		return {
			id: doc.id,
			title: str(d, "title"),
			amountCents: num(d, "amountCents"),
			date: str(d, "date"),
			categoryId: str(d, "categoryId"),
			subcategoryId: strOrNull(d, "subcategoryId"),
			note: str(d, "note"),
			receipt: receipt && typeof receipt.path === "string" ? { path: receipt.path } : null,
			status: status === "pending" || status === "skipped" ? status : "confirmed",
			recurringId: strOrNull(d, "recurringId"),
			eventId: strOrNull(d, "eventId"),
			deductible: d.deductible === true,
			createdBy: str(d, "createdBy")
		};
	}
	function toEvent(doc) {
		return {
			id: doc.id,
			name: str(doc.data, "name", doc.id)
		};
	}
	function toRecurring(doc) {
		const d = doc.data;
		const f = map(d.frequency);
		if (!f) return null;
		const type = typeof f.type === "string" ? f.type : "monthly";
		const months = Array.isArray(f.months) ? f.months.filter((m) => typeof m === "number") : void 0;
		const startDate = str(d, "startDate");
		const generatedThrough = str(d, "generatedThrough");
		if (!startDate || !generatedThrough) return null;
		return {
			id: doc.id,
			title: str(d, "title"),
			amountCents: num(d, "amountCents"),
			amountType: str(d, "amountType") === "variable" ? "variable" : "fixed",
			categoryId: str(d, "categoryId"),
			subcategoryId: strOrNull(d, "subcategoryId"),
			note: str(d, "note"),
			carId: strOrNull(d, "carId"),
			frequency: {
				type,
				dayOfMonth: typeof f.dayOfMonth === "number" ? f.dayOfMonth : 1,
				months
			},
			startDate,
			endDate: strOrNull(d, "endDate"),
			active: d.active === true,
			generatedThrough
		};
	}
	/** Balances at 31 December (app: Altro › Bilancio), one per account; null when malformed. */
	function toBalances(doc) {
		const list = doc.data.accounts;
		if (!Array.isArray(list) || list.length === 0) return null;
		const accounts = [];
		for (const item of list) {
			const entry = map(item);
			const amount = entry === null || entry === void 0 ? void 0 : entry.amountCents;
			if (!entry || typeof amount !== "number" || !Number.isInteger(amount)) return null;
			accounts.push({
				name: str(entry, "name"),
				amountCents: amount,
				investment: entry.investment === true
			});
		}
		return accounts;
	}
	// src/recurring/schedule.ts
	const INTERVAL_MONTHS = {
		monthly: 1,
		bimonthly: 2,
		quarterly: 3,
		semiannual: 6,
		yearly: 12
	};
	/** Safety net against endless loops on corrupted data (100 years). */
	const MAX_MONTHS = 1200;
	function pad(n) {
		return String(n).padStart(2, "0");
	}
	function ymd(year, month, day) {
		return `${year}-${pad(month)}-${pad(day)}`;
	}
	function daysInMonth(year, month) {
		return new Date(Date.UTC(year, month, 0)).getUTCDate();
	}
	/** Month index since year 0 (for interval arithmetic). */
	function monthIndex(date) {
		return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
	}
	/** Calendar day after / before a date. */
	function shiftDay(date, days) {
		const d = new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)) + days));
		return ymd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
	}
	function monthMatches(schedule, index) {
		var _frequency$months;
		const { frequency } = schedule;
		if (frequency.type === "specificMonths") return ((_frequency$months = frequency.months) !== null && _frequency$months !== void 0 ? _frequency$months : []).includes(index % 12 + 1);
		const offset = index - monthIndex(schedule.startDate);
		return offset >= 0 && offset % INTERVAL_MONTHS[frequency.type] === 0;
	}
	function dueDateOfMonth(frequency, index) {
		const year = Math.floor(index / 12);
		const month = index % 12 + 1;
		return ymd(year, month, Math.min(frequency.dayOfMonth, daysInMonth(year, month)));
	}
	function inRange(schedule, date) {
		return date >= schedule.startDate && (schedule.endDate === null || date <= schedule.endDate);
	}
	/** Due dates d with afterExclusive < d <= toInclusive, in order. */
	function occurrencesBetween(schedule, afterExclusive, toInclusive) {
		const first = afterExclusive >= schedule.startDate ? shiftDay(afterExclusive, 1) : schedule.startDate;
		const last = schedule.endDate !== null && schedule.endDate < toInclusive ? schedule.endDate : toInclusive;
		if (first > last) return [];
		const dates = [];
		const end = Math.min(monthIndex(last), monthIndex(first) + MAX_MONTHS);
		for (let index = monthIndex(first); index <= end; index++) {
			if (!monthMatches(schedule, index)) continue;
			const date = dueDateOfMonth(schedule.frequency, index);
			if (date >= first && date <= last && inRange(schedule, date)) dates.push(date);
		}
		return dates;
	}
	/** Deterministic id of an occurrence: two phones always pick the same one. */
	function occurrenceId(recurringId, dueDate) {
		return `rec_${recurringId}_${dueDate.replace(/-/g, "")}`;
	}
	// apps-script/src/recurring.ts
	/**
	* Creates the due occurrences of recurring expenses, exactly like the app
	* (src/recurring/generate.ts): same schedule code, same deterministic ids
	* rec_{id}_{YYYYMMDD}, one transaction per recurring expense, occurrences
	* already there are never touched. Fixed amounts are created confirmed,
	* variable ones pending.
	*/
	const CHUNK = 100;
	const ATTEMPTS = 3;
	function occurrenceWrite(fs, rec, dueDate, createdBy) {
		return {
			update: {
				name: fs.name(`${household()}/expenses/${occurrenceId(rec.id, dueDate)}`),
				fields: encodeFields({
					title: rec.title,
					amountCents: rec.amountCents,
					date: dueDate,
					categoryId: rec.categoryId,
					subcategoryId: rec.subcategoryId,
					note: rec.note,
					carId: rec.carId,
					receipt: null,
					receiptPending: false,
					status: rec.amountType === "fixed" ? "confirmed" : "pending",
					recurringId: rec.id,
					dueDate,
					postponedTo: null,
					createdBy,
					updatedBy: createdBy
				})
			},
			currentDocument: { exists: false },
			updateTransforms: [{
				fieldPath: "createdAt",
				setToServerValue: "REQUEST_TIME"
			}, {
				fieldPath: "updatedAt",
				setToServerValue: "REQUEST_TIME"
			}]
		};
	}
	/** One transaction: up to CHUNK missing occurrences. */
	function round(fs, recurringId, today, createdBy) {
		const transaction = fs.beginTransaction();
		try {
			const recPath = `${household()}/recurring/${recurringId}`;
			const [recDoc] = fs.batchGet([recPath], transaction);
			const rec = recDoc ? toRecurring(recDoc) : null;
			const dates = rec && rec.active ? occurrencesBetween(rec, rec.generatedThrough, today) : [];
			if (!rec || dates.length === 0) {
				fs.rollback(transaction);
				return {
					done: true,
					created: []
				};
			}
			const chunk = dates.slice(0, CHUNK);
			const paths = chunk.map((date) => `${household()}/expenses/${occurrenceId(rec.id, date)}`);
			const existing = fs.batchGet(paths, transaction);
			const writes = [];
			chunk.forEach((date, i) => {
				if (!existing[i]) writes.push(occurrenceWrite(fs, rec, date, createdBy));
			});
			const done = chunk.length === dates.length;
			writes.push({
				update: {
					name: fs.name(recPath),
					fields: encodeFields({ generatedThrough: done ? today : chunk[chunk.length - 1] })
				},
				updateMask: { fieldPaths: ["generatedThrough"] },
				currentDocument: { exists: true }
			});
			fs.commit(writes, transaction);
			return {
				done,
				created: writes.slice(0, -1).map(() => rec.amountType)
			};
		} catch (error) {
			try {
				fs.rollback(transaction);
			} catch {}
			throw error;
		}
	}
	function withRetry(run) {
		for (let attempt = 1;; attempt++) try {
			return run();
		} catch (error) {
			if (!(error instanceof FirestoreError && error.status === 409) || attempt >= ATTEMPTS) throw error;
		}
	}
	function generateOccurrences(fs, today, createdBy) {
		const result = {
			confirmed: 0,
			pending: 0
		};
		const recurring = fs.list(`${household()}/recurring`).map(toRecurring).filter((r) => r !== null && r.active);
		for (const rec of recurring) {
			if (occurrencesBetween(rec, rec.generatedThrough, today).length === 0) continue;
			for (;;) {
				const { done, created } = withRetry(() => round(fs, rec.id, today, createdBy));
				for (const type of created) result[type === "fixed" ? "confirmed" : "pending"] += 1;
				if (done) break;
			}
		}
		return result;
	}
	// apps-script/src/sheets.ts
	const INDIGO = "#222E50";
	const CERULEAN = "#007991";
	const SEAGRASS = "#439A86";
	const CELADON = "#BCD8C1";
	const GOLD = "#E9D985";
	const SOFT = "#F1F6F2";
	const DANGER = "#B54630";
	const CHART_COLORS = [
		CERULEAN,
		SEAGRASS,
		GOLD,
		"#C4611F",
		"#7F68D4",
		"#CC4D78",
		"#2F7FC4",
		"#8F7440",
		"#6F7F2E",
		"#D0442F",
		INDIGO
	];
	const EURO = "#,##0.00 \"€\"";
	const EURO_SIGNED = "+#,##0.00 \"€\";-#,##0.00 \"€\";0.00 \"€\"";
	const PCT = "0.0%";
	const PCT_SIGNED = "+0.0%;-0.0%;0.0%";
	const NA = reports.na;
	const cols = reports.columns;
	function euros(cents) {
		return cents === null ? NA : cents / 100;
	}
	function pct(value) {
		return value === null ? NA : value;
	}
	function toDate(ymd) {
		return new Date(Number(ymd.slice(0, 4)), Number(ymd.slice(5, 7)) - 1, Number(ymd.slice(8, 10)));
	}
	/** Empties the spreadsheet (same file and link) and sets locale and time zone. */
	function reset(spreadsheet) {
		spreadsheet.setSpreadsheetLocale("it_IT");
		spreadsheet.setSpreadsheetTimeZone(TIME_ZONE);
		const temp = spreadsheet.insertSheet(`_${Date.now()}`);
		for (const sheet of spreadsheet.getSheets()) if (sheet.getSheetId() !== temp.getSheetId()) spreadsheet.deleteSheet(sheet);
		return () => spreadsheet.deleteSheet(temp);
	}
	function write(sheet, row, column, values) {
		const width = Math.max(...values.map((r) => r.length));
		const padded = values.map((r) => [...r, ...Array.from({ length: width - r.length }, () => "")]);
		const range = sheet.getRange(row, column, padded.length, width);
		range.setValues(padded);
		return range;
	}
	function header(range) {
		range.setBackground(INDIGO).setFontColor("#FFFFFF").setFontWeight("bold").setVerticalAlignment("middle");
	}
	function title(sheet, text) {
		sheet.getRange(1, 1).setValue(text).setFontSize(16).setFontWeight("bold").setFontColor(INDIGO);
		sheet.getRange(2, 1).setValue(fill(reports.generatedAt, { data: nowLabel() })).setFontColor("#5A6480");
	}
	function comparisonRow(label, c) {
		return [
			label,
			euros(c.base),
			euros(c.diff),
			pct(c.pct)
		];
	}
	/** Summary metrics (label, value[, note]) then the comparison table. */
	function summarySheet(sheet, heading, metrics, comparisons) {
		title(sheet, heading);
		const metricsRange = write(sheet, 4, 1, metrics.map(([label, value, note]) => [
			label,
			value,
			note !== null && note !== void 0 ? note : ""
		]));
		metricsRange.offset(0, 0, metrics.length, 1).setFontWeight("bold");
		metricsRange.offset(0, 1, metrics.length, 1).setNumberFormat(EURO).setHorizontalAlignment("right");
		const top = 4 + metrics.length + 1;
		header(write(sheet, top, 1, [[
			reports.comparison,
			reports.base,
			reports.difference,
			reports.change
		]]));
		const rows = write(sheet, top + 1, 1, comparisons.map(([label, c]) => comparisonRow(label, c)));
		rows.offset(0, 1, comparisons.length, 1).setNumberFormat(EURO);
		rows.offset(0, 2, comparisons.length, 1).setNumberFormat(EURO_SIGNED);
		rows.offset(0, 3, comparisons.length, 1).setNumberFormat(PCT_SIGNED);
		rows.offset(0, 1, comparisons.length, 3).setHorizontalAlignment("right");
		sheet.setColumnWidth(1, 300);
		sheet.setColumnWidths(2, 3, 140);
		sheet.setHiddenGridlines(true);
	}
	/** The expense table (with filters) from `top`: the whole "Dettaglio" sheet, or the bottom of an event sheet. */
	function detailSheet(sheet, rows, links, top = 1) {
		const head = [
			cols.date,
			cols.title,
			cols.amount,
			cols.category,
			cols.subcategory,
			cols.note,
			cols.author,
			cols.recurring,
			cols.receipt,
			cols.event,
			cols.outOfTotals
		];
		header(write(sheet, top, 1, [head]));
		if (top === 1) sheet.setFrozenRows(1);
		if (rows.length > 0) {
			const body = write(sheet, top + 1, 1, rows.map((r) => [
				toDate(r.date),
				r.title,
				r.amountCents / 100,
				r.category,
				r.subcategory,
				r.note,
				r.author,
				r.recurring ? reports.yes : reports.no,
				"",
				r.event,
				r.outOfTotals ? reports.yes : ""
			]));
			body.offset(0, 0, rows.length, 1).setNumberFormat("dd/mm/yyyy");
			body.offset(0, 2, rows.length, 1).setNumberFormat(EURO);
			body.offset(0, 5, rows.length, 1).setWrap(true);
			const receiptCells = rows.map((r) => {
				const url = links.get(r.id);
				const builder = SpreadsheetApp.newRichTextValue().setText(url ? reports.openReceipt : "");
				return [url ? builder.setLinkUrl(url).build() : builder.build()];
			});
			sheet.getRange(top + 1, 9, rows.length, 1).setRichTextValues(receiptCells);
		}
		sheet.getRange(top, 1, rows.length + 1, head.length).createFilter();
		sheet.setColumnWidth(1, 100);
		sheet.setColumnWidth(2, 220);
		sheet.setColumnWidth(3, 110);
		sheet.setColumnWidths(4, 2, 170);
		sheet.setColumnWidth(6, 240);
		sheet.setColumnWidths(7, 3, 110);
		sheet.setColumnWidth(10, 170);
		sheet.setColumnWidth(11, 120);
	}
	/** "Fuori dai totali" line of a summary: listed in the detail, not counted above. */
	function outOfTotalsMetric(o) {
		if (o.count === 0) return [];
		const note = o.categories.map((c) => `${c.name} ${(c.total / 100).toFixed(2).replace(".", ",")} €`).join(" · ");
		return [[
			reports.outOfTotals,
			o.total / 100,
			note
		]];
	}
	/** A sheet name Google accepts: no []*?/\: , at most 100 characters, unique in the file. */
	function sheetName(spreadsheet, wanted) {
		const base = wanted.replace(/[[\]*?/\\:]/g, " ").replace(/\s+/g, " ").trim().slice(0, 90);
		let name = base;
		for (let n = 2; spreadsheet.getSheetByName(name); n += 1) name = `${base} (${n})`;
		return name;
	}
	/** One event in the month: total, share of the month, categories, then its expenses. */
	function eventSheet(spreadsheet, r, event, links) {
		const sheet = spreadsheet.insertSheet(sheetName(spreadsheet, fill(reports.sheets.event, { nome: event.name })));
		title(sheet, fill(reports.eventTitle, {
			nome: event.name,
			periodo: r.period.label
		}));
		const metrics = write(sheet, 4, 1, [
			[reports.eventTotal, event.total / 100],
			[reports.count, event.count],
			[reports.eventShare, r.total > 0 ? event.total / r.total : NA]
		]);
		metrics.offset(0, 0, 3, 1).setFontWeight("bold");
		metrics.offset(0, 1, 3, 1).setHorizontalAlignment("right");
		sheet.getRange(4, 2).setNumberFormat(EURO);
		sheet.getRange(5, 2).setNumberFormat("0");
		sheet.getRange(6, 2).setNumberFormat(PCT);
		const top = 8;
		header(write(sheet, top, 1, [[cols.category, cols.total]]));
		if (event.categories.length > 0) write(sheet, 9, 1, event.categories.map((c) => [c.name, c.total / 100])).offset(0, 1, event.categories.length, 1).setNumberFormat(EURO).setHorizontalAlignment("right");
		detailSheet(sheet, event.detail, links, top + event.categories.length + 3);
		sheet.setColumnWidth(1, 240);
	}
	function pieChart(sheet, range, heading, row, column) {
		sheet.insertChart(sheet.newChart().setChartType(Charts.ChartType.PIE).addRange(range).setPosition(row, column, 0, 0).setOption("title", heading).setOption("colors", CHART_COLORS).setOption("pieSliceText", "percentage").setOption("legend", { position: "right" }).setOption("width", 620).setOption("height", 360).build());
	}
	function columnChart(sheet, range, heading, row, column, colors) {
		sheet.insertChart(sheet.newChart().setChartType(Charts.ChartType.COLUMN).addRange(range).setPosition(row, column, 0, 0).setOption("title", heading).setOption("colors", colors).setOption("legend", { position: "top" }).setOption("vAxis", { format: "#,##0 €" }).setOption("width", 620).setOption("height", 360).build());
	}
	function renderMonthly(spreadsheet, r, links) {
		var _max$amountCents, _spreadsheet$getSheet;
		const done = reset(spreadsheet);
		const s = reports.sheets;
		const max = r.max;
		summarySheet(spreadsheet.insertSheet(s.summary), fill(reports.monthlyTitle, { periodo: r.period.label }), [
			[reports.total, r.total / 100],
			[reports.count, r.count],
			[reports.average, euros(r.average)],
			[
				reports.max,
				euros((_max$amountCents = max === null || max === void 0 ? void 0 : max.amountCents) !== null && _max$amountCents !== void 0 ? _max$amountCents : null),
				max ? `${max.title} · ${max.date.slice(8, 10)}/${max.date.slice(5, 7)} · ${max.category}` : ""
			],
			...outOfTotalsMetric(r.outOfTotals)
		], [[fill(reports.vsPreviousMonth, { periodo: r.previous.label }), r.vsPrevious], [fill(reports.vsSameMonthLastYear, { periodo: r.lastYear.label }), r.vsLastYear]]);
		(_spreadsheet$getSheet = spreadsheet.getSheetByName(s.summary)) === null || _spreadsheet$getSheet === void 0 || _spreadsheet$getSheet.getRange(5, 2).setNumberFormat("0");
		const cat = spreadsheet.insertSheet(s.categories);
		header(write(cat, 1, 1, [[
			cols.category,
			cols.subcategory,
			cols.total,
			cols.budget,
			cols.budgetUsed,
			cols.vsPreviousMonth,
			fill(cols.vsSameMonthLastYear, { anno: r.lastYear.year })
		]]));
		cat.setFrozenRows(1);
		let row = 2;
		for (const c of r.categories) {
			write(cat, row, 1, [[
				c.name,
				"",
				c.total / 100,
				c.budget === null ? "—" : c.budget / 100,
				pct(c.budgetUsed),
				euros(c.diffPrevious),
				euros(c.diffLastYear)
			]]).setFontWeight("bold").setBackground(SOFT);
			if (c.budgetUsed !== null && c.budgetUsed > 1) cat.getRange(row, 5).setFontColor(DANGER);
			row += 1;
			if (c.subs.length > 0) {
				write(cat, row, 1, c.subs.map((sub) => [
					"",
					sub.name,
					sub.total / 100,
					"",
					"",
					euros(sub.diffPrevious),
					euros(sub.diffLastYear)
				]));
				row += c.subs.length;
			}
		}
		write(cat, row, 1, [[
			reports.totalRow,
			"",
			r.total / 100,
			"",
			"",
			euros(r.vsPrevious.diff),
			euros(r.vsLastYear.diff)
		]]).setFontWeight("bold").setBackground(CELADON);
		if (row > 1) {
			cat.getRange(2, 3, row - 1, 2).setNumberFormat(EURO);
			cat.getRange(2, 5, row - 1, 1).setNumberFormat(PCT);
			cat.getRange(2, 6, row - 1, 2).setNumberFormat(EURO_SIGNED);
			cat.getRange(2, 3, row - 1, 5).setHorizontalAlignment("right");
		}
		cat.setColumnWidth(1, 200);
		cat.setColumnWidth(2, 200);
		cat.setColumnWidths(3, 5, 125);
		detailSheet(spreadsheet.insertSheet(s.detail), r.detail, links);
		const charts = spreadsheet.insertSheet(s.charts);
		const withSpending = r.categories.filter((c) => c.total > 0);
		if (withSpending.length > 0) {
			const pieRange = write(charts, 1, 1, [[cols.category, cols.total], ...withSpending.map((c) => [c.name, c.total / 100])]);
			pieRange.offset(1, 1, withSpending.length, 1).setNumberFormat(EURO);
			header(pieRange.offset(0, 0, 1, 2));
			pieChart(charts, pieRange, reports.charts.byCategory, 1, 6);
		}
		const top = withSpending.length + 3;
		const base = (list, c) => {
			const diff = list === "previous" ? c.diffPrevious : c.diffLastYear;
			return diff === null ? "" : (c.total - diff) / 100;
		};
		const compareRange = write(charts, top, 1, [[
			cols.category,
			r.period.label,
			r.previous.label,
			r.lastYear.label
		], ...r.categories.map((c) => [
			c.name,
			c.total / 100,
			base("previous", c),
			base("lastYear", c)
		])]);
		header(compareRange.offset(0, 0, 1, 4));
		compareRange.offset(1, 1, r.categories.length, 3).setNumberFormat(EURO);
		columnChart(charts, compareRange, reports.charts.comparison, 20, 6, [
			CERULEAN,
			CELADON,
			GOLD
		]);
		charts.setColumnWidth(1, 180);
		charts.setColumnWidths(2, 3, 130);
		for (const event of r.events) eventSheet(spreadsheet, r, event, links);
		done();
		spreadsheet.setActiveSheet(spreadsheet.getSheetByName(s.summary));
	}
	function taxSheet(spreadsheet, r, links) {
		const sheet = spreadsheet.insertSheet(reports.sheets.tax);
		title(sheet, fill(reports.taxTitle, { anno: r.year }));
		const metrics = write(sheet, 4, 1, [
			[reports.taxTotal, r.tax.total / 100],
			[reports.count, r.tax.count],
			[reports.taxMissing, r.tax.missingReceipts]
		]);
		metrics.offset(0, 0, 3, 1).setFontWeight("bold");
		metrics.offset(0, 1, 3, 1).setHorizontalAlignment("right");
		sheet.getRange(4, 2).setNumberFormat(EURO);
		sheet.getRange(5, 2, 2, 1).setNumberFormat("0");
		if (r.tax.missingReceipts > 0) {
			sheet.getRange(6, 2).setFontColor(DANGER).setFontWeight("bold");
			sheet.getRange(6, 3).setValue(reports.taxMissingNote).setFontColor(DANGER);
		}
		if (r.tax.count === 0) sheet.getRange(8, 1).setValue(reports.taxEmpty);
		else {
			const top = 8;
			header(write(sheet, top, 1, [[
				cols.category,
				cols.total,
				reports.count
			]]));
			const n = r.tax.categories.length;
			const body = write(sheet, 9, 1, r.tax.categories.map((c) => [
				c.name,
				c.total / 100,
				c.count
			]));
			body.offset(0, 1, n, 1).setNumberFormat(EURO);
			body.offset(0, 1, n, 2).setHorizontalAlignment("right");
			detailSheet(sheet, r.tax.detail, links, top + n + 3);
		}
		sheet.setColumnWidth(1, 240);
	}
	/** Balances at 31 December, put aside, spent, estimated income ("n/d" where a year end is missing). */
	function bilancioSheet(spreadsheet, r) {
		var _result$savedShare;
		const b = r.bilancio;
		if (!b) return;
		const t = reports.bilancio;
		const sheet = spreadsheet.insertSheet(reports.sheets.bilancio);
		title(sheet, fill(t.title, { anno: r.year }));
		const result = b.result;
		const rows = [
			[fill(t.onAccounts, { anno: r.year - 1 }), euros(b.start)],
			[fill(t.onAccounts, { anno: r.year }), euros(b.end)],
			[fill(t.invested, { anno: r.year - 1 }), euros(b.investedStart)],
			[fill(t.invested, { anno: r.year }), euros(b.investedEnd)],
			[t.saved, result ? result.savedCents / 100 : NA],
			[t.spent, r.total / 100],
			[t.outOfTotals, r.outOfTotals.total / 100],
			[t.income, result ? result.incomeCents / 100 : NA],
			[t.savedShare, pct((_result$savedShare = result === null || result === void 0 ? void 0 : result.savedShare) !== null && _result$savedShare !== void 0 ? _result$savedShare : null)]
		];
		const range = write(sheet, 4, 1, rows);
		range.offset(0, 0, rows.length, 1).setFontWeight("bold");
		range.offset(0, 1, rows.length, 1).setHorizontalAlignment("right").setNumberFormat(EURO);
		range.offset(2, 0, 2, 2).setFontColor("#5A6480");
		range.offset(2, 0, 2, 1).setFontWeight("normal");
		range.offset(4, 1, 1, 1).setNumberFormat(EURO_SIGNED);
		range.offset(8, 1, 1, 1).setNumberFormat(PCT);
		range.offset(7, 0, 1, 2).setBackground(CELADON);
		const notes = [t.formula, t.scope];
		if (b.end === null) notes.push(fill(t.missingEnd, { anno: r.year }));
		else if (b.start === null) notes.push(fill(t.missingStart, {
			prima: r.year - 1,
			dopo: r.year + 1
		}));
		write(sheet, 4 + rows.length + 1, 1, notes.map((note) => [note])).setFontColor("#5A6480").setWrap(true);
		sheet.setColumnWidth(1, 420);
		sheet.setColumnWidth(2, 160);
		sheet.setHiddenGridlines(true);
	}
	function renderYearly(spreadsheet, r, links) {
		var _spreadsheet$getSheet2;
		const done = reset(spreadsheet);
		const s = reports.sheets;
		const months = reports.months;
		const monthCell = (m) => m ? [m.total / 100, months[m.month - 1]] : [NA, ""];
		summarySheet(spreadsheet.insertSheet(s.summary), fill(reports.yearlyTitle, { anno: r.year }), [
			[reports.yearTotal, r.total / 100],
			[reports.count, r.count],
			[reports.monthlyAverage, r.monthlyAverage / 100],
			[reports.maxMonth, ...monthCell(r.maxMonth)],
			[reports.minMonth, ...monthCell(r.minMonth)],
			...outOfTotalsMetric(r.outOfTotals)
		], [[fill(reports.vsPreviousYear, { anno: r.year - 1 }), r.vsPreviousYear]]);
		(_spreadsheet$getSheet2 = spreadsheet.getSheetByName(s.summary)) === null || _spreadsheet$getSheet2 === void 0 || _spreadsheet$getSheet2.getRange(5, 2).setNumberFormat("0");
		bilancioSheet(spreadsheet, r);
		const matrix = spreadsheet.insertSheet(s.matrix);
		const shortMonths = months.map((m) => m.slice(0, 3));
		header(write(matrix, 1, 1, [[
			cols.category,
			...shortMonths,
			cols.total
		]]));
		matrix.setFrozenRows(1);
		matrix.setFrozenColumns(1);
		const n = r.matrix.length;
		if (n > 0) {
			write(matrix, 2, 1, r.matrix.map((m) => [
				m.name,
				...m.months.map((v) => v / 100),
				m.total / 100
			]));
			matrix.getRange(2, 1, n, 1).setFontWeight("bold");
			matrix.setConditionalFormatRules([SpreadsheetApp.newConditionalFormatRule().setGradientMinpoint("#FFFFFF").setGradientMaxpoint(CELADON).setRanges([matrix.getRange(2, 2, n, 12)]).build()]);
		}
		write(matrix, n + 2, 1, [[
			reports.totalRow,
			...r.monthTotals.map((v) => v / 100),
			r.total / 100
		]]).setFontWeight("bold").setBackground(CELADON);
		matrix.getRange(2, 14, n + 1, 1).setFontWeight("bold").setBackground(SOFT);
		matrix.getRange(2, 2, n + 1, 13).setNumberFormat(EURO);
		matrix.setColumnWidth(1, 200);
		matrix.setColumnWidths(2, 13, 105);
		const cat = spreadsheet.insertSheet(s.categories);
		header(write(cat, 1, 1, [[
			cols.category,
			cols.total,
			cols.budgetYear,
			cols.budgetUsed,
			fill(cols.vsPreviousYear, { anno: r.year - 1 }),
			cols.vsPreviousYearPct
		]]));
		cat.setFrozenRows(1);
		if (r.categories.length > 0) {
			const body = write(cat, 2, 1, r.categories.map((c) => [
				c.name,
				c.total / 100,
				c.budgetYear === null ? "—" : c.budgetYear / 100,
				pct(c.budgetUsed),
				euros(c.vsPreviousYear.diff),
				pct(c.vsPreviousYear.pct)
			]));
			body.offset(0, 1, r.categories.length, 2).setNumberFormat(EURO);
			body.offset(0, 3, r.categories.length, 1).setNumberFormat(PCT);
			body.offset(0, 4, r.categories.length, 1).setNumberFormat(EURO_SIGNED);
			body.offset(0, 5, r.categories.length, 1).setNumberFormat(PCT_SIGNED);
			body.offset(0, 1, r.categories.length, 5).setHorizontalAlignment("right");
			r.categories.forEach((c, i) => {
				if (c.budgetUsed !== null && c.budgetUsed > 1) cat.getRange(i + 2, 4).setFontColor(DANGER);
			});
		}
		cat.setColumnWidth(1, 200);
		cat.setColumnWidths(2, 5, 130);
		detailSheet(spreadsheet.insertSheet(s.detail), r.detail, links);
		taxSheet(spreadsheet, r, links);
		const charts = spreadsheet.insertSheet(s.charts);
		const trend = write(charts, 1, 1, [[cols.month, cols.total], ...r.monthTotals.map((v, i) => [months[i], v / 100])]);
		header(trend.offset(0, 0, 1, 2));
		trend.offset(1, 1, 12, 1).setNumberFormat(EURO);
		columnChart(charts, trend, reports.charts.trend, 1, 5, [CERULEAN]);
		const withSpending = r.matrix.filter((m) => m.total > 0);
		if (withSpending.length > 0) {
			const pieRange = write(charts, 16, 1, [[cols.category, cols.total], ...withSpending.map((m) => [m.name, m.total / 100])]);
			header(pieRange.offset(0, 0, 1, 2));
			pieRange.offset(1, 1, withSpending.length, 1).setNumberFormat(EURO);
			pieChart(charts, pieRange, reports.charts.byCategory, 20, 5);
		}
		charts.setColumnWidth(1, 180);
		charts.setColumnWidth(2, 130);
		done();
		spreadsheet.setActiveSheet(spreadsheet.getSheetByName(s.summary));
	}
	// apps-script/src/main.ts
	/** The current house's status document, read by the app (Altro › Report). */
	function meta() {
		return `${household()}/meta/reports`;
	}
	/**
	* The houses opened in the app (households/{id}), the owner's first: the one
	* of the account running the script or, if it isn't in any, "casa".
	*/
	function listHouses(fs, runner) {
		var _ref, _houses$find;
		const houses = fs.list("households").map((doc) => ({
			id: doc.id,
			emails: fs.list(`households/${doc.id}/members`).map((m) => {
				var _m$data$email;
				return String((_m$data$email = m.data.email) !== null && _m$data$email !== void 0 ? _m$data$email : "").toLowerCase();
			})
		}));
		if (houses.length === 0) throw new Error(reports.noHouses);
		const owner = (_ref = (_houses$find = houses.find((h) => h.emails.includes(runner.toLowerCase()))) !== null && _houses$find !== void 0 ? _houses$find : houses.find((h) => h.id === "casa")) !== null && _ref !== void 0 ? _ref : houses[0];
		return [owner, ...houses.filter((h) => h !== owner)].map((h) => ({
			...h,
			owner: h === owner
		}));
	}
	/**
	* Runs a task once per house, in the house's own data and Drive folder.
	* Returns what each house's task returned.
	*/
	function eachHouse(task) {
		const results = [];
		for (const house of listHouses(firestore(), myEmail())) {
			setHousehold(house);
			results.push(task());
		}
		return results;
	}
	/** The name of a job in logs and emails ("report mensile (amici)"). */
	function jobName(job) {
		const lavoro = reports.jobs[job];
		return currentHouse().owner ? lavoro : fill(reports.jobOfHouse, {
			lavoro,
			casa: currentHouse().id
		});
	}
	function now() {
		return new Timestamp((/* @__PURE__ */ new Date()).toISOString());
	}
	function lookup(fs) {
		return {
			categories: fs.list(`${household()}/categories`).map(toCategory),
			members: fs.list(`${household()}/members`).map(toMember),
			events: fs.list(`${household()}/events`).map(toEvent)
		};
	}
	function expensesBetween(fs, from, to) {
		return fs.rangeQuery(household(), "expenses", "date", from, to).map(toExpense);
	}
	/**
	* Who occurrences look "inserted by": the member whose account runs the
	* script, or (in another house) the house's first member.
	*/
	function scriptAuthor(fs) {
		var _ref2, _me$id, _members$;
		const email = myEmail().toLowerCase();
		const members = fs.list(`${household()}/members`);
		const me = members.find((m) => {
			var _m$data$email2;
			return String((_m$data$email2 = m.data.email) !== null && _m$data$email2 !== void 0 ? _m$data$email2 : "").toLowerCase() === email;
		});
		return (_ref2 = (_me$id = me === null || me === void 0 ? void 0 : me.id) !== null && _me$id !== void 0 ? _me$id : (_members$ = members[0]) === null || _members$ === void 0 ? void 0 : _members$.id) !== null && _ref2 !== void 0 ? _ref2 : "apps-script";
	}
	/** Runs a job; on failure records it in meta/reports and emails the owner. */
	function run(job, work) {
		const fs = firestore();
		try {
			var _fs$get;
			const result = work(fs);
			const lastError = (_fs$get = fs.get(meta())) === null || _fs$get === void 0 ? void 0 : _fs$get.data.lastError;
			fs.merge(meta(), {
				...(lastError === null || lastError === void 0 ? void 0 : lastError.job) === job ? { lastError: null } : {},
				canBackup: true,
				scriptVersion: scriptVersion(),
				updatedAt: now()
			});
			return result;
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			console.error(`${currentHouse().id}: ${job} failed`, error);
			try {
				fs.merge(meta(), {
					lastError: {
						job,
						message: message.slice(0, 1e3),
						at: now()
					},
					updatedAt: now()
				});
			} catch (metaError) {
				console.error("Could not record the error", metaError);
			}
			const lavoro = jobName(job);
			MailApp.sendEmail(myEmail(), fill(reports.errorSubject, { lavoro }), fill(reports.errorBody, {
				lavoro,
				errore: message
			}));
			return;
		}
	}
	function generateToday(fs) {
		const result = generateOccurrences(fs, todayRome(), scriptAuthor(fs));
		fs.merge(meta(), { recurring: {
			ranAt: now(),
			confirmed: result.confirmed,
			pending: result.pending
		} });
		console.log(`${currentHouse().id} – occorrenze create: ${result.confirmed} confermate, ${result.pending} da confermare`);
		return result;
	}
	/** Receipt links for detail rows spanning several months. */
	function receiptLinks(rows) {
		const links = /* @__PURE__ */ new Map();
		const byMonth = /* @__PURE__ */ new Map();
		for (const row of rows) {
			var _byMonth$get;
			const key = row.date.slice(0, 7);
			byMonth.set(key, [...(_byMonth$get = byMonth.get(key)) !== null && _byMonth$get !== void 0 ? _byMonth$get : [], row]);
		}
		for (const [key, list] of byMonth) for (const [id, url] of copyReceipts(list, Number(key.slice(0, 4)), Number(key.slice(5, 7)))) links.set(id, url);
		return links;
	}
	function monthly(fs, year, month) {
		const period = monthPeriod(year, month);
		const prev = previousMonth(year, month);
		const previous = monthPeriod(prev.year, prev.month);
		const lastYear = monthPeriod(year - 1, month);
		const report = monthlyReport({
			year,
			month,
			current: expensesBetween(fs, period.from, period.to),
			previous: expensesBetween(fs, previous.from, previous.to),
			lastYear: expensesBetween(fs, lastYear.from, lastYear.to)
		}, lookup(fs));
		const links = copyReceipts(report.detail, year, month);
		const spreadsheet = spreadsheetIn(yearFolder(year), monthlyFileName(year, month));
		renderMonthly(spreadsheet, report, links);
		const data = {
			monthly: {
				period: `${year}-${String(month).padStart(2, "0")}`,
				label: period.label,
				url: spreadsheet.getUrl(),
				generatedAt: now(),
				expenses: report.count,
				receipts: links.size
			},
			folderUrl: rootFolder().getUrl()
		};
		fs.merge(meta(), data);
		console.log(`${currentHouse().id} – report ${period.label}: ${spreadsheet.getUrl()}`);
		return spreadsheet.getUrl();
	}
	/**
	* Balances at 31 December of the year before and of the year (Altro ›
	* Bilancio), and a stamp of their versions: when it changes, the yearly
	* report is out of date (see refreshBilancio).
	*/
	function yearBalances(fs, year) {
		var _start$updateTime, _end$updateTime;
		const [start, end] = fs.batchGet([`${household()}/balances/${year - 1}`, `${household()}/balances/${year}`]);
		return {
			start: start ? toBalances(start) : null,
			end: end ? toBalances(end) : null,
			stamp: `${(_start$updateTime = start === null || start === void 0 ? void 0 : start.updateTime) !== null && _start$updateTime !== void 0 ? _start$updateTime : "-"}|${(_end$updateTime = end === null || end === void 0 ? void 0 : end.updateTime) !== null && _end$updateTime !== void 0 ? _end$updateTime : "-"}`
		};
	}
	function lastYear() {
		return Number(todayRome().slice(0, 4)) - 1;
	}
	function yearly(fs, year) {
		const balances = yearBalances(fs, year);
		const report = yearlyReport(year, expensesBetween(fs, `${year}-01-01`, `${year}-12-31`), expensesBetween(fs, `${year - 1}-01-01`, `${year - 1}-12-31`), lookup(fs), balances);
		const links = receiptLinks(report.detail);
		const spreadsheet = spreadsheetIn(yearFolder(year), yearlyFileName(year));
		renderYearly(spreadsheet, report, links);
		fs.merge(meta(), {
			yearly: {
				period: String(year),
				label: String(year),
				url: spreadsheet.getUrl(),
				generatedAt: now(),
				expenses: report.count,
				receipts: links.size
			},
			folderUrl: rootFolder().getUrl(),
			...year === lastYear() ? { bilancio: {
				year,
				stamp: balances.stamp
			} } : {}
		});
		console.log(`${currentHouse().id} – report annuale ${year}: ${spreadsheet.getUrl()}`);
		return spreadsheet.getUrl();
	}
	/** The weekly copy on Drive, for the houses that asked for it (Altro › Backup e ripristino). */
	function backup(fs, force) {
		const today = todayRome();
		if (!wantsBackup(fs, household(), today, force)) return "";
		const content = backupContent(fs, household(), /* @__PURE__ */ new Date());
		const url = saveBackup(backupFolder(), today, content);
		fs.merge(meta(), {
			backup: {
				at: now(),
				day: today,
				url,
				expenses: content.expenses
			},
			folderUrl: rootFolder().getUrl()
		});
		console.log(`${currentHouse().id} – backup di ${content.expenses} spese: ${url}`);
		return url;
	}
	function lastMonth() {
		const today = todayRome();
		return previousMonth(Number(today.slice(0, 4)), Number(today.slice(5, 7)));
	}
	/**
	* The balances at 31 December are often written down after the yearly report
	* (built on 1 January): when last year's or the year before's change, the
	* report is rebuilt (same file). Only after the report exists.
	*/
	function refreshBilancio(fs) {
		var _fs$get2;
		const year = lastYear();
		if (year < 2026) return;
		const seen = (_fs$get2 = fs.get(meta())) === null || _fs$get2 === void 0 ? void 0 : _fs$get2.data.bilancio;
		if (!seen || seen.year !== year) return;
		if (seen.stamp === yearBalances(fs, year).stamp) return;
		console.log(`Saldi di fine anno cambiati: rifaccio il report annuale ${year}`);
		yearly(fs, year);
	}
	/** Every day at dawn, for every house: occurrences of recurring expenses due by today, then last year's report if its balances changed, then the weekly backup. */
	function dailyJob() {
		eachHouse(() => {
			run("daily", generateToday);
			run("yearly", refreshBilancio);
			run("backup", (fs) => backup(fs, false));
		});
	}
	/** On the 1st of every month, for every house: last month's report (and on 1 January last year's too). */
	function monthlyJob() {
		const { year, month } = lastMonth();
		eachHouse(() => {
			run("daily", generateToday);
			run("monthly", (fs) => monthly(fs, year, month));
			if (month === 12) run("yearly", (fs) => yearly(fs, year));
		});
	}
	/**
	* A report run by hand, for every house: one failing house doesn't stop
	* the others, then the run fails (the error is in the log and the email).
	* Returns the links of the reports built.
	*/
	function byHand(job, work) {
		const urls = eachHouse(() => run(job, work));
		if (urls.some((url) => url === void 0)) throw new Error(reports.byHandFailed);
		return urls.join("\n");
	}
	/** Builds (or rebuilds) a month's report for every house. Without arguments: last month. */
	function runMonthlyReport(year, month) {
		const target = year && month ? {
			year,
			month
		} : lastMonth();
		return byHand("monthly", (fs) => monthly(fs, target.year, target.month));
	}
	/** Builds (or rebuilds) a year's report for every house. Without arguments: last year. */
	function runYearlyReport(year) {
		const target = year !== null && year !== void 0 ? year : Number(todayRome().slice(0, 4)) - 1;
		return byHand("yearly", (fs) => yearly(fs, target));
	}
	/**
	* For the editor (where functions run without arguments): rebuilds the
	* period written in the script property PERIODO_DA_RECUPERARE, "2026-03"
	* for a month or "2026" for a year.
	*/
	function recuperaReport() {
		var _PropertiesService$ge;
		const value = ((_PropertiesService$ge = PropertiesService.getScriptProperties().getProperty("PERIODO_DA_RECUPERARE")) !== null && _PropertiesService$ge !== void 0 ? _PropertiesService$ge : "").trim();
		const monthMatch = value.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
		if (monthMatch) return runMonthlyReport(Number(monthMatch[1]), Number(monthMatch[2]));
		if (/^\d{4}$/.test(value)) return runYearlyReport(Number(value));
		throw new Error("Imposta la proprietà PERIODO_DA_RECUPERARE a \"AAAA-MM\" (un mese) o \"AAAA\" (un anno).");
	}
	/** A backup right now, without waiting a week: only for the houses that chose Drive. */
	function eseguiBackup() {
		const urls = byHand("backup", (fs) => backup(fs, true));
		if (!urls.trim()) console.log(reports.noBackupWanted);
		return urls;
	}
	/** Run once: installs (again) the scheduled triggers. */
	function installaTrigger() {
		for (const trigger of ScriptApp.getProjectTriggers()) ScriptApp.deleteTrigger(trigger);
		ScriptApp.newTrigger("dailyJob").timeBased().everyDays(1).atHour(5).inTimezone("Europe/Rome").create();
		ScriptApp.newTrigger("monthlyJob").timeBased().onMonthDay(1).atHour(3).inTimezone("Europe/Rome").create();
		console.log("Trigger installati: ogni giorno alle 5 (ricorrenti e backup), il 1° del mese alle 3 (report).");
	}
	/** Checks the access to Firestore, Storage and Drive for every house, and writes what it finds to the log. */
	function verificaAccesso() {
		console.log(`Chi esegue lo script: ${myEmail()}`);
		eachHouse(() => checkHouse(firestore()));
	}
	function checkHouse(fs) {
		const house = currentHouse().id;
		const data = lookup(fs);
		console.log(`${house} – Firestore OK: ${data.categories.length} categorie, ${data.members.length} persone`);
		const today = todayRome();
		const recent = expensesBetween(fs, `${today.slice(0, 7)}-01`, today);
		console.log(`${house} – spese di questo mese: ${recent.length}`);
		console.log(`${house} – ricorrenti inserite a nome di: ${scriptAuthor(fs)}`);
		const withReceipt = recent.find((e) => e.receipt);
		if (withReceipt === null || withReceipt === void 0 ? void 0 : withReceipt.receipt) {
			var _links$get;
			const links = copyReceipts([{
				id: withReceipt.id,
				date: withReceipt.date,
				title: withReceipt.title || "scontrino",
				amountCents: 0,
				category: "",
				subcategory: "",
				note: "",
				author: "",
				recurring: false,
				event: "",
				receiptPath: withReceipt.receipt.path,
				outOfTotals: false
			}], Number(withReceipt.date.slice(0, 4)), Number(withReceipt.date.slice(5, 7)));
			console.log(`${house} – Storage OK: scontrino copiato su Drive ${(_links$get = links.get(withReceipt.id)) !== null && _links$get !== void 0 ? _links$get : "(file non trovato su Storage)"}`);
		} else console.log(`${house} – nessuno scontrino questo mese: Storage non provato.`);
		console.log(`${house} – Drive OK: ${rootFolder().getUrl()}`);
		fs.merge(meta(), {
			folderUrl: rootFolder().getUrl(),
			canBackup: true,
			scriptVersion: scriptVersion(),
			updatedAt: now()
		});
	}
	exports.dailyJob = dailyJob;
	exports.eseguiBackup = eseguiBackup;
	exports.installaTrigger = installaTrigger;
	exports.listHouses = listHouses;
	exports.monthlyJob = monthlyJob;
	exports.recuperaReport = recuperaReport;
	exports.runMonthlyReport = runMonthlyReport;
	exports.runYearlyReport = runYearlyReport;
	exports.verificaAccesso = verificaAccesso;
	return exports;
})({});

// ---- Functions for the editor's "Run" menu and the triggers ----
function dailyJob() { return SoSsoldi.dailyJob.apply(null, arguments) }
function monthlyJob() { return SoSsoldi.monthlyJob.apply(null, arguments) }
function runMonthlyReport() { return SoSsoldi.runMonthlyReport.apply(null, arguments) }
function runYearlyReport() { return SoSsoldi.runYearlyReport.apply(null, arguments) }
function recuperaReport() { return SoSsoldi.recuperaReport.apply(null, arguments) }
function eseguiBackup() { return SoSsoldi.eseguiBackup.apply(null, arguments) }
function installaTrigger() { return SoSsoldi.installaTrigger.apply(null, arguments) }
function verificaAccesso() { return SoSsoldi.verificaAccesso.apply(null, arguments) }
