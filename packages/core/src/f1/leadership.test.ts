import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyUniverse } from "../universe/apply.ts";
import { dataFile } from "../test-data.ts";
import { hydrate, indexData } from "./dataset.ts";
import { lapAtFraction, leadershipTimeline } from "./leadership.ts";
import { raceView } from "./views.ts";

const db = indexData(hydrate(JSON.parse(readFileSync(dataFile, "utf8"))));

test("every race timeline reproduces the original lap leaders in chronological order", () => {
	for (const [id, spans] of db.lapLeaders!) {
		const race = db.raceById.get(id)!;
		const view = raceView(db, race.year, race.round)!;
		const { drivers, runs, laps } = leadershipTimeline(view.lapsLed!);
		assert.deepEqual(runs.map(({ leader, from, to }) => [leader.driver.id, from, to]), spans);
		assert.equal(new Set(drivers.map((d) => d.colour)).size, drivers.length);
		assert.equal(runs.reduce((sum, run) => sum + run.length, 0), laps);
	}
});

test("lap selection clamps at the edges and includes a one-lap final lead", () => {
	const view = raceView(db, 2021, 22)!;
	const { runs, laps } = leadershipTimeline(view.lapsLed!);
	assert.equal(lapAtFraction(-0.01, laps), 1);
	assert.equal(lapAtFraction(0, laps), 1);
	assert.equal(lapAtFraction(56.5 / laps, laps), 57);
	assert.equal(lapAtFraction(57.5 / laps, laps), 58);
	assert.equal(lapAtFraction(1, laps), 58);
	assert.equal(runs.at(-1)?.length, 1);
	assert.equal(runs.at(-1)?.leader.driver.id, "max-verstappen");
	assert.equal(runs[0].leader, runs.at(-2)?.leader);
});

test("leadership is available without a position chart and absent for changed results", () => {
	const view = raceView(db, 1950, 1)!;
	assert.ok(view.lapsLed?.length);
	assert.equal(view.lapData, null);
	const order = db.resultsByRace.get(view.raceId)!.filter((r) => r.position != null).map((r) => r.driverId);
	[order[0], order[1]] = [order[1], order[0]];
	const edited = applyUniverse(db, {
		id: "leadership", updatedAt: 1,
		changes: [{ id: "swap", kind: "race-edit", raceId: view.raceId, order, retired: [] }],
	});
	assert.equal(raceView(edited, 1950, 1, db)?.lapsLed, null);
});
