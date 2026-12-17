import { createFileRoute } from "@tanstack/react-router";

import { pageHead } from "@/lib/head";
import { ChainGame } from "@/components/play/chain";

export const Route = createFileRoute("/play/chain/")({
	head: ({ match }) =>
		pageHead(match.pathname.replace(/\/$/, ""), {
			title: "Teammate chain",
			description: "A daily Formula 1 puzzle: link two drivers through team-mates in as few links as possible.",
		}),
	component: Page,
});

function Page() {
	return <ChainGame />;
}
