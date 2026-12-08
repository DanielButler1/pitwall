// Fantasy draft: you and one or three computer rivals take turns picking from one pool of
// driver-seasons and constructor-seasons, in snake order, until everyone has five drivers and
// a constructor within the budget. A season someone takes is gone, so there's no fixed best
// team to look up: you have to read what the rivals are after. Scored with the challenge's
// points table; the captain is chosen once the draft is over.
//
// The state is just the setup and the picks so far, so it saves and replays exactly. Rivals
// are deterministic: each plans the best team it can still complete from what's left, as it
// values the seasons (the true score with its own fixed error), and takes the pick that
// plan starts with.

import {
	addBlocker,
	driverIneligible,
	drawChallenge,
	quickScore,
	scoreTeam,
	scoringFor,
	teamAddBlocker,
	teamIneligible,
	type Challenge,
	type DriverSeason,
	type FantasyData,
	type Pool,
	type Rules,
	type Scoring,
	type Team,
	type TeamResult,
	type TeamSeason,
} from "./fantasy.ts";
import { hash, rng } from "../sim/random.ts";

/**
 * The computer rivals, in seat order after you. `error`: how far off (±) each sees a season's worth.
 * `blocks`: how readily it takes a season to keep it from you (what you'd lose, against what it
 * gives up; 0 never).
 */
export const RIVALS = [
	{ name: "The Strategist", blurb: "The sharpest judge of a season, and the keenest to block you.", error: 0.1, blocks: 1 },
	{ name: "The Gambler", blurb: "Backs hunches: sometimes brilliant, sometimes not. Rarely bothers blocking.", error: 0.4, blocks: 0.25 },
	{ name: "The Purist", blurb: "Knows its history, but trusts reputation a little too much.", error: 0.22, blocks: 0.6 },
] as const;

/**
 * How good the rivals are. `error` scales how far off each rival sees a season's worth (capped at
 * ±90%), `blocks` how readily it takes a season to keep it from you, and `greedy` the share of picks
 * made on impulse rather than to a plan: the season worth most to the rival that still leaves a team
 * it can finish. Hard is the rivals as they are.
 */
export const LEVELS = {
	easy: { label: "Easy", blurb: "Rivals grab whatever looks best right now, misjudge seasons, and never block you.", error: 2.5, blocks: 0, greedy: 1 },
	normal: { label: "Normal", blurb: "Rivals usually plan ahead, sometimes grab on impulse, and only now and then block you.", error: 1.6, blocks: 0.5, greedy: 0.2 },
	hard: { label: "Hard", blurb: "Rivals plan every pick, know their seasons, and block you whenever it pays.", error: 1, blocks: 1, greedy: 0 },
} as const;
export type Level = keyof typeof LEVELS;
export const DEFAULT_LEVEL: Level = "normal";

export type DraftSetup = {
	/**
	 * `draft2-<date>-<rivals>[-<level>]` for the daily draft, `practice-<seed>-<rivals>[-<level>]` otherwise.
	 * Hard has no suffix: drafts saved before there were levels were hard.
	 */
	id: string;
	challenge: Omit<Challenge, "id">;
	rivals: 1 | 3;
	/** Missing on drafts saved before there were levels: those were hard. */
	level?: Level;
	/** Your seat in the first round (0 picks first). */
	seat: number;
	seed: number;
};
/** `id` "" is a pass: the seat had nothing legal left to take. */
export type DraftPick = { seat: number; id: string };
export type DraftState = { setup: DraftSetup; picks: DraftPick[]; /** Your captain, chosen at the end. */ captain: string | null };

const DAILY_KEY = "draft2";
/** Picks per team: its drivers and one constructor. */
export const picksPerTeam = (rules: Rules) => rules.drivers + 1;
export const seats = (setup: DraftSetup) => setup.rivals + 1;

const levelSuffix = (level: Level) => (level === "hard" ? "" : `-${level}`);

