import { createFileRoute } from "@tanstack/react-router";

import { pageHead } from "@/lib/head";
import { LapChartGame } from "@/components/play/lap-chart";

export const Route = createFileRoute("/play/lap-chart/")({
	head: ({ match }) =>
		pageHead(match.pathname.replace(/\/$/, ""), {
			title: "Lap chart mystery",
			description:
				"A daily Formula 1 puzzle: name the race from its lap-by-lap position chart, with the drivers' names hidden, in six tries. Spend a try on a hint when you're stuck.",
		}),
	component: Page,
});

function Page() {
	return <LapChartGame />;
}
