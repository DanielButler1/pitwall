import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hydrate, indexData } from "../f1/dataset.ts";
import { carFor, deriveRatings, dnfAt, skillAt } from "../sim/ratings.ts";
import {
	addBlocker,
	teamAddBlocker,
	bestScore,
	buildFantasyData,
	dailyChallenge,
	DNF,
	DRIVER_PRICE,
	TEAM_PRICE,
	driverIneligible,
	driverScore,
	EMPTY_TEAM,
	FASTEST,
	FREE_PLAY,
	makePool,
	ofBest,
	packFantasy,
	percentile,
	POLE,
	randomTeamScores,
	rating,
	SCORING,
	scoringFor,
	TWISTS,
	scoreDriverRace,
	scoreTeam,
	scoreTeamRace,
	simulateDream,
	DREAM_DEFAULTS,
	TEAMMATE,
	teamCost,
	teamIneligible,
	teamIssues,
	TOP_CAR,
	unpackFantasy,
	type Constraint,
	type Rules,
	type Team,
} from "./fantasy.ts";
import { dataFile } from "../test-data.ts";

const db = indexData(hydrate(JSON.parse(readFileSync(dataFile, "utf8"))));
const R = deriveRatings(db);
const data = buildFantasyData(db, (d, t, y) => ({ skill: skillAt(R, db, d, y), car: carFor(R, t, d, y), dnf: dnfAt(R, t, y) }));
const pool = makePool(data);
const ds = (id: string) => pool.ds.get(id)!;
/** Two months of daily challenges. */
const DAYS = Array.from({ length: 60 }, (_, i) => dailyChallenge(data, new Date(Date.UTC(2026, 9, 1 + i)).toISOString().slice(0, 10)));

test("race scoring applies one table to every era", () => {
	// win from pole with fastest lap, best car of the team, from P1: 25 + 5 + 3 + 3
	assert.equal(scoreDriverRace([1, 1, 1, POLE | FASTEST | TEAMMATE | TOP_CAR]).total, 36);
	// P5 from P22: 10 + 5 gained (capped)
	assert.equal(scoreDriverRace([1, 5, 22, TEAMMATE]).total, 15);
	// P10 from P2: 1 - 5 (loss capped)
	assert.equal(scoreDriverRace([1, 10, 2, 0]).total, -4);
	assert.equal(scoreDriverRace([1, DNF, 3, 0]).total, -10);
	assert.equal(scoreTeamRace([1, 1, 2, POLE]).total, 25 + 18 + 5);
	assert.equal(scoreTeamRace([1, 3, DNF, 0]).total, 15 - 10);
});

test("a twist changes one part of the points table", () => {
	assert.equal(scoreDriverRace([1, 1, 1, POLE], scoringFor({ twist: "qualifying" })).total, 25 + 15);
	assert.equal(scoreDriverRace([1, DNF, 3, 0], scoringFor({ twist: "reliability" })).total, -25);
	assert.equal(scoreDriverRace([1, 1, 4, 0], scoringFor({ twist: "winners" })).total, 25 + 15 + 3);
	assert.equal(scoringFor({}), SCORING);
	assert.equal(scoringFor({ twist: "captain" }), scoringFor({ twist: "captain" }), "one table per twist, so scores memoise");
	for (const t of TWISTS) assert.notDeepEqual(scoringFor({ twist: t.id }), SCORING, t.id);
});

test("seasons are normalised per race, so dominant seasons of every era score alike", () => {
	const ascari = driverScore(data, ds("alberto-ascari@1952"));
	const max = driverScore(data, ds("max-verstappen@2023"));
	assert.equal(ascari.rounds, 7, "the Indianapolis 500 is not a scored round");
	assert.ok(max.rounds >= 22);
	assert.ok(Math.abs(ascari.total - max.total) < 150, `${ascari.total} vs ${max.total}`);
	assert.ok(ascari.total > 450 && max.total > 450);
});

test("prices follow the season's standing, across eras", () => {
	for (const s of data.ds) assert.ok(s.p >= DRIVER_PRICE.min && s.p <= DRIVER_PRICE.max && (s.p * 2) % 1 === 0, s.id);
	for (const id of ["alberto-ascari@1952", "jim-clark@1963", "max-verstappen@2023"]) assert.ok(ds(id).p >= 30, `${id} ${ds(id).p}`);
	assert.ok(ds("sergio-perez@2023").p < ds("max-verstappen@2023").p);
	assert.ok(ds("logan-sargeant@2023").p <= 6);
	assert.ok(pool.cs.get("red-bull@2023")!.p >= 25);
	// reliable midfield finishers score well, so they're no longer at the minimum price
	assert.ok(ds("jean-alesi@2001").p >= 7, `${ds("jean-alesi@2001").p}`);
	// a team thrown out of the standings is priced on its drivers' points
	assert.ok(pool.cs.get("mclaren@2007")!.p >= pool.cs.get("ferrari@2007")!.p - 5, `${pool.cs.get("mclaren@2007")!.p}`);
	// one season per driver per year, completed seasons only
	assert.equal(new Set(data.ds.map((s) => s.id)).size, data.ds.length);
	assert.ok(data.to < 2026 || !db.racesByYear.get(data.to)!.some((r) => !db.resultsByRace.has(r.id)));
});

