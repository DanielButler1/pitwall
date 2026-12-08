// Fantasy draft for the phone: the website's components/play/fantasy-draft.tsx. You and one or
// three computer rivals take turns, in snake order, picking from one pool; a season someone takes
// is gone. Rules, seat and rivals come from @pitwall/core/game/fantasy-draft. Drafts are saved
// under the website's keys.

import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { rulesSummary, scoringFor, teamCost, type Pool, type Team } from "@pitwall/core/game/fantasy";
import {
	bestCaptain,
	dailyDraft,
	draftShareText,
	draftStandings,
	isOver,
	makePick,
	newDraft,
	onTheClock,
	ordinal,
	pickBlocker,
	pickOrder,
	practiceDraft,
	RIVALS,
	rivalMove,
	seasonLabel,
	seatName,
	teamOf,
	DEFAULT_LEVEL,
	LEVELS,
	type DraftSetup,
	type DraftState,
	type Level,
} from "@pitwall/core/game/fantasy-draft";
import { Flag } from "@/components/f1";
import { Badge, Button, Section, Segmented, Text, toast } from "@/components/ui";
import { cn } from "@/lib/cn";
import { num } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { shareResult } from "@/features/play/kit";
import { Picker } from "./Picker";
import { fantasyStore, money, nationFlag, Scoring } from "./shared";

type Kind = "daily" | "practice";
/** A draft in progress or finished; `scored` once you've chosen your captain. */
type Saved = { state: DraftState; scored: boolean };

/** How long a rival "thinks" before its pick appears. */
const RIVAL_DELAY = 650;