/** The daily draft: the same rules, seat and rivals for everyone that day (one per rival count and level). */
export function dailyDraft(data: FantasyData, date: string, rivals: 1 | 3, level: Level = "hard"): DraftSetup {
	const seed = hash("fantasy-draft", date, rivals);
	const rand = rng(seed);
	const challenge = drawChallenge(data, rand, { teams: rivals + 1 });
	return { id: `${DAILY_KEY}-${date}-${rivals}${levelSuffix(level)}`, challenge, rivals, level, seat: Math.floor(rand() * (rivals + 1)), seed };
}

/** A practice draft from any seed. */
export function practiceDraft(data: FantasyData, seed: number, rivals: 1 | 3, level: Level = "hard"): DraftSetup {
	const rand = rng(hash("fantasy-practice-draft", seed));
	const challenge = drawChallenge(data, rand, { teams: rivals + 1 });
	// the rival count and level are part of the id, so each version of one seed is saved apart
	return { id: `practice-${seed}-${rivals}${levelSuffix(level)}`, challenge, rivals, level, seat: Math.floor(rand() * (rivals + 1)), seed };
}

const levelOf = (setup: DraftSetup) => LEVELS[setup.level ?? "hard"];

export const newDraft = (setup: DraftSetup, pool: Pool): DraftState => settle({ setup, picks: [], captain: null }, pool);

/** Seat 0 is you; rival i sits at seat i + 1 (in the table, not the pick order). */
export function seatName(setup: DraftSetup, table: number): string {
	return table === 0 ? "You" : RIVALS[table - 1].name;
}

/** The table seat picking at each pick: snake order, rotated so you sit at `setup.seat`. */
export function pickOrder(setup: DraftSetup): number[] {
	const n = seats(setup);
	// the order of the table in round one: you at position `seat`, the rivals around you
	const first: number[] = [];
	for (let i = 0; i < n; i++) first.push((i - setup.seat + n) % n);
	const out: number[] = [];
	for (let round = 0; round < picksPerTeam(setup.challenge.rules); round++) out.push(...(round % 2 ? [...first].reverse() : first));
	return out;
}

export function teamOf(state: DraftState, seat: number, pool: Pool): Team {
	const team: Team = { drivers: [], constructor: null, captain: null };
	for (const p of state.picks) {
		if (p.seat !== seat || !p.id) continue;
		if (pool.ds.has(p.id)) team.drivers.push(p.id);
		else if (pool.cs.has(p.id)) team.constructor = p.id;
	}
	return team;
}

export const takenBy = (state: DraftState) => new Map(state.picks.filter((p) => p.id).map((p) => [p.id, p.seat]));

/** Whose pick it is (a table seat), or null once every pick is made. */
export function onTheClock(state: DraftState): number | null {
	return pickOrder(state.setup)[state.picks.length] ?? null;
}

/** Record a pass for every seat on the clock with nothing legal left, so the draft never stalls. */
export function settle(state: DraftState, pool: Pool): DraftState {
	let s = state;
	for (let seat = onTheClock(s); seat != null && !canPick(s, pool, seat); seat = onTheClock(s)) s = { ...s, picks: [...s.picks, { seat, id: "" }] };
	return s;
}

/** Why `seat` can't take season `id` now (null = it can). */
export function pickBlocker(state: DraftState, pool: Pool, seat: number, id: string): string | null {
	const owner = takenBy(state).get(id);
	if (owner != null) return owner === seat ? "Already yours" : `Taken by ${seatName(state.setup, owner).replace(/^You$/, "you")}`;
	const rules = state.setup.challenge.rules;
	const team = teamOf(state, seat, pool);
	const d = pool.ds.get(id);
	const c = d ? null : pool.cs.get(id);
	if (!d && !c) return "Unknown season";
	if (c && team.constructor) return "You have a constructor";
	const why = d ? addBlocker(pool, team, rules, d) : teamAddBlocker(pool, team, rules, c!);
	if (why) return why;
	// in a draft the cheapest seasons may already be gone: keep enough for what's still on the board
	const spent = team.drivers.reduce((a, x) => a + pool.ds.get(x)!.p, 0) + (team.constructor ? pool.cs.get(team.constructor)!.p : 0);
	const left = rules.budget - spent - (d ?? c!).p;
	const openDrivers = rules.drivers - team.drivers.length - (d ? 1 : 0);
	const needTeam = !team.constructor && !c;
	const own = new Set([...team.drivers.map((x) => pool.ds.get(x)!.d), ...(d ? [d.d] : [])]);
	const board = boardPrices(state, pool);
	let need = needTeam ? (board.teams.find((t) => t.id !== id)?.p ?? Infinity) : 0;
	for (let i = 0, n = 0; n < openDrivers && i < board.drivers.length; i++) {
		if (own.has(board.drivers[i].d) || board.drivers[i].id === id) continue;
		need += board.drivers[i].p;
		n++;
	}
	if (openDrivers > board.drivers.length) need = Infinity;
	return left < need ? "Leaves too little for the rest of the team" : null;
}