test("the packed file round-trips", () => {
	const file = JSON.parse(JSON.stringify(packFantasy(data)));
	assert.deepEqual(unpackFantasy(file), data);
});

test("team rules: budget, one season per driver, constraints", () => {
	const team: Team = { drivers: ["max-verstappen@2023", "jim-clark@1963", "sergio-perez@2023"], constructor: null, captain: null };
	assert.match(addBlocker(pool, team, FREE_PLAY, ds("ayrton-senna@1988")) ?? "", /budget/);
	assert.match(addBlocker(pool, team, FREE_PLAY, ds("max-verstappen@2022")) ?? "", /Already/);
	const decades = { ...FREE_PLAY, constraints: [{ kind: "decades" as const }] };
	assert.match(addBlocker(pool, { ...EMPTY_TEAM, drivers: ["jim-clark@1963"] }, decades, ds("graham-hill@1962")) ?? "", /1960s/);
	const seventies = { ...FREE_PLAY, constraints: [{ kind: "years" as const, from: 1970, to: 1979 }] };
	assert.ok(addBlocker(pool, EMPTY_TEAM, seventies, ds("max-verstappen@2023")));
	assert.deepEqual(teamIssues(pool, team, FREE_PLAY), ["Pick 2 more drivers", "Pick a constructor"]);
});

test("team score: drivers, captain ×1.5, constructor", () => {
	const team: Team = { drivers: ["max-verstappen@2023", "logan-sargeant@2023"], constructor: "red-bull@2023", captain: "max-verstappen@2023" };
	const res = scoreTeam(pool, team);
	const max = driverScore(data, ds("max-verstappen@2023")).total;
	assert.equal(res.drivers[0].points, Math.round(max * 1.5));
	assert.equal(res.constructor!.points, res.constructor!.score.total);
	assert.equal(res.total, res.drivers.reduce((a, d) => a + d.points, 0) + res.constructor!.points);
	// twists that multiply
	const twisted = scoreTeam(pool, team, scoringFor({ twist: "captain" }));
	assert.equal(twisted.drivers[0].points, Math.round(max * 2.5));
	assert.equal(scoreTeam(pool, team, scoringFor({ twist: "team" })).constructor!.points, Math.round(res.constructor!.score.total * 1.5));
});

test("random benchmark is deterministic and gives sensible percentiles", () => {
	const a = randomTeamScores(pool, FREE_PLAY, 7, 400);
	assert.deepEqual(a, randomTeamScores(pool, FREE_PLAY, 7, 400));
	assert.equal(a.length, 400);
	assert.equal(percentile(a, -1e9), 0);
	assert.equal(percentile(a, 1e9), 100);
	assert.ok(percentile(a, a[200]) > 40 && percentile(a, a[200]) < 60);
	// every daily challenge has valid random teams
	for (const c of DAYS) assert.ok(randomTeamScores(pool, c.rules, 1, 30).length === 30, c.id);
});

/** Every valid line-up of a small rule set, scored with each possible captain and the best constructor it can afford. */
function bruteBest(rules: Rules): number {
	const eligible = data.ds.filter((s) => !driverIneligible(s, rules));
	const teams = data.cs
		.filter((s) => !teamIneligible(s, rules))
		.map((s) => ({ s, v: scoreTeam(pool, { ...EMPTY_TEAM, constructor: s.id }, scoringFor(rules)).total }))
		.sort((a, b) => a.s.p - b.s.p);
	const cheapest = teams[0].s.id;
	let top = 0;
	const pick: string[] = [];
	const go = (from: number) => {
		if (pick.length === rules.drivers) {
			const team = { drivers: [...pick], constructor: cheapest, captain: null };
			if (teamIssues(pool, team, rules).length) return;
			const left = rules.budget - teamCost(pool, { ...team, constructor: null });
			const constructor = teams.filter((c) => c.s.p <= left).reduce((a, c) => (c.v > a.v ? c : a));
			for (const captain of pick) top = Math.max(top, scoreTeam(pool, { ...team, constructor: constructor.s.id, captain }, scoringFor(rules)).total);
			return;
		}
		for (let i = from; i < eligible.length; i++) {
			pick.push(eligible[i].id);
			go(i + 1);
			pick.pop();
		}
	};
	go(0);
	return top;
}

