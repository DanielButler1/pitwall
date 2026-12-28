import type { RaceView } from "./views.ts";

export type Leaders = NonNullable<RaceView["lapsLed"]>;

// Use the same driver order as the totals below the chart, even on a return to the lead.
const colours = ["#dc4141", "#3478d4", "#d99014", "#119682", "#925ace", "#c55292", "#63842a", "#53758e"];

export function leadershipTimeline(leaders: Leaders) {
	const drivers = leaders.map((leader, i) => ({ ...leader, colour: colours[i % colours.length] }));
	const runs = drivers.flatMap((leader) =>
		leader.spans.map(([from, to]) => ({ leader, from, to, length: to - from + 1 })),
	).sort((a, b) => a.from - b.from);
	const laps = runs.at(-1)?.to ?? 0;
	return { drivers, runs, laps };
}

/** Each lap occupies one equal-width interval, including the first and last laps. */
export function lapAtFraction(fraction: number, laps: number) {
	return Math.max(1, Math.min(laps, Math.floor(fraction * laps) + 1));
}