const boardCache = new WeakMap<DraftState, { drivers: { id: string; d: string; p: number }[]; teams: { id: string; p: number }[] }>();
/** The seasons still on the board under the draft's rules, cheapest first (the cheapest season of each driver only). */
function boardPrices(state: DraftState, pool: Pool) {
	let b = boardCache.get(state);
	if (!b) {
		const rules = state.setup.challenge.rules;
		const taken = takenBy(state);
		const byDriver = new Map<string, { id: string; d: string; p: number }>();
		for (const s of pool.data.ds) {
			if (taken.has(s.id) || driverIneligible(s, rules)) continue;
			const prev = byDriver.get(s.d);
			if (!prev || s.p < prev.p) byDriver.set(s.d, { id: s.id, d: s.d, p: s.p });
		}
		const drivers = [...byDriver.values()].sort((a, b) => a.p - b.p);
		const teams = pool.data.cs
			.filter((s) => !taken.has(s.id) && !teamIneligible(s, rules))
			.map((s) => ({ id: s.id, p: s.p }))
			.sort((a, b) => a.p - b.p);
		boardCache.set(state, (b = { drivers, teams }));
	}
	return b;
}

/** Does `seat` have any legal pick left? */
function canPick(state: DraftState, pool: Pool, seat: number): boolean {
	// the same test a pick has to pass (board included), so a seat with nothing allowed is passed, not left on the clock
	const team = teamOf(state, seat, pool);
	const rules = state.setup.challenge.rules;
	if (team.drivers.length < rules.drivers && pool.data.ds.some((s) => !pickBlocker(state, pool, seat, s.id))) return true;
	if (!team.constructor && pool.data.cs.some((s) => !pickBlocker(state, pool, seat, s.id))) return true;
	return false;
}

/** Make a pick for whoever is on the clock (the season must be legal for them), then pass any seats that can't pick. */
export function makePick(state: DraftState, pool: Pool, id: string): DraftState {
	const seat = onTheClock(state);
	if (seat == null) throw new Error("The draft is over");
	const why = pickBlocker(state, pool, seat, id);
	if (why) throw new Error(why);
	return settle({ ...state, picks: [...state.picks, { seat, id }] }, pool);
}

export const isOver = (state: DraftState) => onTheClock(state) == null;
/** How many picks are left in the draft. */
export const picksLeft = (state: DraftState) => pickOrder(state.setup).length - state.picks.length;

/* ---------------------------------------------------------------- rivals --- */

/** How rival `seat` values a season: its true score with a fixed error of up to ±`error`. */
function seenValue(state: DraftState, seat: number, id: string, truth: number): number {
	const error = Math.min(0.9, RIVALS[seat - 1].error * levelOf(state.setup).error);
	const z = (hash(state.setup.seed, seat, id) % 2001) / 1000 - 1;
	return truth * (1 + error * z);
}

/** A seat's best plan and what any one pick is worth to it. */
type Evaluation = {
	/** The best pick and the total it leads to (null: no full team is possible). */
	best: { id: string; total: number } | null;
	/** The best total if the seat takes `id` now (null: it can't, or can't complete a team with it). */
	totalWith(id: string): number | null;
};

/**
 * Plan for `seat`: the best team it can still complete from what's left (seasons valued by `worth`,
 * captain included, within its budget), ignoring the seasons in `without` as well as those taken.
 */
