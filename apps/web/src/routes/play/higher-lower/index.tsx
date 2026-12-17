import { createFileRoute } from "@tanstack/react-router";

import { pageHead } from "@/lib/head";
import { HigherLowerGame } from "@/components/play/higher-lower";

export const Route = createFileRoute("/play/higher-lower/")({
	head: ({ match }) =>
		pageHead(match.pathname.replace(/\/$/, ""), {
			title: "Higher or lower",
			description:
				"A daily Formula 1 game: does the next driver or constructor have more wins, poles, starts, podiums or laps led? Ten rounds a day, or play endless.",
		}),
	component: Page,
});

function Page() {
	return <HigherLowerGame />;
}
