import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hydrate, indexData } from "../f1/dataset.ts";
import { buildFantasyData, driverIneligible, makePool, quickScore, scoringFor, teamCost, teamIneligible, teamIssues } from "./fantasy.ts";
import {
	bestCaptain,
	dailyDraft,
	draftStandings,
	isOver,
	makePick,
	newDraft,
	onTheClock,
	pickBlocker,
	pickOrder,
	playRivals,
	practiceDraft,
	rivalPick,
	settle,
	teamOf,
	type DraftState,
} from "./fantasy-draft.ts";
import { dataFile } from "../test-data.ts";

const db = indexData(hydrate(JSON.parse(readFileSync(dataFile, "utf8"))));
const data = buildFantasyData(db);
const pool = makePool(data);

/** A simple human: the legal season with the best score per million. */
function humanPick(state: DraftState): string {
	const sc = scoringFor(state.setup.challenge.rules);
	const legal = [...data.ds, ...data.cs].filter((s) => !pickBlocker(state, pool, 0, s.id));
	legal.sort((a, b) => quickScore(data, b, sc) / b.p - quickScore(data, a, sc) / a.p);
	return legal[0].id;
}

function play(state: DraftState): DraftState {
	let s = state;
	while (!isOver(s)) s = onTheClock(s) === 0 ? makePick(s, pool, humanPick(s)) : playRivals(s, pool);
	return s;
}

test("snake order, with you at your seat", () => {
	const setup = { ...practiceDraft(data, 1, 3), seat: 2 };
	const order = pickOrder(setup);
	assert.equal(order.length, 4 * 6);
	assert.deepEqual(order.slice(0, 8), [2, 3, 0, 1, 1, 0, 3, 2]);
	for (let seat = 0; seat < 4; seat++) assert.equal(order.filter((s) => s === seat).length, 6);
	assert.equal(pickOrder({ ...setup, rivals: 1, seat: 0 }).slice(0, 4).join(), "0,1,1,0");
});

test("the daily draft is the same all day, and has no rules a shared pool can't keep", () => {
	const a = dailyDraft(data, "2026-12-08", 3);
	assert.deepEqual(a, dailyDraft(data, "2026-12-08", 3));
	assert.notDeepEqual(a.challenge.rules, dailyDraft(data, "2026-12-09", 3).challenge.rules);
	assert.equal(a.id, "draft2-2026-12-08-3");
	// a practice draft's 1- and 3-rival versions are saved apart
	assert.notEqual(practiceDraft(data, 7, 1).id, practiceDraft(data, 7, 3).id);
	for (let i = 1; i <= 40; i++) {
		const setup = practiceDraft(data, i, 3);
		assert.ok(!setup.challenge.rules.constraints.some((c) => c.kind === "decades" || c.kind === "nation"), setup.id);
		assert.ok(setup.seat >= 0 && setup.seat < 4);
	}
});

test("a full draft: every team complete, legal and distinct, and it replays exactly", () => {
	for (const rivals of [1, 3] as const)
		for (let seed = 1; seed <= 6; seed++) {
			const setup = practiceDraft(data, seed, rivals);
			const done = play(newDraft(setup, pool));
			const ids = done.picks.map((p) => p.id).filter(Boolean);
			assert.equal(new Set(ids).size, ids.length, "a season is only taken once");
			for (let seat = 0; seat <= rivals; seat++) {
				const team = teamOf(done, seat, pool);
				assert.deepEqual(teamIssues(pool, team, setup.challenge.rules), [], `${setup.id} seat ${seat}`);
				assert.ok(teamCost(pool, team) <= setup.challenge.rules.budget);
			}
			assert.deepEqual(play(newDraft(setup, pool)), done, "rivals are deterministic");
		}
});