function evaluate(state: DraftState, pool: Pool, seat: number, worth: (id: string, truth: number) => number, without?: Iterable<string>): Evaluation {
	const { data } = pool;
	const rules = state.setup.challenge.rules;
	const sc = scoringFor(rules);
	const taken = new Set([...takenBy(state).keys(), ...(without ?? [])]);
	const team = teamOf(state, seat, pool);
	const mine = new Set(team.drivers.map((id) => pool.ds.get(id)!.d));
	const spent = team.drivers.reduce((a, id) => a + pool.ds.get(id)!.p, 0) + (team.constructor ? pool.cs.get(team.constructor)!.p : 0);
	const B = Math.round((rules.budget - spent) * 2);
	const K = rules.drivers - team.drivers.length;
	const needTeam = !team.constructor;
	const value = (s: DriverSeason | TeamSeason) => worth(s.id, quickScore(data, s, sc));
	const captainValue = (v: number) => v * sc.captain;

	// the drivers it could still add, grouped by driver (one season each)
	const groups = new Map<string, { s: DriverSeason; w: number; v: number }[]>();
	for (const s of data.ds) {
		if (taken.has(s.id) || mine.has(s.d) || driverIneligible(s, rules)) continue;
		const list = groups.get(s.d) ?? [];
		list.push({ s, w: Math.round(s.p * 2), v: value(s) });
		groups.set(s.d, list);
	}
	const NEG = -1e9;
	const at = (k: number, c: number, cap: number) => (k * (B + 1) + c) * 2 + cap;
	/** Best value of k more drivers costing at most c, without (0) or with (1) its captain among them; leaving out `except`'s seasons. */
	const plan = (except?: string) => {
		const dp = new Float64Array((K + 1) * (B + 1) * 2).fill(NEG);
		dp[at(0, 0, 0)] = 0;
		for (const [d, list] of groups) {
			if (d === except) continue;
			for (let k = K - 1; k >= 0; k--)
				for (const it of list)
					for (let c = 0; c + it.w <= B; c++) {
						const plain = dp[at(k, c, 0)];
						const capped = dp[at(k, c, 1)];
						const to = at(k + 1, c + it.w, 0);
						if (plain > NEG) {
							if (plain + it.v > dp[to]) dp[to] = plain + it.v;
							if (plain + captainValue(it.v) > dp[to + 1]) dp[to + 1] = plain + captainValue(it.v);
						}
						if (capped > NEG && capped + it.v > dp[to + 1]) dp[to + 1] = capped + it.v;
					}
		}
		return dp;
	};
	// best k drivers within c, captain or not (a team that already has drivers may already hold the best captain)
	const hasCaptainAlready = team.drivers.length > 0;
	const lineup = (dp: Float64Array, k: number, cap: number) => {
		const out = new Float64Array(B + 1).fill(NEG);
		for (let c = 0; c <= B; c++) out[c] = Math.max(c ? out[c - 1] : NEG, dp[at(k, c, cap)], hasCaptainAlready || k === 0 ? dp[at(k, c, 0)] : NEG);
		return out;
	};
	const constructors = needTeam ? data.cs.filter((s) => !taken.has(s.id) && !teamIneligible(s, rules)).map((s) => ({ s, w: Math.round(s.p * 2), v: value(s) * sc.team })) : [];
	/** Best completion of k drivers (and the constructor if still needed) within c. */
	const rest = (dp: Float64Array, k: number, cap: number) => {
		const l = lineup(dp, k, cap);
		if (!needTeam) return l;
		const out = new Float64Array(B + 1).fill(NEG);
		for (const t of constructors) for (let c = t.w; c <= B; c++) if (l[c - t.w] > NEG) out[c] = Math.max(out[c], l[c - t.w] + t.v);
		for (let c = 1; c <= B; c++) out[c] = Math.max(out[c], out[c - 1]);
		return out;
	};
	/** A driver pick's value with the best completion, as squad driver or captain. */
	const withRest = (it: { w: number; v: number }, after: Float64Array, afterNoCap: Float64Array) => Math.max(it.v + after[B - it.w], captainValue(it.v) + afterNoCap[B - it.w]);

	let best: { id: string; total: number } | null = null;
	const consider = (id: string, total: number) => {
		if (total > NEG / 2 && (!best || total > best.total)) best = { id, total };
	};
	const all = plan();
	if (needTeam) {
		const l = lineup(all, K, 1);
		for (const t of constructors) if (t.w <= B) consider(t.s.id, t.v + l[B - t.w]);
	}
	if (K > 0) {
		// The shared plan may complete a driver pick with another season of the same driver, so it
		// overrates the pick: an upper bound. Check the best candidates exactly (planned without their
		// own driver), best bound first, until no bound left can beat the best exact plan.
		const after = rest(all, K - 1, 1);
		const afterNoCap = rest(all, K - 1, 0);
		const bounds = [...groups.values()]
			.flat()
			.filter((it) => it.w <= B)
			.map((it) => ({ it, bound: withRest(it, after, afterNoCap) }))
			.sort((a, b) => b.bound - a.bound);
		const exact = new Map<string, [Float64Array, Float64Array]>();
		for (const { it, bound } of bounds) {
			if (best && bound <= (best as { total: number }).total) break;
			let tables = exact.get(it.s.d);
			if (!tables) {
				const without = plan(it.s.d);
				exact.set(it.s.d, (tables = [rest(without, K - 1, 1), rest(without, K - 1, 0)]));
			}
			consider(it.s.id, withRest(it, tables[0], tables[1]));
		}
	}
	const totalWith = (id: string): number | null => {
		const t = constructors.find((x) => x.s.id === id);
		if (t) return t.w <= B ? (needTeam ? t.v + lineup(all, K, 1)[B - t.w] : null) : null;
		const it = groups.get(pool.ds.get(id)?.d ?? "")?.find((x) => x.s.id === id);
		if (!it || K === 0 || it.w > B) return null;
		const solo = plan(it.s.d);
		const total = withRest(it, rest(solo, K - 1, 1), rest(solo, K - 1, 0));
		return total > NEG / 2 ? total : null;
	};
	return { best, totalWith };
}

