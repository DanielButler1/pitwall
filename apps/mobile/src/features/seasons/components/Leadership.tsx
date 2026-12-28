import { useState } from "react";
import { Pressable, View } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { lapAtFraction, leadershipTimeline, type Leaders } from "@pitwall/core/f1/leadership";
import { Icon, Row, Section, Text } from "@/components/ui";
import { href, useOpen } from "@/lib/links";

export function LapsLed({ leaders }: { leaders: Leaders }) {
	const open = useOpen();
	const [lap, setLap] = useState(1);
	const [width, setWidth] = useState(0);
	const { drivers, runs, laps } = leadershipTimeline(leaders);
	const index = runs.findIndex((run) => lap <= run.to);
	const { leader, from, to } = runs[index];
	return (
		<Section title="Laps led" className="mt-0 mb-6">
			<View className="px-4">
				<View className="flex-row items-center gap-2">
					<View className="size-2.5 rounded-sm" style={{ backgroundColor: leader.colour }} />
					<View className="flex-1">
						<Text variant="label">{leader.driver.name}</Text>
						<Text variant="caption" className="tabular-nums">
							Lap {lap} of {laps} · {from === to ? "1 lap" : `Led laps ${from}–${to}`}
						</Text>
					</View>
					{runs.length > 1 && ([-1, 1] as const).map((step) => {
						const target = runs[index + step];
						return (
							<Pressable
								key={step}
								accessibilityRole="button"
								accessibilityLabel={step < 0 ? "Previous lead" : "Next lead"}
								disabled={!target}
								onPress={() => setLap(target.from)}
								className="size-11 items-center justify-center rounded-full border border-border active:bg-accent"
								style={{ opacity: target ? 1 : 0.35 }}
							>
								<Icon icon={step < 0 ? ChevronLeft : ChevronRight} size={18} />
							</Pressable>
						);
					})}
				</View>
				<Pressable
					accessibilityRole="adjustable"
					accessibilityLabel="Race lap"
					accessibilityValue={{ min: 1, max: laps, now: lap, text: `Lap ${lap}, ${leader.driver.name} leading` }}
					accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
					onAccessibilityAction={({ nativeEvent }) => setLap(Math.min(laps, Math.max(1, lap + (nativeEvent.actionName === "increment" ? 1 : -1))))}
					onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
					onPress={(e) => width && setLap(lapAtFraction(e.nativeEvent.locationX / width, laps))}
					className="h-11 justify-center"
				>
					<View pointerEvents="none" className="h-5 flex-row overflow-hidden rounded-sm">
						{runs.map((run) => (
							<View key={run.from} style={{ flex: run.length, backgroundColor: run.leader.colour }} />
						))}
					</View>
					<View pointerEvents="none" className="absolute h-7 w-1 rounded-full border border-background bg-foreground" style={{ left: width * (lap - 0.5) / laps - 2 }} />
				</Pressable>
				<View className="flex-row justify-between">
					<Text variant="caption">Lap 1</Text>
					<Text variant="caption">{runs.length - 1} lead {runs.length === 2 ? "change" : "changes"}</Text>
					<Text variant="caption">Lap {laps}</Text>
				</View>
			</View>
			{drivers.map((d, i) => (
				<Row
					key={d.driver.id}
					leading={<View className="size-2.5 rounded-sm" style={{ backgroundColor: d.colour }} />}
					title={d.driver.name}
					subtitle={`${d.laps === 1 ? "Lap" : "Laps"} ${d.spans.map(([a, b]) => a === b ? a : `${a}–${b}`).join(", ")}`}
					trailing={<Text variant="label" className="tabular-nums">{d.laps}</Text>}
					onPress={() => open(href.driver(d.driver.id))}
					last={i === drivers.length - 1}
				/>
			))}
		</Section>
	);
}
