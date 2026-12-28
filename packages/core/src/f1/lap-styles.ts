import type { ResultRow } from "./views.ts";

// OpenF1 drivers.team_colour, adjusted where teams share near-identical reds,
// blues or greys. Earlier teams use representative livery colours.
const colours: Record<string, string> = {
	ferrari: "#ED1131", mclaren: "#F47600", mercedes: "#00BFA5", "red-bull": "#5960EF",
	williams: "#2878EF", "racing-bulls": "#9EBFFF", alpine: "#00B5DA", "aston-martin": "#229971",
	haas: "#BBC5CE", audi: "#D24478", cadillac: "#88838B",
	"kick-sauber": "#38BF35", rb: "#6692FF", alphatauri: "#657F99", "alfa-romeo": "#A52B4B",
	"racing-point": "#EC78B6", "force-india": "#F18132", "toro-rosso": "#467DE3",
	renault: "#D9AD00", "lotus-f1": "#AE9054", sauber: "#5875AE", "bmw-sauber": "#427CC4",
	manor: "#218ACB", marussia: "#C73D47", caterham: "#00895C", "lotus-racing": "#257655",
	hrt: "#9D836E", virgin: "#AC2545", brawn: "#A5BD00", honda: "#509650", toyota: "#BD3444",
	"super-aguri": "#EF6260", spyker: "#FA791A", midland: "#A44950", jaguar: "#008159",
	bar: "#A2A5AA", jordan: "#E4B400", minardi: "#71757E", arrows: "#F58220",
	prost: "#355CCC", stewart: "#9C97A9", tyrrell: "#707F9B", benetton: "#16ABB8",
	ligier: "#367AF1", footwork: "#DE6268", forti: "#DEAC22", lola: "#BD60AA", pacific: "#9B71D3",
};

// Season-specific timing colours from OpenF1 sessions 7953, 9472 and 9693.
const timingColours: Record<number, Record<string, string>> = {
	2023: {
		"red-bull": "#3671C6", williams: "#37BEDD", mclaren: "#F58020", alpine: "#2293D1",
		"aston-martin": "#358C75", ferrari: "#F91536", haas: "#B6BABD", alphatauri: "#5E8FAA",
		"alfa-romeo": "#C92D4B", mercedes: "#6CD3BF",
	},
	2024: {
		"red-bull": "#3671C6", williams: "#64C4FF", rb: "#6692FF", mclaren: "#FF8000",
		alpine: "#FF87BC", "aston-martin": "#229971", ferrari: "#E8002D", haas: "#B6BABD",
		"kick-sauber": "#52E252", mercedes: "#27F4D2",
	},
	2025: {
		"red-bull": "#3671C6", mclaren: "#FF8000", "kick-sauber": "#52E252", "racing-bulls": "#6692FF",
		alpine: "#0093CC", mercedes: "#27F4D2", "aston-martin": "#229971", ferrari: "#E80020",
		williams: "#64C4FF", haas: "#B6BABD",
	},
};

export function teamColour(team: string, year: number): string {
	if (team === "mclaren" && year < 2017) return year < 1997 ? "#EB5953" : "#999FA9";
	if (team === "renault" && year <= 2006) return "#439DDA";
	if (team === "force-india" && year >= 2017) return "#EC78B6";
	if (team === "sauber" && year <= 2005) return "#168B9B";
	if (team === "williams" && year === 1998) return "#C54853";
	if (team === "toro-rosso" && year < 2017) return "#69659B";
	return timingColours[year]?.[team] ?? colours[team] ?? fallbackColour;
}

export const fallbackColour = "#9774CC";
export type LapStyle = { colour: string; dash?: string };
type Entry = Pick<ResultRow, "driver" | "team" | "number">;

// Assign before filtering or highlighting. Grid and finishing order can change
// between sprint and race. Car numbers are stable and don't imply team status.
export function lapStyles(year: number, entries: Entry[]) {
	const styles = new Map<string, LapStyle>();
	const counts = new Map<string, number>();
	const number = (r: Entry) => r.number ? Number(r.number) : Infinity;
	for (const { driver, team } of [...entries].sort((a, b) => number(a) - number(b) || a.driver.id.localeCompare(b.driver.id))) {
		if (styles.has(driver.id)) continue;
		const index = counts.get(team.id) ?? 0;
		styles.set(driver.id, { colour: teamColour(team.id, year), dash: index === 0 ? undefined : index === 1 ? "6 4" : "1 4" });
		counts.set(team.id, index + 1);
	}

	return styles;
}

export function toggleDriver(selected: string[], id: string) {
	return selected.includes(id) ? selected.filter((d) => d !== id) : [...selected, id];
}

// Keep nearby safety-car labels in chronological order, including at the chart edges.
export function bandLabelPositions(centres: number[], width: number) {
	const gap = Math.min(30, width / Math.max(1, centres.length));
	const positions = centres.map((x, i) => Math.min(x, width - (centres.length - i - 0.5) * gap));
	for (let i = 0; i < positions.length; i++) {
		positions[i] = Math.max(positions[i]!, i ? positions[i - 1]! + gap : gap / 2);
	}
	return positions;
}
