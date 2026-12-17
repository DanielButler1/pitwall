import { createFileRoute } from "@tanstack/react-router";

import { pageHead } from "@/lib/head";
import { NameGridGame } from "@/components/play/name-grid";

export const Route = createFileRoute("/play/name-the-grid/")({
	head: ({ match }) =>
		pageHead(match.pathname.replace(/\/$/, ""), {
			title: "Name the grid",
			description: "A daily Formula 1 puzzle: one race's starting grid, team by team. Name every starter you can in three minutes.",
		}),
	component: Page,
});

function Page() {
	return <NameGridGame />;
}
