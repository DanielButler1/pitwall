"use client";

import { useState, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { lapAtFraction, leadershipTimeline, type Leaders } from "@pitwall/core/f1/leadership";
import { DriverLink, Section, TableCard } from "../f1";
import { buttonVariants } from "../ui/button";
import { TableBody, TableCell, TableRow } from "../ui/table";

export function LapsLed({ leaders }: { leaders: Leaders }) {
	const [lap, setLap] = useState(1);
	const { drivers, runs, laps } = leadershipTimeline(leaders);
	const index = runs.findIndex((run) => lap <= run.to);
	const { leader, from, to } = runs[index];
	function selectLap(e: PointerEvent<HTMLInputElement>) {
		const rect = e.currentTarget.getBoundingClientRect();
		setLap(lapAtFraction((e.clientX - rect.left) / rect.width, laps));
	}
	const controls = buttonVariants({ variant: "outline", size: "icon-sm" });
	return (
		<Section title="Laps led" className="max-sm:order-first" action={
			<span className="text-muted-foreground text-xs">{runs.length - 1} lead {runs.length === 2 ? "change" : "changes"}</span>
		}>
			<div>
				<div className="flex items-center gap-2">
					<span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: leader.colour }} />
					<div className="min-w-0 flex-1 text-sm">
						<div className="font-medium">{leader.driver.name}</div>
						<div className="text-muted-foreground text-xs tabular-nums">
							Lap {lap} of {laps} · {from === to ? "1 lap" : `Led laps ${from}–${to}`}
						</div>
					</div>
					{runs.length > 1 && <>
						<button type="button" className={controls} aria-label="Previous lead" disabled={!index} onClick={() => setLap(runs[index - 1].from)}><ChevronLeft /></button>
						<button type="button" className={controls} aria-label="Next lead" disabled={index === runs.length - 1} onClick={() => setLap(runs[index + 1].from)}><ChevronRight /></button>
					</>}
				</div>
				<div className="relative flex h-11 items-center rounded-sm focus-within:ring-2 focus-within:ring-ring">
					<div className="flex h-5 w-full overflow-hidden rounded-sm">
						{runs.map((run) => (
							<div key={run.from} style={{ flex: run.length, backgroundColor: run.leader.colour }} />
						))}
					</div>
					<span className="bg-foreground ring-background absolute h-7 w-0.5 -translate-x-1/2 rounded-full ring-1" style={{ left: `${100 * (lap - 0.5) / laps}%` }} />
					<input type="range" min={1} max={laps} value={lap} aria-label="Race lap"
						aria-valuetext={`Lap ${lap} of ${laps}, ${leader.driver.name} leading`}
						className="absolute inset-0 h-full w-full touch-pan-y cursor-crosshair opacity-0"
						onChange={(e) => setLap(e.currentTarget.valueAsNumber)}
						onPointerDown={(e) => {
							e.preventDefault();
							e.currentTarget.focus({ preventScroll: true });
							e.currentTarget.setPointerCapture(e.pointerId);
							selectLap(e);
						}}
						onPointerMove={(e) => {
							if (e.pointerType === "mouse" || e.currentTarget.hasPointerCapture(e.pointerId)) selectLap(e);
						}}
					/>
				</div>
				<div className="text-muted-foreground flex justify-between text-xs tabular-nums">
					<span>Lap 1</span><span>Lap {laps}</span>
				</div>
			</div>
			<TableCard>
				<TableBody>
					{drivers.map((d) => (
						<TableRow key={d.driver.id} className={d === leader ? "bg-muted/60" : undefined}>
							<TableCell className="whitespace-normal">
								<div className="flex items-center gap-2">
									<span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: d.colour }} />
									<DriverLink driver={d.driver} className="font-medium" />
								</div>
								<div className="text-muted-foreground mt-0.5 pl-4.5 text-xs tabular-nums">
									{d.laps === 1 ? "Lap" : "Laps"} {d.spans.map(([a, b]) => a === b ? a : `${a}–${b}`).join(", ")}
								</div>
							</TableCell>
							<TableCell className="text-right align-top font-semibold tabular-nums">{d.laps}</TableCell>
						</TableRow>
					))}
				</TableBody>
			</TableCard>
		</Section>
	);
}
