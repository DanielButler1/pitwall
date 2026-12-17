import { createFileRoute } from "@tanstack/react-router";

import { pageHead } from "@/lib/head";
import { GridGame } from "@/components/play/grid";

export const Route = createFileRoute("/play/grid/")({
	head: ({ match }) =>
		pageHead(match.pathname.replace(/\/$/, ""), {
			title: "Grid of nine",
			description:
				"A daily Formula 1 puzzle: fill a 3×3 grid with drivers who fit each row and column, from teams and nationalities to decades and feats.",
		}),
	component: Page,
});

function Page() {
	return <GridGame />;
}