/** How a seat sees a season's worth: a rival with its own error, you at its true score. */
const worthFor = (state: DraftState, seat: number) => (id: string, truth: number) => (seat === 0 ? truth : seenValue(state, seat, id, truth));

/** A rival's move: its pick, and whether it took the season to keep it from you. */
export type RivalMove = { id: string; blocked: boolean };

/**
 * The pick a rival makes. It plans the best team it can complete from what's left (as it values
 * seasons) and would take the most valuable pick of that plan. But if you pick before its next turn,
 * it first works out the season you most need: if losing it would cost you more than taking it
 * instead costs the rival (weighted by how readily the rival blocks), it takes that season to keep
 * it from you. Rivals don't block each other: that only weakens them against you.
 */
export function rivalMove(state: DraftState, pool: Pool): RivalMove | null {
	const seat = onTheClock(state);
	if (seat == null || seat === 0) return null;
	// some picks (all of them on easy) are made on impulse: decided by the seed, so a draft replays exactly
	const impulse = levelOf(state.setup).greedy;
	if (impulse >= 1 || (impulse > 0 && (hash(state.setup.seed, "impulse", state.picks.length) % 1000) / 1000 < impulse)) {
		// no plan: the legal season it values most (a constructor counted at its multiplier)
		const sc = scoringFor(state.setup.challenge.rules);
		let best: { id: string; v: number } | null = null;
		for (const s of [...pool.data.ds, ...pool.data.cs]) {
			if (pickBlocker(state, pool, seat, s.id)) continue;
			const v = seenValue(state, seat, s.id, quickScore(pool.data, s, sc)) * ("d" in s ? 1 : sc.team);
			if (!best || v > best.v) best = { id: s.id, v };
		}
		return best ? { id: best.id, blocked: false } : null;
	}
	const own = evaluate(state, pool, seat, worthFor(state, seat));
	if (!own.best || pickBlocker(state, pool, seat, own.best.id)) {
		// no full team is possible any more: take the cheapest legal pick
		const legal = [...pool.data.ds, ...pool.data.cs].filter((s) => !pickBlocker(state, pool, seat, s.id)).sort((a, b) => a.p - b.p);
		return legal[0] ? { id: legal[0].id, blocked: false } : null;
	}
	const mine: RivalMove = { id: own.best.id, blocked: false };
	const appetite = RIVALS[seat - 1].blocks * levelOf(state.setup).blocks;
	if (appetite <= 0) return mine;
	// do you pick before this rival picks again?
	const order = pickOrder(state.setup);
	const next = order.indexOf(seat, state.picks.length + 1);
	if (!order.slice(state.picks.length + 1, next < 0 ? order.length : next).includes(0)) return mine;
	// the season you most need (as you'd value it), and what losing it would cost you
	const yours = evaluate(state, pool, 0, worthFor(state, 0));
	const want = yours.best;
	if (!want || want.id === own.best.id || pickBlocker(state, pool, seat, want.id)) return mine;
	const youLose = want.total - (evaluate(state, pool, 0, worthFor(state, 0), [want.id]).best?.total ?? 0);
	const withIt = own.totalWith(want.id);
	if (withIt == null) return mine;
	const itLoses = own.best.total - withIt;
	return appetite * youLose > itLoses ? { id: want.id, blocked: true } : mine;
}

