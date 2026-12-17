import initSqlJs, { type Database } from "sql.js";
import wasm from "sql.js/dist/sql-wasm-browser.wasm?module";
import { asset } from "../server";

let database: Database | undefined;

async function connection() {
	if (database) return database;
	const response = await asset("/data/pitwall.sqlite.gz");
	const bytes = await new Response(response.body!.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
	const SQL = await initSqlJs({
		instantiateWasm(imports: WebAssembly.Imports, ready: (instance: WebAssembly.Instance) => void) {
			const instance = new WebAssembly.Instance(wasm, imports);
			ready(instance);
			return instance.exports;
		},
	});
	const db = new SQL.Database(new Uint8Array(bytes));
	db.run("PRAGMA query_only=ON");
	database = db;
	return db;
}

export async function describeSchema() {
	const db = await connection();
	return db
		.exec("SELECT sql FROM sqlite_master WHERE type IN ('table','view') AND sql IS NOT NULL ORDER BY rowid")[0]
		.values.map(([sql]) => sql + ";")
		.join("\n\n");
}

const MAX_ROWS = 500;

export type SqlResult = { columns: string[]; rows: unknown[][]; rowCount: number; truncated: boolean };

/** Runs one read-only statement and returns at most maxRows rows. */
export async function runSql(sql: string, maxRows = 200): Promise<SqlResult> {
	const text = sql.trim().replace(/;\s*$/, "");
	if (!/^(select|with|values|explain)\b/i.test(text)) throw new Error("Only SELECT (or WITH ... SELECT) queries are allowed.");
	if (/\b(attach|detach|pragma|load_extension)\b/i.test(text))
		throw new Error("ATTACH, DETACH, PRAGMA and load_extension are not allowed.");
	if (text.includes(";")) throw new Error("Send one statement at a time.");
	const limit = Math.max(1, Math.min(MAX_ROWS, Math.trunc(maxRows)));
	const stmt = (await connection()).prepare(text);
	try {
		const columns = stmt.getColumnNames();
		const rows: unknown[][] = [];
		while (rows.length < limit && stmt.step()) rows.push(stmt.get());
		return { columns, rows, rowCount: rows.length, truncated: rows.length === limit && stmt.step() };
	} finally {
		stmt.free();
	}
}