test("nobody is left without a legal pick, careless or careful", () => {
	const pricey = (state: DraftState) => [...data.ds, ...data.cs].filter((s) => !pickBlocker(state, pool, 0, s.id)).sort((a, b) => b.p - a.p)[0].id;
	for (let seed = 1000; seed < 1012; seed++)
		for (const pick of [humanPick, pricey]) {
			let s = newDraft(practiceDraft(data, seed, 1), pool);
			while (!isOver(s)) s = onTheClock(s) === 0 ? makePick(s, pool, pick(s)) : playRivals(s, pool);
			assert.deepEqual(s.picks.filter((p) => !p.id), [], `practice ${seed}: a seat had to pass`);
		}
});

test("a seat the board leaves nothing to pick passes, rather than stalling the draft", () => {
	// one season, so only a handful of constructors
	const base = practiceDraft(data, 3, 3);
	const setup = { ...base, seat: 0, challenge: { ...base.challenge, rules: { budget: 100, drivers: 5, constraints: [{ kind: "years" as const, from: 1960, to: 1960 }] } } };
	const rules = setup.challenge.rules;
	const ds = data.ds.filter((s) => !driverIneligible(s, rules)).sort((a, b) => a.p - b.p);
	const cs = data.cs.filter((s) => !teamIneligible(s, rules)).sort((a, b) => a.p - b.p);
	// you hold four drivers that leave just enough for the cheapest constructor beside one cheap driver;
	// the rivals have taken every constructor that fits
	const held: typeof ds = [];
	const room = () => rules.budget - held.reduce((a, s) => a + s.p, 0) - (rules.drivers - held.length) * ds[0].p - cs[0].p;
	while (held.length < rules.drivers - 1) {
		const fits = ds.filter((s) => !held.some((h) => h.d === s.d) && s.p - ds[0].p <= room());
		held.push(fits[fits.length - 1]);
	}
	const left = rules.budget - held.reduce((a, s) => a + s.p, 0) - ds[0].p;
	const affordable = cs.filter((c) => c.p <= left);
	const order = pickOrder(setup);
	assert.ok(affordable.length < cs.length && held.length + affordable.length < order.length, `${affordable.length} of ${cs.length} constructors fit`);
	const picks = [...held.map((s) => ({ seat: 0, id: s.id })), ...affordable.map((c, i) => ({ seat: 1 + (i % 3), id: c.id }))];
	// line the clock up so it's your turn next
	while (picks.length < order.length && order[picks.length] !== 0) picks.push({ seat: 1, id: "" });
	assert.equal(order[picks.length], 0, "your turn comes round");
	const stuck: DraftState = { setup, picks, captain: null };
	const settled = settle(stuck, pool);
	const yourTurn = onTheClock(settled) === 0;
	const canMove = [...data.ds, ...data.cs].some((s) => !pickBlocker(settled, pool, 0, s.id));
	assert.ok(!yourTurn || canMove, "you're on the clock with nothing you're allowed to pick");
});

test("taken seasons are blocked, and rivals only make legal picks", () => {
	const setup = { ...practiceDraft(data, 3, 1), seat: 1 };
	let s = newDraft(setup, pool);
	assert.equal(onTheClock(s), 1);
	const id = rivalPick(s, pool)!;
	assert.equal(pickBlocker(s, pool, 1, id), null);
	s = makePick(s, pool, id);
	assert.match(pickBlocker(s, pool, 0, id) ?? "", /Taken by The Strategist/);
	assert.throws(() => makePick(s, pool, id));
	assert.equal(onTheClock(s), 0);
	assert.equal(rivalPick(s, pool), null, "no rival pick on your turn");
});

test("rivals spend their budget and captain one of their own drivers", () => {
	const setup = practiceDraft(data, 5, 3);
	const done = play(newDraft(setup, pool));
	const rows = draftStandings({ ...done, captain: bestCaptain(done, pool) }, pool);
	assert.equal(rows.length, 4);
	assert.deepEqual(
		rows.map((r) => r.place),
		[...rows.map((r) => r.place)].sort((a, b) => a - b),
	);
	for (const r of rows.filter((r) => r.seat > 0)) {
		assert.ok(teamCost(pool, r.team) >= setup.challenge.rules.budget * 0.8, `${r.name} spent ${teamCost(pool, r.team)}`);
		assert.ok(r.team.captain && r.team.drivers.includes(r.team.captain));
	}
});