export function DraftGame({ pool, today }: { pool: Pool; today: string }) {
	const [kind, setKind] = useState<Kind>(() => (fantasyStore.read<Kind>("draft-kind", "daily") === "practice" ? "practice" : "daily"));
	const [rivals, setRivals] = useState<1 | 3>(() => (fantasyStore.read<number>("draft-rivals", 1) === 3 ? 3 : 1));
	const [level, setLevel] = useState<Level>(() => {
		const l = fantasyStore.read<string>("draft-level", DEFAULT_LEVEL);
		return l in LEVELS ? (l as Level) : DEFAULT_LEVEL;
	});
	// the practice draft you were on, so leaving and coming back resumes it
	const [seed, setSeed] = useState(() => fantasyStore.read<number>("draft-practice-seed", 0) || 1 + Math.floor(Math.random() * 1e9));
	const newPractice = () => {
		const s = 1 + Math.floor(Math.random() * 1e9);
		setSeed(s);
		fantasyStore.write("draft-practice-seed", s);
	};
	const setup: DraftSetup = useMemo(() => (kind === "daily" ? dailyDraft(pool.data, today, rivals, level) : practiceDraft(pool.data, seed, rivals, level)), [kind, rivals, level, seed, pool, today]);
	const key = `draft:${setup.id}`;
	const readSaved = () => {
		const s = fantasyStore.read<Saved | null>(key, null);
		return s && s.state?.setup?.id === setup.id ? s : null;
	};
	const [saved, setSaved] = useState<Saved | null>(readSaved);
	// another setup (daily/practice, rivals): resume its saved draft, if any
	const [loadedKey, setLoadedKey] = useState(key);
	if (loadedKey !== key) {
		setLoadedKey(key);
		setSaved(readSaved());
	}

	const save = (next: Saved) => {
		setSaved(next);
		fantasyStore.write(key, next);
	};

	// rivals pick one at a time, after a moment, so you can follow the draft
	const state = saved?.state ?? null;
	const clock = state ? onTheClock(state) : null;
	useEffect(() => {
		if (!state || clock == null || clock === 0) return;
		const t = setTimeout(() => {
			const move = rivalMove(state, pool);
			if (!move) return;
			const next = makePick(state, pool, move.id);
			save({ state: next, scored: false });
			if (move.blocked) {
				haptic("bump");
				toast(`${seatName(state.setup, clock)} took ${seasonLabel(pool, move.id)} to keep it from you`);
			} else if (onTheClock(next) === 0) haptic("selection");
		}, RIVAL_DELAY);
		return () => clearTimeout(t);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [state, clock, pool]);

	return (
		<View>
			<SetupBlock
				setup={setup}
				pool={pool}
				kind={kind}
				rivals={rivals}
				started={!!state}
				onKind={(k) => {
					setKind(k);
					fantasyStore.write("draft-kind", k);
				}}
				onRivals={(n) => {
					setRivals(n);
					fantasyStore.write("draft-rivals", n);
				}}
				level={level}
				onLevel={(l) => {
					setLevel(l);
					fantasyStore.write("draft-level", l);
				}}
				onStart={() => {
					haptic("success");
					if (kind === "practice") fantasyStore.write("draft-practice-seed", seed);
					save({ state: newDraft(setup, pool), scored: false });
				}}
				onNewPractice={newPractice}
			/>
			{state && !isOver(state) ? <Board pool={pool} state={state} onPick={(id) => save({ state: makePick(state, pool, id), scored: false })} /> : null}
			{state && isOver(state) && !saved!.scored ? <CaptainPick pool={pool} state={state} onScore={(captain) => save({ state: { ...state, captain }, scored: true })} /> : null}
			{state && isOver(state) && saved!.scored ? <DraftResults pool={pool} state={state} /> : null}
			<Scoring rules={setup.challenge.rules} />
		</View>
	);
}

function SetupBlock({
	setup,
	pool,
	kind,
	rivals,
	level,
	started,
	onKind,
	onRivals,
	onLevel,
	onStart,
	onNewPractice,
}: {
	setup: DraftSetup;
	pool: Pool;
	kind: Kind;
	rivals: 1 | 3;
	level: Level;
	started: boolean;
	onKind: (k: Kind) => void;
	onRivals: (n: 1 | 3) => void;
	onLevel: (l: Level) => void;
	onStart: () => void;
	onNewPractice: () => void;
}) {
	const order = pickOrder(setup);
	return (
		<View className="mt-4 gap-3 border-y border-border px-4 py-4">
			<View className="flex-row gap-2">
				<Segmented
					className="flex-1"
					value={kind}
					onChange={onKind}
					options={[
						{ value: "daily", label: "Daily" },
						{ value: "practice", label: "Practice" },
					]}
				/>
				<Segmented
					className="flex-1"
					value={String(rivals) as "1" | "3"}
					onChange={(v) => onRivals(Number(v) as 1 | 3)}
					options={[
						{ value: "1", label: "1 rival" },
						{ value: "3", label: "3 rivals" },
					]}
				/>
			</View>
			<Segmented value={level} onChange={onLevel} options={(Object.keys(LEVELS) as Level[]).map((l) => ({ value: l, label: LEVELS[l].label }))} />
			<Text variant="caption">{LEVELS[level].blurb}</Text>
			<Text variant="caption">{kind === "daily" ? `Daily draft · ${setup.id.split("-").slice(1, 4).join("-")}` : "Practice draft"}</Text>
			<Text variant="title">{setup.challenge.title}</Text>
			<Text variant="muted">{setup.challenge.description}</Text>
			<View className="flex-row flex-wrap gap-1.5">
				{rulesSummary(pool.data, setup.challenge.rules).map((r) => (
					<Badge key={r} label={r} />
				))}
				<Badge label={`You pick ${ordinal(setup.seat + 1)}, then snake order`} tone="primary" />
			</View>
			<View className="gap-2">
				{Array.from({ length: rivals + 1 }, (_, seat) => (
					<View key={seat} className={cn("rounded-xl border border-border px-3 py-2", seat === 0 && "border-primary/40 bg-primary/5")}>
						<View className="flex-row items-center justify-between">
							<Text variant="label">{seatName(setup, seat)}</Text>
							<Text variant="caption" className="tabular-nums">
								picks {ordinal(order.indexOf(seat) + 1)}
							</Text>
						</View>
						<Text variant="caption">{seat === 0 ? "Five drivers and a constructor, within the budget." : RIVALS[seat - 1].blurb}</Text>
					</View>
				))}
			</View>
			{!started ? <Button label="Start the draft" onPress={onStart} /> : kind === "practice" ? <Button label="New practice draft" variant="outline" onPress={onNewPractice} /> : null}
		</View>
	);
}

function Board({ pool, state, onPick }: { pool: Pool; state: DraftState; onPick: (id: string) => void }) {
	const { setup } = state;
	const order = pickOrder(setup);
	const at = state.picks.length;
	const clock = onTheClock(state);
	const mine = clock === 0;
	const myTeam = teamOf(state, 0, pool);
	const onChange = (team: Team) => {
		const added = [...team.drivers, team.constructor].find((id) => id && !myTeam.drivers.includes(id) && myTeam.constructor !== id);
		if (added && mine) onPick(added);
	};
	const blocker = (id: string) => {
		if (mine) return pickBlocker(state, pool, 0, id);
		const owner = state.picks.find((p) => p.id === id);
		return owner ? `Taken by ${seatName(setup, owner.seat).replace(/^You$/, "you")}` : `Wait: ${seatName(setup, clock ?? 0)} is picking`;
	};
	return (
		<View>
			<View className={cn("mx-4 mt-4 gap-1 rounded-xl border border-border px-3 py-2.5", mine && "border-primary bg-primary/5")} accessibilityLiveRegion="polite">
				<Text variant="label">{mine ? "You're on the clock" : `${seatName(setup, clock ?? 0)} is picking…`}</Text>
				<Text variant="caption" className="tabular-nums">
					Round {Math.floor(at / (setup.rivals + 1)) + 1} of {order.length / (setup.rivals + 1)} · pick {at + 1} of {order.length} · next:{" "}
					{order
						.slice(at + 1, at + 5)
						.map((seat) => (seat === 0 ? "you" : seatName(setup, seat).replace(/^The /, "")))
						.join(", ")}
				</Text>
			</View>
			<View className="mt-3 gap-2 px-4">
				{Array.from({ length: setup.rivals + 1 }, (_, seat) => (
					<SeatRow key={seat} pool={pool} state={state} seat={seat} picking={clock === seat} />
				))}
			</View>
			<Picker pool={pool} rules={setup.challenge.rules} team={myTeam} onChange={onChange} extraBlocker={blocker} keepPicks title={mine ? "Your pick" : "The pool"} />
		</View>
	);
}

function SeatRow({ pool, state, seat, picking }: { pool: Pool; state: DraftState; seat: number; picking: boolean }) {
	const { data } = pool;
	const team = teamOf(state, seat, pool);
	const names = [
		...team.drivers.map((id) => {
			const s = pool.ds.get(id)!;
			return `${data.drivers[s.d][0].split(" ").pop()} ${String(s.y).slice(2)}`;
		}),
		...(team.constructor ? [`${data.teams[pool.cs.get(team.constructor)!.t][0]} ${String(pool.cs.get(team.constructor)!.y).slice(2)}`] : []),
	];
	return (
		<View className={cn("rounded-lg border border-border px-3 py-2", seat === 0 && "bg-primary/5", picking && "border-primary")}>
			<View className="flex-row items-center justify-between">
				<Text variant="label">
					{seatName(state.setup, seat)}
					{picking ? " ·  picking" : ""}
				</Text>
				<Text variant="caption" className="tabular-nums">
					{money(teamCost(pool, team))} of {money(state.setup.challenge.rules.budget)}
				</Text>
			</View>
			<Text variant="caption" numberOfLines={2}>
				{names.length ? names.join(" · ") : "No picks yet"}
			</Text>
		</View>
	);
}

function CaptainPick({ pool, state, onScore }: { pool: Pool; state: DraftState; onScore: (captain: string | null) => void }) {
	const { data } = pool;
	const team = teamOf(state, 0, pool);
	const [captain, setCaptain] = useState<string | null>(() => bestCaptain(state, pool));
	return (
		<Section title="The draft is done: pick your captain" description={`Your captain scores ×${scoringFor(state.setup.challenge.rules).captain}. The rivals have chosen theirs.`}>
			<View className="gap-2 px-4">
				{team.drivers.map((id) => {
					const s = pool.ds.get(id)!;
					return (
						<Button
							key={id}
							label={`${captain === id ? "★ " : ""}${data.drivers[s.d][0]} ${s.y}`}
							variant={captain === id ? "secondary" : "outline"}
							onPress={() => {
								haptic("selection");
								setCaptain(id);
							}}
							accessibilityRole="radio"
							accessibilityState={{ checked: captain === id }}
						/>
					);
				})}
				<Button
					label="Score the draft"
					onPress={() => {
						haptic("success");
						onScore(captain);
					}}
				/>
			</View>
		</Section>
	);
}

function DraftResults({ pool, state }: { pool: Pool; state: DraftState }) {
	const { data } = pool;
	const rows = useMemo(() => draftStandings(state, pool), [state, pool]);
	const me = rows.find((r) => r.seat === 0)!;
	return (
		<Section
			title={me.place === 1 ? "You won the draft!" : `You finished ${ordinal(me.place)} of ${rows.length}`}
			description={`${num(me.result.total)} pts. Every pick scored on its real season with this draft's points table.`}
			action={<Button label="Share" variant="outline" size="sm" onPress={() => void shareResult(draftShareText(state, pool, state.setup.challenge.title))} />}
		>
			<View className="gap-3 px-4">
				{rows.map((r) => (
					<View key={r.seat} className={cn("rounded-xl border border-border px-3 py-2.5", r.seat === 0 && "border-primary bg-primary/5")}>
						<View className="flex-row items-center justify-between">
							<Text variant="label">
								{ordinal(r.place)} · {r.name}
							</Text>
							<Text variant="label" className="tabular-nums">
								{num(r.result.total)} pts
							</Text>
						</View>
						{[...r.result.drivers]
							.sort((a, b) => b.points - a.points)
							.map((d) => (
								<View key={d.season.id} className="mt-1 flex-row items-center gap-2">
									<Flag code={nationFlag(pool, data.drivers[d.season.d][1])} />
									<Text variant="small" numberOfLines={1} className="shrink">
										{data.drivers[d.season.d][0]} {d.season.y}
										{d.captain ? " (C)" : ""}
									</Text>
									<Text variant="small" className="ml-auto tabular-nums">
										{num(d.points)}
									</Text>
								</View>
							))}
						{r.result.constructor ? (
							<View className="mt-1 flex-row items-center gap-2">
								<Flag code={nationFlag(pool, data.teams[r.result.constructor.season.t][1])} />
								<Text variant="small" numberOfLines={1} className="shrink">
									{data.teams[r.result.constructor.season.t][0]} {r.result.constructor.season.y}
								</Text>
								<Text variant="small" className="ml-auto tabular-nums">
									{num(r.result.constructor.points)}
								</Text>
							</View>
						) : null}
					</View>
				))}
			</View>
		</Section>
	);
}
