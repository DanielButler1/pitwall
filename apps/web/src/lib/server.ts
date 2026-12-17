import { env } from "cloudflare:workers";
import { entityCard, type CardKind } from "@pitwall/core/f1/cards";
import { hydrate, indexData, type Db } from "@pitwall/core/f1/dataset";
import { describeEntity } from "@pitwall/core/f1/describe";
import type { RaceLapFile } from "@pitwall/core/f1/laps";
import { factIndex, unpackFacts, type FactIndex, type PackedFacts } from "@pitwall/core/f1/race-facts";

export async function asset(path: string) {
	const response = await env.ASSETS.fetch(new Request("https://assets.invalid" + path));
	if (!response.ok) throw new Error("Asset unavailable: " + path);
	return response;
}

let db: Db | undefined;
let index: FactIndex | undefined;

// Cache only resolved data. In-flight I/O belongs to the current Worker request.
export async function loadDataset() {
	if (db) return;
	const [data, facts] = await Promise.all(["/data/f1.json", "/data/facts.json"].map(async (path) => (await asset(path)).json()));
	const next = indexData(hydrate(data));
	index = unpackFacts(next, facts as PackedFacts) ?? factIndex(next);
	db = next;
}

export function getDb(): Db {
	if (!db) throw new Error("Dataset not loaded");
	return db;
}

export function getFactIndex(): FactIndex {
	if (!index) throw new Error("Facts not loaded");
	return index;
}

export async function getRaceLaps(raceId: number): Promise<RaceLapFile | null> {
	const response = await env.ASSETS.fetch(new Request("https://assets.invalid/data/laps/" + Math.trunc(raceId) + ".json"));
	if (response.status === 404) return null;
	if (!response.ok) throw new Error("Lap data unavailable");
	return response.json();
}

/** A page's meta description from its entity's card, or undefined (the site-wide one) when there is none. */
export function describe(kind: CardKind, id: string): string | undefined {
	const card = entityCard(getDb(), kind, id);
	return card ? describeEntity(card) : undefined;
}
