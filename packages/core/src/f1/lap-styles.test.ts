import assert from "node:assert/strict";
import { test } from "node:test";
import { bandLabelPositions, lapStyles, teamColour, toggleDriver } from "./lap-styles.ts";

const entry = (id: string, number: string | null, team = "ferrari") => ({
	driver: { id, name: id, country: null, countryName: null },
	team: { id: team, name: team, country: null },
	number,
});

test("teammates share colour and keep their line pattern across race and sprint results", () => {
	const a = entry("leclerc", "16");
	const b = entry("hamilton", "44");
	const c = entry("norris", "1", "mclaren");
	const styles = lapStyles(2026, [b, c, a, a, b]);
	assert.deepEqual(styles, lapStyles(2026, [a, b, c]));
	assert.equal(styles.get(a.driver.id)?.colour, styles.get(b.driver.id)?.colour);
	assert.notEqual(styles.get(c.driver.id)?.colour, styles.get(b.driver.id)?.colour);
	assert.equal(styles.get(a.driver.id)?.dash, undefined);
	assert.ok(styles.get(b.driver.id)?.dash);
});

test("season colours follow livery changes", () => {
	assert.notEqual(teamColour("mclaren", 2008), teamColour("mclaren", 2026));
	assert.equal(teamColour("alpine", 2024), "#FF87BC");
	assert.equal(teamColour("alpine", 2025), "#0093CC");
});

test("selecting the whole field keeps earlier drivers, then toggles just one", () => {
	const ids = Array.from({ length: 26 }, (_, i) => String(i));
	const selected = ids.reduce(toggleDriver, [] as string[]);
	assert.deepEqual(selected, ids);
	assert.deepEqual(toggleDriver(selected, "0"), ids.slice(1));
	assert.deepEqual(selected, ids);
});

test("safety car labels stay inside the plot and separate adjacent or coincident periods", () => {
	assert.deepEqual(bandLabelPositions([], 300), []);
	assert.deepEqual(bandLabelPositions([2, 3, 150, 298, 298], 300), [15, 45, 150, 255, 285]);
});