test("best score is exact, under every kind of rule", () => {
	// small enough to try every line-up: ~75 seasons across three decades
	const base: Constraint[] = [{ kind: "years", from: 1959, to: 1970 }, { kind: "maxPrice", max: 4 }];
	for (const extra of [[], [{ kind: "decades" }], [{ kind: "nation", nation: "united-kingdom", min: 2 }], [{ kind: "noWinners" }]] as Constraint[][]) {
		const rules: Rules = { budget: 30, drivers: 3, constraints: [...base, ...extra] };
		assert.equal(bestScore(pool, rules), bruteBest(rules), JSON.stringify(extra));
	}
	// with a multiplying twist (so rounding matches)
	for (const twist of ["captain"]) {
		const rules: Rules = { budget: 30, drivers: 3, constraints: base, twist };
		assert.equal(bestScore(pool, rules), bruteBest(rules), twist);
	}
	// and no random team beats it, in any challenge
	for (const c of DAYS.slice(0, 20)) {
		const best = bestScore(pool, c.rules);
		assert.ok(best >= randomTeamScores(pool, c.rules, 3, 200).at(-1)!, c.id);
	}
});

test("rating is measured against the best possible team", () => {
	const best = bestScore(pool, FREE_PLAY);
	assert.equal(rating(ofBest(best, best)).label, "Legend");
	assert.equal(ofBest(best * 2, best), 100);
	assert.equal(ofBest(-5, best), 0);
	// a strong random team is nowhere near it
	const luckiest = randomTeamScores(pool, FREE_PLAY, 7, 400).at(-1)!;
	assert.ok(rating(ofBest(luckiest, best)).tier <= 2);
});

test("daily challenge is the same all day, and the days hardly repeat", () => {
	const a = dailyChallenge(data, "2026-10-21");
	assert.deepEqual(a, dailyChallenge(data, "2026-10-21"));
	assert.notDeepEqual(a.rules, dailyChallenge(data, "2026-10-22").rules);
	assert.equal(a.id, "daily2-2026-10-21");
	// two months of challenges: (almost) all different, every twist used, all buildable
	const distinct = new Set(DAYS.map((c) => JSON.stringify(c.rules)));
	assert.ok(distinct.size >= DAYS.length - 3, `${distinct.size} of ${DAYS.length}`);
	for (const t of TWISTS) assert.ok(DAYS.some((c) => c.rules.twist === t.id), t.id);
	for (const c of DAYS) assert.ok(bestScore(pool, c.rules) > 0, c.id);
	// bestScore tracks one of these at a time, so a day never has both
	for (let i = 0; i < 400; i++) {
		const c = dailyChallenge(data, new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10));
		assert.ok(!(c.rules.constraints.some((x) => x.kind === "decades") && c.rules.constraints.some((x) => x.kind === "nation")), c.id);
	}
});

test("dream race is deterministic and full", () => {
	const team: Team = { drivers: ["max-verstappen@2023", "jim-clark@1963", "ayrton-senna@1988", "logan-sargeant@2023", "nino-farina@1950"], constructor: "mercedes@2014", captain: null };
	const a = simulateDream(pool, team, { ...DREAM_DEFAULTS, seed: 3 });
	assert.deepEqual(a, simulateDream(pool, team, { ...DREAM_DEFAULTS, seed: 3 }));
	assert.equal(a.standings.length, 5 + DREAM_DEFAULTS.rivals);
	assert.equal(a.races.length, DREAM_DEFAULTS.races);
	assert.equal(a.standings.filter((s) => s.mine).length, 5);
	// a backmarker in equal cars still trails the greats on average
	const eq = simulateDream(pool, team, { ...DREAM_DEFAULTS, cars: "equal", seed: 3 });
	const rank = (id: string) => eq.standings.findIndex((s) => s.id === id);
	assert.ok(rank("logan-sargeant@2023") > rank("ayrton-senna@1988"));
});

test("whatever you pick first, a team can always be finished (the reserve uses the rules' cheapest seasons)", () => {
	for (const c of DAYS) {
		// the priciest legal driver each time, then the constructor
		let team: Team = { ...EMPTY_TEAM };
		while (team.drivers.length < c.rules.drivers) {
			const next = data.ds.filter((s) => !team.drivers.includes(s.id) && !addBlocker(pool, team, c.rules, s)).sort((a, b) => b.p - a.p)[0];
			assert.ok(next, `${c.id}: no legal driver with ${team.drivers.length} picked`);
			team = { ...team, drivers: [...team.drivers, next.id] };
		}
		const constructor = data.cs.find((s) => !teamAddBlocker(pool, team, c.rules, s));
		assert.ok(constructor, `${c.id}: five drivers in, no constructor left that fits`);
	}
});

test("picks always leave enough budget to finish the team", () => {
	const team: Team = { drivers: ["ayrton-senna@1988", "alain-prost@1986", "nelson-piquet@1986"], constructor: null, captain: null };
	// affordable on its own, but it would leave less than the cheapest driver and constructor cost
	const left = FREE_PLAY.budget - teamCost(pool, team);
	const reserve = DRIVER_PRICE.min + TEAM_PRICE.min;
	const tight = data.ds.find((s) => s.p <= left && s.p > left - reserve && !team.drivers.some((id) => ds(id).d === s.d))!;
	assert.ok(tight, `a pick between ${left - reserve}M and ${left}M`);
	assert.match(addBlocker(pool, team, FREE_PLAY, tight) ?? "", /too little/);
});
