"use client";

// Lap chart, strategy and pit stops of one race, from the per-race file
// (data/laps/<raceId>.json: Jolpica's laps, F1DB's pit stops, and the race notes'
// tyres). Server pages pass the file in; universe pages fetch
// /data/laps/<raceId>.json on demand (the race page only offers these tabs
// when the race's results still match the real race).

import { useEffect, useMemo, useState } from "react";
import { CircleAlert } from "lucide-react";
import { CartesianGrid, Line, LineChart, usePlotArea, useXAxisScale, useYAxisScale, ZIndexLayer, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { NEUTRAL_LABEL, neutralText, raceStints, tyreColour, tyreName, type Neutralisation, type RaceLapFile, type TyreCode } from "@pitwall/core/f1/laps";
import type { DriverRef } from "@pitwall/core/f1/views";
import { cn } from "@/lib/utils";
import { DriverLink, TableCard } from "../f1";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "../ui/empty";
import { Skeleton } from "../ui/skeleton";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { bandLabelPositions, fallbackColour, toggleDriver, type LapStyle } from "@pitwall/core/f1/lap-styles";
import { Button } from "../ui/button";
import { Toggle } from "../ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";

/* ------------------------------------------------------------------ data --- */

const requests = new Map<number, Promise<RaceLapFile | null>>();

function fetchLaps(raceId: number): Promise<RaceLapFile | null> {
	let p = requests.get(raceId);
	if (!p) {
		p = fetch(`/data/laps/${raceId}.json`)
			.then((r) => (r.ok ? (r.json() as Promise<RaceLapFile>) : null))
			.catch(() => null);
		requests.set(raceId, p);
	}
	return p;
}

/** The race's lap file: the server-provided one, or fetched in the browser. */
function useRaceLaps(raceId: number, initial: RaceLapFile | null | undefined) {
	const [state, setState] = useState<{ id: number; data: RaceLapFile | null } | null>(initial !== undefined ? { id: raceId, data: initial } : null);
	useEffect(() => {
		if (initial !== undefined) return;
		let live = true;
		fetchLaps(raceId).then((data) => live && setState({ id: raceId, data }));
		return () => {
			live = false;
		};
	}, [raceId, initial]);
	const current = initial !== undefined ? { id: raceId, data: initial } : state;
	return current && current.id === raceId ? { loading: false, data: current.data } : { loading: true, data: null };
}

export const lapTime = (ms: number | null | undefined) => {
	if (ms == null) return "";
	const m = Math.floor(ms / 60000);
	const s = ((ms % 60000) / 1000).toFixed(3);
	return m ? `${m}:${s.padStart(6, "0")}` : s;
};

function Loading() {
	return <Skeleton className="h-[28rem] w-full rounded-xl" />;
}

function Missing({ what }: { what: string }) {
	return (
		<Empty className="border">
			<EmptyHeader>
				<EmptyMedia variant="icon">
					<CircleAlert />
				</EmptyMedia>
				<EmptyTitle>No {what} for this race</EmptyTitle>
				<EmptyDescription>The lap data file couldn&apos;t be loaded. Run the data update to rebuild the race files.</EmptyDescription>
			</EmptyHeader>
		</Empty>
	);
}

/* ------------------------------------------------------------- lap chart --- */

function Sample({ style, active }: { style?: LapStyle; active: boolean }) {
	return (
		<svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 shrink-0">
			<line x1="0" x2="16" y1="8" y2="8" stroke={style?.colour ?? fallbackColour} strokeWidth="3" strokeDasharray={style?.dash} opacity={active ? 1 : 0.45} />
		</svg>
	);
}

/** Safety cars and virtual safety cars in amber, red flags in red. */
const NEUTRAL_FILL: Record<Neutralisation[0], string> = { SC: "var(--gold)", VSC: "var(--gold)", RF: "var(--f1)" };

type Session = { drivers: string[]; positions: (number | null)[][]; times: (number | null)[][] };
type Row = { lap: number } & Record<string, number | null>;

// Use the same scales as the lines. A continuous hit area covers dash gaps,
// and measuring the nearest segment avoids picking by draw order at crossings.
function LineHover({ data, drivers, onChange }: { data: Row[]; drivers: string[]; onChange: (id: string | null) => void }) {
	const plot = usePlotArea();
	const scaleX = useXAxisScale();
	const scaleY = useYAxisScale();
	if (!plot || !scaleX || !scaleY) return null;

	const nearest = (x: number, y: number) => {
		const radius = 6;
		let best = radius ** 2;
		let driver: string | null = null;
		for (let i = 1; i < data.length; i++) {
			const a = data[i - 1], b = data[i];
			const left = scaleX(a.lap), right = scaleX(b.lap);
			if (left == null || right == null || right <= left) continue;
			if (left > x + radius) break;
			if (right < x - radius) continue;
			for (const id of drivers) {
				if (a[id] == null || b[id] == null) continue;
				const y1 = scaleY(a[id]), y2 = scaleY(b[id]);
				if (y1 == null || y2 == null) continue;
				const dx = right - left, dy = y2 - y1;
				// Project onto the segment, clamping to its endpoints.
				const t = Math.max(0, Math.min(1, ((x - left) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
				const distance = (x - left - t * dx) ** 2 + (y - y1 - t * dy) ** 2;
				if (distance < best) {
					driver = id;
					best = distance;
				}
			}
		}
		return driver;
	};

	return (
		<ZIndexLayer zIndex={1000}>
			<rect
				{...plot}
				fill="transparent"
				onPointerMove={(event) => {
					if (event.pointerType === "touch") return;
					const rect = event.currentTarget.getBoundingClientRect();
					onChange(nearest(plot.x + event.clientX - rect.left, plot.y + event.clientY - rect.top));
				}}
				onPointerLeave={() => onChange(null)}
			/>
		</ZIndexLayer>
	);
}

function BandLabels({ bands, start }: { bands: Neutralisation[]; start: number }) {
	const plot = usePlotArea();
	const scale = useXAxisScale();
	if (!plot || !scale) return null;
	const centres = bands.map(([, from, to]) => (scale(Math.max(start, from - 1))! + scale(to)!) / 2 - plot.x);
	const positions = bandLabelPositions(centres, plot.width);
	return (
		<g pointerEvents="none" transform={`translate(${plot.x},${plot.y})`}>
			{bands.map(([type, from], i) => (
				<g key={`${type}-${from}`}>
					<line x1={positions[i]} y1={-10} x2={centres[i]} y2={-3} stroke={NEUTRAL_FILL[type]} />
					<text x={positions[i]} y={-14} textAnchor="middle" fontSize={10} fontWeight={600} fill="var(--foreground)">{type}</text>
				</g>
			))}
		</g>
	);
}

function ChartTooltip({
	hovered,
	onClose,
	active,
	payload,
	label,
	refs,
	session,
	colorOf,
	styles,
}: {
	hovered?: string | null;
	onClose?: () => void;
	active?: boolean;
	payload?: { dataKey?: unknown; value?: unknown }[];
	label?: unknown;
	refs: Map<string, DriverRef>;
	session: Session;
	styles: Map<string, LapStyle>;
	colorOf: (id: string) => string | null;
}) {
	if (!active || !payload?.length) return null;
	const lap = Number(label);
	const order = payload
		.filter((p) => typeof p.value === "number")
		.map((p) => ({ id: String(p.dataKey), pos: p.value as number }))
		.sort((a, b) => a.pos - b.pos);
	const index = new Map(session.drivers.map((d, i) => [d, i]));
	return (
		<div className={cn("bg-popover text-popover-foreground ring-foreground/10 rounded-lg px-3 py-2 text-xs ring-1", onClose ? "sm:hidden" : "hidden max-w-xs shadow-md sm:block")}>
			<div className="mb-1 flex items-center justify-between font-medium tabular-nums">
				{lap === 0 ? "Grid" : `Lap ${lap}`}
				{onClose && <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>}
			</div>
			<div className="grid grid-cols-[auto_1fr_auto] gap-x-2 gap-y-0.5">
				{order.map(({ id, pos }) => {
					const color = colorOf(id);
					const t = lap > 0 ? session.times[index.get(id)!]?.[lap - 1] : null;
					return (
						<div
							key={id}
							data-hovered={hovered === id || undefined}
							className={cn(
								"col-span-3 grid grid-cols-subgrid items-center",
								!color && "text-muted-foreground",
								hovered === id && "bg-accent text-accent-foreground -mx-2 rounded px-2 font-bold",
								hovered && hovered !== id && "opacity-65",
							)}
						>
							<span className="text-right tabular-nums">P{pos}</span>
							<span className={cn("flex min-w-0 items-center gap-1.5", color && "text-foreground", color && hovered !== id && "font-medium")}>
								<Sample style={styles.get(id)} active={!!color} />
								<span className="truncate">{refs.get(id)?.name ?? id}</span>
							</span>
							<span className="tabular-nums">{color ? lapTime(t) : ""}</span>
						</div>
					);
				})}
			</div>
		</div>
	);
}

function LapChart({
	styles,
	session,
	refs,
	grid,
	finish,
	neutralised = [],
}: {
	styles: Map<string, LapStyle>;
	session: Session;
	refs: Map<string, DriverRef>;
	grid: Map<string, number>;
	/** Classified result per driver ("1", "DNF"…). */
	finish: Map<string, string>;
	/** Safety cars, virtual safety cars and red flags, drawn as bands. */
	neutralised?: Neutralisation[];
}) {
	const [selected, setSelected] = useState(session.drivers);
	const [inspected, setInspected] = useState<number | null>(null);
	const [hovered, setHovered] = useState<string | null>(null);
	const laps = Math.max(0, ...session.positions.map((p) => p.length));
	const field = Math.max(session.drivers.length, ...session.positions.flat().map((p) => p ?? 0));
	const hasGrid = session.drivers.some((d) => grid.has(d));

	const data = useMemo(() => {
		const rows: Row[] = [];
		for (let lap = hasGrid ? 0 : 1; lap <= laps; lap++) {
			const row: Row = { lap } as Row;
			session.drivers.forEach((d, i) => {
				row[d] = lap === 0 ? (grid.get(d) ?? null) : (session.positions[i][lap - 1] ?? null);
			});
			rows.push(row);
		}
		return rows;
	}, [session, grid, laps, hasGrid]);

	const colorOf = (id: string) => selected.includes(id) || hovered === id ? (styles.get(id)?.colour ?? fallbackColour) : null;
	const toggle = (id: string) => setSelected((s) => toggleDriver(s, id));
	// muted lines first, highlighted ones drawn on top
	const layer = (id: string) => hovered === id ? 2 : selected.includes(id) ? 1 : 0;
	const drawOrder = [...session.drivers].sort((a, b) => layer(a) - layer(b));
	const rows = useMemo(
		() =>
			session.drivers.map((id, i) => {
				const pos = session.positions[i].filter((p): p is number => p != null);
				const times = session.times[i].filter((t): t is number => t != null);
				return {
					id,
					grid: grid.get(id) ?? null,
					finish: finish.get(id) ?? (pos.length ? `P${pos[pos.length - 1]}` : "–"),
					best: pos.length ? Math.min(...pos) : null,
					led: pos.filter((p) => p === 1).length,
					bestLap: times.length ? Math.min(...times) : null,
				};
			}),
		[session, grid, finish],
	);
	const fastest = Math.min(...rows.map((r) => r.bestLap ?? Infinity));
	const ticks = [1, ...Array.from({ length: Math.floor(field / 5) }, (_, i) => (i + 1) * 5).filter((t) => t <= field)];

	return (
		<div className="space-y-4">
			<div className="h-[28rem] w-full">
				<ResponsiveContainer width="100%" height="100%">
					<LineChart
						data={data}
						margin={{ top: neutralised.length ? 28 : 8, right: 16, bottom: 4, left: -16 }}
						onClick={({ activeTooltipIndex }) => {
							if (activeTooltipIndex != null && window.matchMedia("(width < 40rem)").matches) setInspected(Number(activeTooltipIndex));
						}}
					>
						{inspected != null && data[inspected] && (
							<ReferenceLine className="sm:hidden" x={data[inspected].lap} stroke="var(--foreground)" strokeOpacity={0.6} />
						)}
						<CartesianGrid vertical={false} stroke="var(--border)" />
						{/* a band covers its laps: from the end of the lap before to the end of its last (a red flag: the lap it came out on) */}
						{neutralised.map(([type, from, to]) => (
							<ReferenceArea
								key={`${type}-${from}`}
								x1={Math.max(from - 1, hasGrid ? 0 : 1)}
								x2={to}
								fill={NEUTRAL_FILL[type]}
								fillOpacity={type === "VSC" ? 0.08 : 0.16}
								stroke="none"
								ifOverflow="hidden"
							/>
						))}
						{neutralised.length > 0 && <BandLabels bands={neutralised} start={hasGrid ? 0 : 1} />}
						<XAxis
							dataKey="lap"
							type="number"
							domain={[hasGrid ? 0 : 1, laps]}
							allowDecimals={false}
							tickLine={false}
							axisLine={false}
							tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
							minTickGap={24}
							tickFormatter={(v: number) => (v === 0 ? "Grid" : String(v))}
						/>
						<YAxis reversed padding={{ top: 6, bottom: 6 }} domain={[1, field]} ticks={ticks} allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} width={44} tickFormatter={(v: number) => `P${v}`} />
						<Tooltip
							content={(props) => <ChartTooltip hovered={hovered} {...(props as object)} refs={refs} session={session} colorOf={colorOf} styles={styles} />}
							cursor={{ stroke: "var(--border)", strokeWidth: 1 }}
							wrapperStyle={{ zIndex: 20 }}
						/>
						{drawOrder.map((id) => {
							const color = colorOf(id);
							return (
								<Line
									key={id}
									type="linear"
									dataKey={id}
									name={refs.get(id)?.name ?? id}
									stroke={color ?? "var(--muted-foreground)"}
									strokeDasharray={styles.get(id)?.dash}
									strokeOpacity={hovered && hovered !== id ? (color ? 0.3 : 0.12) : color ? 1 : 0.28}
									strokeWidth={hovered === id ? 4 : color ? 2.5 : 1.5}
									dot={false}
									activeDot={color && (!hovered || hovered === id) ? { pointerEvents: "none", r: hovered ? 5 : 4, strokeWidth: 2, stroke: "var(--background)", fill: color } : false}
									connectNulls={false}
									isAnimationActive={false}
								/>
							);
						})}
						<LineHover data={data} drivers={session.drivers} onChange={setHovered} />
					</LineChart>
				</ResponsiveContainer>
			</div>
			{inspected != null && data[inspected] && (
				<ChartTooltip
					active
					label={data[inspected].lap}
					payload={session.drivers.map((id) => ({ dataKey: id, value: data[inspected][id] }))}
					refs={refs}
					session={session}
					colorOf={colorOf}
					styles={styles}
					onClose={() => setInspected(null)}
				/>
			)}
			<p className="text-muted-foreground text-xs">
				<span className="sm:hidden">Tap a lap for times. </span>Solid lines mark the lower car number, dashed lines its teammate.
				{neutralised.length > 0 && ` Shaded: ${neutralised.map(neutralText).join(", ").toLowerCase()}.`}
			</p>
			<div className="flex items-center gap-2">
				<span className="text-muted-foreground mr-auto text-xs tabular-nums" aria-live="polite">{selected.length} of {session.drivers.length} selected</span>
				<Button size="sm" variant="outline" disabled={selected.length === session.drivers.length} onClick={() => setSelected(session.drivers)}>Select all</Button>
				<Button size="sm" variant="ghost" disabled={!selected.length} onClick={() => setSelected([])}>Clear</Button>
			</div>
			<TableCard tableClassName="max-sm:table-fixed max-sm:text-xs max-sm:[&_td]:px-1 max-sm:[&_th]:px-1 max-sm:[&_tr>:first-child]:pl-2! max-sm:[&_tr>:last-child]:pr-2!">
				<TableHeader>
					<TableRow>
						<TableHead className="w-10 max-sm:w-11">
							<span className="sr-only">Highlight</span>
						</TableHead>
						<TableHead>Driver</TableHead>
						<TableHead className="text-right max-sm:hidden">Grid</TableHead>
						<TableHead className="text-right max-sm:w-12">Finish</TableHead>
						<TableHead className="text-right max-sm:hidden">Best</TableHead>
						<TableHead className="text-right max-sm:hidden">Led</TableHead>
						<TableHead className="text-right max-sm:w-20">Best lap</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{rows.map((r) => {
						const ref = refs.get(r.id);
						const i = selected.indexOf(r.id);
						const color = i >= 0 ? colorOf(r.id) : null;
						return (
							<TableRow key={r.id} onMouseEnter={() => setHovered(r.id)} onMouseLeave={() => setHovered(null)}>
								<TableCell>
									<Toggle
										size="sm"
										variant="outline"
										pressed={i >= 0}
										onPressedChange={() => toggle(r.id)}
										aria-label={`${i >= 0 ? "Stop highlighting" : "Highlight"} ${ref?.name ?? r.id}`}
										className="size-8 p-0"
									>
										<Sample style={styles.get(r.id)} active={i >= 0} />
									</Toggle>
								</TableCell>
								<TableCell className="max-sm:wrap-anywhere max-[360px]:[&_.fi]:hidden!">
									{ref ? <DriverLink driver={ref} className={cn(color && "font-medium")} /> : r.id}
									<div className="text-muted-foreground mt-0.5 text-[11px] tabular-nums sm:hidden">
										Grid {r.grid ?? "\u2013"}{r.best && ` · Best P${r.best}`}{r.led > 0 && ` · Led ${r.led}`}
									</div>
								</TableCell>
								<TableCell className="text-muted-foreground text-right tabular-nums max-sm:hidden">{r.grid ?? "–"}</TableCell>
								<TableCell className="text-right font-medium tabular-nums">{r.finish}</TableCell>
								<TableCell className="text-muted-foreground text-right tabular-nums max-sm:hidden">{r.best ? `P${r.best}` : "–"}</TableCell>
								<TableCell className="text-right tabular-nums max-sm:hidden">{r.led || <span className="text-muted-foreground">–</span>}</TableCell>
								<TableCell className={cn("text-right whitespace-nowrap tabular-nums", r.bestLap != null && r.bestLap === fastest && "text-primary font-semibold")}>
									{lapTime(r.bestLap) || "–"}
								</TableCell>
							</TableRow>
						);
					})}
				</TableBody>
			</TableCard>
		</div>
	);
}

export function LapChartPanel({
	styles,
	raceId,
	initial,
	drivers,
	grid,
	finish,
	sprintDrivers,
	sprintGrid,
	sprintFinish,
	sprintAvailable,
	neutralised,
}: {
	styles: Map<string, LapStyle>;
	neutralised?: Neutralisation[];
	raceId: number;
	initial?: RaceLapFile | null;
	drivers: DriverRef[];
	grid: Record<string, number>;
	finish: Record<string, string>;
	sprintDrivers: DriverRef[];
	sprintGrid: Record<string, number>;
	sprintFinish: Record<string, string>;
	sprintAvailable: boolean;
}) {
	const { loading, data } = useRaceLaps(raceId, initial);
	const [which, setWhich] = useState<"race" | "sprint">("race");
	const refs = useMemo(() => new Map([...sprintDrivers, ...drivers].map((d) => [d.id, d])), [drivers, sprintDrivers]);
	const raceGrid = useMemo(() => new Map(Object.entries(grid)), [grid]);
	const sGrid = useMemo(() => new Map(Object.entries(sprintGrid)), [sprintGrid]);
	const raceFinish = useMemo(() => new Map(Object.entries(finish)), [finish]);
	const sFinish = useMemo(() => new Map(Object.entries(sprintFinish)), [sprintFinish]);
	if (loading) return <Loading />;
	if (!data?.drivers || !data.positions || !data.times) return <Missing what="lap chart" />;
	const race: Session = { drivers: data.drivers, positions: data.positions, times: data.times };
	const sprint = sprintAvailable ? data.sprint : undefined;
	return (
		<div className="space-y-4">
			{sprint && (
				<ToggleGroup variant="outline" size="sm" spacing={0} value={which} onValueChange={(v: string) => v && setWhich(v as "race" | "sprint")}>
					<ToggleGroupItem value="race">Grand Prix</ToggleGroupItem>
					<ToggleGroupItem value="sprint">Sprint</ToggleGroupItem>
				</ToggleGroup>
			)}
			{which === "sprint" && sprint ? (
				<LapChart styles={styles} key={raceId + "-sprint"} session={sprint} refs={refs} grid={sGrid} finish={sFinish} />
			) : (
				<LapChart styles={styles} key={raceId + "-race"} session={race} refs={refs} grid={raceGrid} finish={raceFinish} neutralised={neutralised} />
			)}
		</div>
	);
}

/* ------------------------------------------------------------- pit stops --- */

const stopTime = (ms: number | null) => {
	if (ms == null) return "–";
	return ms >= 60000 ? lapTime(ms) : `${(ms / 1000).toFixed(3)} s`;
};

/* -------------------------------------------------------------- strategy --- */

/** Each driver's stints as a bar across the race, coloured by compound where the race notes have them. */
function Stints({ file, refs, laps, year, neutralised }: { file: RaceLapFile; refs: Map<string, DriverRef>; laps: Map<string, number>; year: number; neutralised: Neutralisation[] }) {
	const rows = useMemo(() => raceStints(file, laps, neutralised), [file, laps, neutralised]);
	const total = Math.max(1, ...laps.values());
	const used = [...new Set(rows.flatMap((r) => r.stints.map((s) => s.compound)).filter((c): c is TyreCode => c != null))];
	const pct = (lap: number) => `${(lap / total) * 100}%`;
	const ticks = [1, ...Array.from({ length: Math.floor(total / 10) }, (_, i) => (i + 1) * 10).filter((t) => t < total - 3), total];
	if (!rows.length) return null;
	return (
		<div className="space-y-3">
			<div className="grid grid-cols-[minmax(0,7rem)_1fr] gap-x-3 sm:grid-cols-[minmax(0,10rem)_1fr]">
				<div />
				<div className="text-muted-foreground relative mb-1 h-4 text-[11px] tabular-nums">
					{ticks.map((t) => (
						<span key={t} className="absolute -translate-x-1/2" style={{ left: pct(t - 0.5) }}>
							{t}
						</span>
					))}
				</div>
				<div className="space-y-1">
					{rows.map((r) => (
						<div key={r.driverId} className="flex h-5 items-center truncate text-xs">
							{refs.get(r.driverId)?.name ?? r.driverId}
						</div>
					))}
				</div>
				<div className="relative space-y-1">
					{neutralised.map(([type, from, to]) => (
						<div
							key={`${type}-${from}`}
							title={neutralText([type, from, to])}
							className="absolute inset-y-0 z-10 rounded-sm"
							style={{ left: pct(from - 1), width: pct(to - from + 1), background: NEUTRAL_FILL[type], opacity: type === "VSC" ? 0.18 : 0.3 }}
						/>
					))}
					{rows.map((r) => (
						<div key={r.driverId} className="relative h-5">
							{r.stints.map((s) => {
								const colour = s.compound ? tyreColour(s.compound, year) : null;
								const n = s.to - s.from + 1;
								return (
									<div
										key={s.from}
										title={`${s.compound ? tyreName(s.compound) : "Compound not entered"}${s.compound && file.compounds?.[s.compound] ? ` (${file.compounds[s.compound]})` : ""}: laps ${s.from}–${s.to} (${n})`}
										className={cn("absolute inset-y-0 flex items-center justify-center overflow-hidden rounded-sm border text-[10px] font-semibold", !colour && "bg-muted text-muted-foreground border-border")}
										style={{ left: pct(s.from - 1), width: `calc(${pct(n)} - 2px)`, ...(colour ? { background: colour, borderColor: "rgb(0 0 0 / 0.15)", color: "#111" } : {}) }}
									>
										{n / total > 0.06 ? (s.compound ?? n) : ""}
									</div>
								);
							})}
						</div>
					))}
				</div>
			</div>
			<div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
				{used.map((c) => (
					<span key={c} className="inline-flex items-center gap-1.5">
						<span className="inline-block size-2.5 rounded-full border border-black/15" style={{ background: tyreColour(c, year) ?? undefined }} />
						{tyreName(c)}
						{file.compounds?.[c] && ` (${file.compounds[c]})`}
					</span>
				))}
				{[...new Set(neutralised.map((n) => n[0]))].map((t) => (
					<span key={t} className="inline-flex items-center gap-1.5">
						<span className="inline-block h-2.5 w-4 rounded-sm" style={{ background: NEUTRAL_FILL[t], opacity: t === "VSC" ? 0.35 : 0.55 }} />
						{NEUTRAL_LABEL[t]}
					</span>
				))}
				{!file.tyres?.length && <span>Stints run between pit stops; compounds haven&apos;t been entered for this race.</span>}
			</div>
		</div>
	);
}

/** Stints across the race (compounds from the race notes), then the pit stops. */
export function StrategyPanel({
	raceId,
	initial,
	drivers,
	laps,
	year,
	neutralised = [],
}: {
	raceId: number;
	initial?: RaceLapFile | null;
	drivers: DriverRef[];
	/** Laps each driver completed (the classification). */
	laps: Record<string, number>;
	year: number;
	neutralised?: Neutralisation[];
}) {
	const { loading, data } = useRaceLaps(raceId, initial);
	const refs = useMemo(() => new Map(drivers.map((d) => [d.id, d])), [drivers]);
	const lapMap = useMemo(() => new Map(Object.entries(laps)), [laps]);
	if (loading) return <Loading />;
	if (!data?.pitStops?.length && !data?.tyres?.length) return <Missing what="strategy" />;
	return (
		<div className="space-y-8">
			<Stints file={data} refs={refs} laps={lapMap} year={year} neutralised={neutralised} />
			{data.pitStops?.length ? <PitStops stops={data.pitStops} refs={refs} /> : null}
		</div>
	);
}

function PitStops({ stops, refs }: { stops: NonNullable<RaceLapFile["pitStops"]>; refs: Map<string, DriverRef> }) {
	const fastest = Math.min(...stops.map((p) => p[3] ?? Infinity));
	return (
		<div className="space-y-3">
			<p className="text-muted-foreground text-xs">Time in the pit lane, from pit entry to pit exit. Long times are usually stops under a red flag.</p>
			<TableCard>
				<TableHeader>
					<TableRow>
						<TableHead className="w-12 text-right sm:w-16">Lap</TableHead>
						<TableHead>Driver</TableHead>
						<TableHead className="text-right">Stop</TableHead>
						<TableHead className="text-right">Duration</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{stops.map(([id, stop, lap, ms], i) => {
						const ref = refs.get(id);
						return (
							<TableRow key={`${id}-${stop}-${i}`}>
								<TableCell className="text-right tabular-nums">{lap ?? "–"}</TableCell>
								<TableCell>{ref ? <DriverLink driver={ref} className="font-medium" /> : id}</TableCell>
								<TableCell className="text-muted-foreground text-right tabular-nums">{stop}</TableCell>
								<TableCell className={cn("text-right whitespace-nowrap tabular-nums", ms === fastest && "text-primary font-semibold")}>{stopTime(ms)}</TableCell>
							</TableRow>
						);
					})}
				</TableBody>
			</TableCard>
		</div>
	);
}
