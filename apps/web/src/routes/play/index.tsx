import { createFileRoute } from "@tanstack/react-router";

import { pageHead } from "@/lib/head";
import { PlayHub } from "@/components/play/hub";

export const Route = createFileRoute("/play/")({
	head: ({ match }) =>
		pageHead(match.pathname.replace(/\/$/, ""), {
			title: "Play",
			description: "Daily Formula 1 puzzles and games built on seventy-odd years of results.",
		}),
	component: Page,
});

function Page() {
	return <PlayHub />;
}
