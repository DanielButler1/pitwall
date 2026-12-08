"use client";

// Fantasy draft (/play/fantasy, "Draft"): you and one or three computer rivals take turns, in
// snake order, picking from one pool of driver-seasons and constructor-seasons. A season someone
// takes is gone. The rules, your seat and the rivals come from lib/game/fantasy-draft; the daily
// draft is the same for everyone, practice drafts are random. Drafts live in localStorage.

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Bot, CalendarDays, Dices, Play, RotateCcw, Share2, Star, Trophy, User } from "lucide-react";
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
import { cn } from "@/lib/utils";
import { Flag, num, Section } from "../f1";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";
import { money, Picker, read, Scoring, write } from "./fantasy";

type Kind = "daily" | "practice";
/** A draft in progress or finished; `scored` once you've chosen your captain. */
type Saved = { state: DraftState; scored: boolean };

/** How long a rival "thinks" before its pick appears. */
const RIVAL_DELAY = 650;

export function DraftMode({ pool, today }: { pool: Pool; today: string }) {
	const [kind, setKind] = useState<Kind>("daily");
	const [rivals, setRivals] = useState<1 | 3>(1);
	const [level, setLevel] = useState<Level>(DEFAULT_LEVEL);
	const [seed, setSeed] = useState(0);
	const [saved, setSaved] = useState<Saved | null>(null);

	useEffect(() => {
		setKind(read<Kind>("draft-kind", "daily") === "practice" ? "practice" : "daily");
		setRivals(read<number>("draft-rivals", 1) === 3 ? 3 : 1);
		const l = read<string>("draft-level", DEFAULT_LEVEL);
		setLevel(l in LEVELS ? (l as Level) : DEFAULT_LEVEL);
		// the practice draft you were on, so a reload resumes it
		const s = read<number>("draft-practice-seed", 0);
		if (s) setSeed(s);
		else newPractice();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);
	const newPractice = () => {
		const s = 1 + Math.floor(Math.random() * 1e9);
		setSeed(s);
		write("draft-practice-seed", s);
	};

	const setup: DraftSetup = useMemo(() => (kind === "daily" ? dailyDraft(pool.data, today, rivals, level) : practiceDraft(pool.data, seed, rivals, level)), [kind, rivals, level, seed, pool, today]);
	const key = `draft:${setup.id}`;

	// resume a saved draft of this setup
	useEffect(() => {
		const s = read<Saved | null>(key, null);
		setSaved(s && s.state?.setup?.id === setup.id ? s : null);
	}, [key, setup.id]);

	const save = (next: Saved | null) => {
		setSaved(next);
		if (next) write(key, next);
	};

	// rivals pick one at a time, after a moment, so you can follow the draft
	const state = saved?.state ?? null;
	const clock = state ? onTheClock(state) : null;
	useEffect(() => {
		if (!state || clock == null || clock === 0) return;
		const t = setTimeout(() => {
			const move = rivalMove(state, pool);
			if (!move) return;
			save({ state: makePick(state, pool, move.id), scored: false });
			if (move.blocked) toast(`${seatName(state.setup, clock)} took ${seasonLabel(pool, move.id)} to keep it from you`);
		}, RIVAL_DELAY);
		return () => clearTimeout(t);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [state, clock, pool]);

	const start = () => save({ state: newDraft(setup, pool), scored: false });
	const choose = (k: Kind) => {
		setKind(k);
		write("draft-kind", k);
	};
	const chooseRivals = (n: 1 | 3) => {
		setRivals(n);
		write("draft-rivals", n);
	};
	const chooseLevel = (l: Level) => {
		setLevel(l);
		write("draft-level", l);
	};

	return (
		<div className="space-y-6">
			<SetupCard
				setup={setup}
				pool={pool}
				kind={kind}
				rivals={rivals}
				level={level}
				started={!!state}
				onKind={choose}
				onRivals={chooseRivals}
				onLevel={chooseLevel}
				onStart={start}
				onNewPractice={newPractice}
			/>
			{state && !isOver(state) && <Board pool={pool} state={state} onPick={(id) => save({ state: makePick(state, pool, id), scored: false })} />}
			{state && isOver(state) && !saved!.scored && <CaptainPick pool={pool} state={state} onScore={(captain) => save({ state: { ...state, captain }, scored: true })} />}
			{state && isOver(state) && saved!.scored && <DraftResults pool={pool} state={state} />}
			<Scoring rules={setup.challenge.rules} />
		</div>
	);
}

/* ----------------------------------------------------------------- setup --- */

function SetupCard({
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
		<Card>
			<CardHeader className="flex flex-wrap items-start justify-between gap-4">
				<div className="min-w-0 space-y-1.5">
					<CardDescription>{kind === "daily" ? `Daily draft · ${setup.id.split("-").slice(1, 4).join("-")}` : "Practice draft"}</CardDescription>
					<CardTitle className="text-xl">{setup.challenge.title}</CardTitle>
					<p className="text-muted-foreground text-sm">{setup.challenge.description}</p>
					<div className="flex flex-wrap gap-1.5 pt-1">
						{rulesSummary(pool.data, setup.challenge.rules).map((r) => (
							<Badge key={r} variant="secondary">
								{r}
							</Badge>
						))}
						<Badge variant="outline">You pick {ordinal(setup.seat + 1)}, then snake order</Badge>
					</div>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					<ToggleGroup variant="outline" spacing={0} value={kind} onValueChange={(v: string) => v && onKind(v as Kind)} aria-label="Draft">
						<ToggleGroupItem value="daily">
							<CalendarDays /> Daily
						</ToggleGroupItem>
						<ToggleGroupItem value="practice">
							<Dices /> Practice
						</ToggleGroupItem>
					</ToggleGroup>
					<ToggleGroup variant="outline" spacing={0} value={String(rivals)} onValueChange={(v: string) => v && onRivals(Number(v) as 1 | 3)} aria-label="Rivals">
						<ToggleGroupItem value="1">1 rival</ToggleGroupItem>
						<ToggleGroupItem value="3">3 rivals</ToggleGroupItem>
					</ToggleGroup>
					<ToggleGroup variant="outline" spacing={0} value={level} onValueChange={(v: string) => v && onLevel(v as Level)} aria-label="Difficulty">
						{(Object.keys(LEVELS) as Level[]).map((l) => (
							<ToggleGroupItem key={l} value={l}>
								{LEVELS[l].label}
							</ToggleGroupItem>
						))}
					</ToggleGroup>
				</div>
			</CardHeader>
			<CardContent className="space-y-4">
				<p className="text-muted-foreground text-sm">
					<span className="text-foreground font-medium">{LEVELS[level].label}:</span> {LEVELS[level].blurb}
				</p>
				<ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
					{Array.from({ length: rivals + 1 }, (_, seat) => (
						<li key={seat} className={cn("rounded-xl border px-3 py-2", seat === 0 && "border-primary/40 bg-primary/5")}>
							<div className="flex items-center gap-2 font-medium">
								{seat === 0 ? <User className="size-4" /> : <Bot className="size-4" />}
								{seatName(setup, seat)}
								<span className="text-muted-foreground ml-auto text-xs tabular-nums">picks {ordinal(order.indexOf(seat) + 1)}</span>
							</div>
							<div className="text-muted-foreground text-xs">{seat === 0 ? "Five drivers and a constructor, within the budget." : RIVALS[seat - 1].blurb}</div>
						</li>
					))}
				</ul>
				{!started ? (
					<Button onClick={onStart}>
						<Play /> Start the draft
					</Button>
				) : (
					kind === "practice" && (
						<Button variant="outline" onClick={onNewPractice}>
							<RotateCcw /> New practice draft
						</Button>
					)
				)}
			</CardContent>
		</Card>
	);
}

/* ----------------------------------------------------------------- board --- */

function Board({ pool, state, onPick }: { pool: Pool; state: DraftState; onPick: (id: string) => void }) {
	const { setup } = state;
	const rules = setup.challenge.rules;
	const order = pickOrder(setup);
	const at = state.picks.length;
	const clock = onTheClock(state);
	const mine = clock === 0;
	const per = order.length / (setup.rivals + 1);
	const myTeam = teamOf(state, 0, pool);

	const onChange = (team: Team) => {
		const added = [...team.drivers, team.constructor].find((id) => id && !myTeam.drivers.includes(id) && myTeam.constructor !== id);
		if (added && mine) onPick(added);
	};
	const blocker = (id: string) => (mine ? pickBlocker(state, pool, 0, id) : (() => {
		const owner = state.picks.find((p) => p.id === id);
		return owner ? `Taken by ${seatName(setup, owner.seat).replace(/^You$/, "you")}` : `Wait: ${seatName(setup, clock ?? 0)} is picking`;
	})());

	return (
		<div className="space-y-4">
			<Card size="sm" className={cn(mine && "ring-primary/40 ring-2")} aria-live="polite">
				<CardContent className="flex flex-wrap items-center gap-x-6 gap-y-2">
					<div className="font-semibold">{mine ? "You're on the clock" : `${seatName(setup, clock ?? 0)} is picking…`}</div>
					<div className="text-muted-foreground text-sm tabular-nums">
						Round {Math.floor(at / (setup.rivals + 1)) + 1} of {per} · pick {at + 1} of {order.length}
					</div>
					<ol className="flex flex-wrap gap-1" aria-label="Next picks">
						{order.slice(at, at + 8).map((seat, i) => (
							<li key={i} className={cn("rounded-md border px-1.5 py-0.5 text-xs", seat === 0 ? "border-primary/40 bg-primary/10 font-medium" : "text-muted-foreground", i === 0 && "ring-primary/50 ring-1")}>
								{seat === 0 ? "You" : seatName(setup, seat).replace(/^The /, "")}
							</li>
						))}
					</ol>
				</CardContent>
			</Card>
			<div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
				<div className="min-w-0">
					<Picker pool={pool} rules={rules} team={myTeam} onChange={onChange} extraBlocker={blocker} keepPicks />
				</div>
				<div className="space-y-3 lg:sticky lg:top-20">
					{Array.from({ length: setup.rivals + 1 }, (_, seat) => (
						<SeatCard key={seat} pool={pool} state={state} seat={seat} picking={clock === seat} />
					))}
				</div>
			</div>
		</div>
	);
}

function SeatCard({ pool, state, seat, picking }: { pool: Pool; state: DraftState; seat: number; picking: boolean }) {
	const { data } = pool;
	const rules = state.setup.challenge.rules;
	const team = teamOf(state, seat, pool);
	const spent = teamCost(pool, team);
	const latest = [...state.picks].reverse().find((p) => p.id)?.id;
	return (
		<Card size="sm" className={cn(seat === 0 && "ring-primary/30 ring-1", picking && "ring-primary/60 ring-2")}>
			<CardHeader className="flex items-center justify-between gap-2">
				<CardTitle className="flex items-center gap-2 text-sm">
					{seat === 0 ? <User className="size-4" /> : <Bot className="size-4" />}
					{seatName(state.setup, seat)}
					{picking && <span className="bg-primary size-2 animate-pulse rounded-full" aria-label="picking" />}
				</CardTitle>
				<span className="text-muted-foreground text-xs tabular-nums">
					{money(spent)} of {money(rules.budget)}
				</span>
			</CardHeader>
			<CardContent>
				<ul className="space-y-1 text-sm">
					{team.drivers.map((id) => {
						const s = pool.ds.get(id)!;
						return (
							<li key={id} className={cn("flex items-center gap-2 rounded-md px-1", id === latest && "bg-primary/10")}>
								<Flag code={data.nations[data.drivers[s.d][1]]?.[1]} />
								<span className="truncate">{data.drivers[s.d][0]}</span>
								<span className="text-muted-foreground tabular-nums">{s.y}</span>
								<span className="text-muted-foreground ml-auto text-xs tabular-nums">{money(s.p)}</span>
							</li>
						);
					})}
					{team.constructor && (
						<li className={cn("flex items-center gap-2 rounded-md px-1", team.constructor === latest && "bg-primary/10")}>
							<Flag code={data.nations[data.teams[pool.cs.get(team.constructor)!.t][1]]?.[1]} />
							<span className="truncate">{data.teams[pool.cs.get(team.constructor)!.t][0]}</span>
							<span className="text-muted-foreground tabular-nums">{pool.cs.get(team.constructor)!.y}</span>
							<span className="text-muted-foreground ml-auto text-xs tabular-nums">{money(pool.cs.get(team.constructor)!.p)}</span>
						</li>
					)}
					{team.drivers.length + (team.constructor ? 1 : 0) === 0 && <li className="text-muted-foreground text-xs">No picks yet</li>}
				</ul>
			</CardContent>
		</Card>
	);
}

/* --------------------------------------------------------------- captain --- */

function CaptainPick({ pool, state, onScore }: { pool: Pool; state: DraftState; onScore: (captain: string | null) => void }) {
	const { data } = pool;
	const team = teamOf(state, 0, pool);
	const [captain, setCaptain] = useState<string | null>(() => bestCaptain(state, pool));
	const multiplier = scoringFor(state.setup.challenge.rules).captain;
	return (
		<Card>
			<CardHeader>
				<CardTitle>The draft is done: pick your captain</CardTitle>
				<CardDescription>Your captain scores ×{multiplier}. The rivals have chosen theirs.</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4">
				<div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Captain">
					{team.drivers.map((id) => {
						const s = pool.ds.get(id)!;
						return (
							<Button key={id} variant={captain === id ? "secondary" : "outline"} role="radio" aria-checked={captain === id} onClick={() => setCaptain(id)}>
								<Star className={cn(captain === id ? "fill-gold text-gold" : "text-muted-foreground")} />
								{data.drivers[s.d][0]} {s.y}
							</Button>
						);
					})}
				</div>
				<Button onClick={() => onScore(captain)}>
					<Trophy /> Score the draft
				</Button>
			</CardContent>
		</Card>
	);
}

/* --------------------------------------------------------------- results --- */

function DraftResults({ pool, state }: { pool: Pool; state: DraftState }) {
	const { data } = pool;
	const rows = useMemo(() => draftStandings(state, pool), [state, pool]);
	const me = rows.find((r) => r.seat === 0)!;
	const share = async () => {
		try {
			await navigator.clipboard.writeText(draftShareText(state, pool, state.setup.challenge.title));
			toast.success("Result copied to the clipboard");
		} catch {
			toast.error("Couldn't copy to the clipboard");
		}
	};
	const headline = me.place === 1 ? "You won the draft!" : `You finished ${ordinal(me.place)} of ${rows.length}`;
	return (
		<Section
			title={headline}
			description={`${num(me.result.total)} pts. Every pick scored on its real season with this draft's points table.`}
			action={
				<Button variant="outline" size="sm" onClick={share}>
					<Share2 /> Share
				</Button>
			}
		>
			<div className="grid gap-3 md:grid-cols-2">
				{rows.map((r) => (
					<Card key={r.seat} size="sm" className={cn(r.seat === 0 && "ring-primary/40 ring-2")}>
						<CardHeader className="flex items-center justify-between gap-2">
							<CardTitle className="flex items-center gap-2">
								<span className={cn("tabular-nums", r.place === 1 && "text-gold")}>{ordinal(r.place)}</span>
								{r.name}
							</CardTitle>
							<span className="font-semibold tabular-nums">{num(r.result.total)} pts</span>
						</CardHeader>
						<CardContent>
							<ul className="space-y-1 text-sm">
								{[...r.result.drivers].sort((a, b) => b.points - a.points).map((d) => (
									<li key={d.season.id} className="flex items-center gap-2">
										<Flag code={data.nations[data.drivers[d.season.d][1]]?.[1]} />
										<span className="truncate">{data.drivers[d.season.d][0]}</span>
										<span className="text-muted-foreground tabular-nums">{d.season.y}</span>
										{d.captain && (
											<Badge variant="secondary" className="bg-gold/25 h-4 px-1.5 text-[10px]">
												Captain
											</Badge>
										)}
										<span className="ml-auto tabular-nums">{num(d.points)}</span>
									</li>
								))}
								{r.result.constructor && (
									<li className="flex items-center gap-2">
										<Flag code={data.nations[data.teams[r.result.constructor.season.t][1]]?.[1]} />
										<span className="truncate">{data.teams[r.result.constructor.season.t][0]}</span>
										<span className="text-muted-foreground tabular-nums">{r.result.constructor.season.y}</span>
										<span className="ml-auto tabular-nums">{num(r.result.constructor.points)}</span>
									</li>
								)}
							</ul>
						</CardContent>
					</Card>
				))}
			</div>
		</Section>
	);
}
