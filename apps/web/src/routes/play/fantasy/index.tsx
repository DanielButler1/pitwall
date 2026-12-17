import { createFileRoute } from "@tanstack/react-router";

import { pageHead } from "@/lib/head";
import { FantasyGame } from "@/components/play/fantasy";

export const Route = createFileRoute("/play/fantasy/")({
	head: ({ match }) =>
		pageHead(match.pathname.replace(/\/$/, ""), {
			title: "Fantasy: Through the Eras",
			description:
				"Draft Formula 1 driver-seasons and a constructor from any era under a budget, scored against what really happened, then race them in a dream championship.",
		}),
	component: Page,
});

function Page() {
	return <FantasyGame />;
}