/** "Jenson Button 2014", "Ferrari 2016": a season as the draft names it. */
export function seasonLabel(pool: Pool, id: string): string {
	const d = pool.ds.get(id);
	if (d) return `${pool.data.drivers[d.d]?.[0] ?? d.d} ${d.y}`;
	const c = pool.cs.get(id);
	return c ? `${pool.data.teams[c.t]?.[0] ?? c.t} ${c.y}` : id;
}

/** The season a rival takes (see rivalMove). */
export function rivalPick(state: DraftState, pool: Pool): string | null {
	return rivalMove(state, pool)?.id ?? null;
}

/** Play every rival pick up to your next turn (or the end). */
export function playRivals(state: DraftState, pool: Pool): DraftState {
	let s = state;
	for (let guard = 0; guard < 64; guard++) {
		const seat = onTheClock(s);
		if (seat == null || seat === 0) return s;
		const id = rivalPick(s, pool);
		if (!id) return s;
		s = makePick(s, pool, id);
	}
	return s;
}

/* --------------------------------------------------------------- results --- */

export type DraftStanding = { seat: number; name: string; team: Team; result: TeamResult; place: number };

/** Each seat's team and score, best first. Rivals captain the driver they value most; you captain `state.captain`. */
export function draftStandings(state: DraftState, pool: Pool): DraftStanding[] {
	const sc: Scoring = scoringFor(state.setup.challenge.rules);
	const rows = Array.from({ length: seats(state.setup) }, (_, seat) => {
		const team = teamOf(state, seat, pool);
		const captain =
			seat === 0
				? state.captain && team.drivers.includes(state.captain)
					? state.captain
					: null
				: ([...team.drivers].sort((a, b) => seenValue(state, seat, b, quickScore(pool.data, pool.ds.get(b)!, sc)) - seenValue(state, seat, a, quickScore(pool.data, pool.ds.get(a)!, sc)))[0] ?? null);
		const withCaptain = { ...team, captain };
		return { seat, name: seatName(state.setup, seat), team: withCaptain, result: scoreTeam(pool, withCaptain, sc), place: 0 };
	});
	rows.sort((a, b) => b.result.total - a.result.total || a.seat - b.seat);
	rows.forEach((r, i) => (r.place = i > 0 && r.result.total === rows[i - 1].result.total ? rows[i - 1].place : i + 1));
	return rows;
}

/** Your best captain choice (the driver who scores most). */
export function bestCaptain(state: DraftState, pool: Pool): string | null {
	const sc = scoringFor(state.setup.challenge.rules);
	const team = teamOf(state, 0, pool);
	return [...team.drivers].sort((a, b) => quickScore(pool.data, pool.ds.get(b)!, sc) - quickScore(pool.data, pool.ds.get(a)!, sc))[0] ?? null;
}

export function draftShareText(state: DraftState, pool: Pool, title: string): string {
	const rows = draftStandings(state, pool);
	const me = rows.find((r) => r.seat === 0)!;
	const lines = [`Pitwall Fantasy draft: ${title}`, `${ordinal(me.place)} of ${rows.length}, ${me.result.total.toLocaleString("en-GB")} pts`];
	for (const r of rows) lines.push(`${r.place}. ${r.name}: ${r.result.total.toLocaleString("en-GB")}`);
	return lines.join("\n");
}

export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

