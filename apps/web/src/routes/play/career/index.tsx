import { createFileRoute } from "@tanstack/react-router";

import { pageHead } from "@/lib/head";
import { CareerGame } from "@/components/play/career";

export const Route = createFileRoute("/play/career/")({
	head: ({ match }) =>
		pageHead(match.pathname.replace(/\/$/, ""), {
			title: "Career path",
			description: "A daily Formula 1 puzzle: name the mystery driver from their career, revealed team by team, in six tries.",
		}),
	component: Page,
});

function Page() {
	return <CareerGame />;
}
