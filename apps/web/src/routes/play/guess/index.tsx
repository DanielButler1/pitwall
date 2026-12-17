import { createFileRoute } from "@tanstack/react-router";

import { pageHead } from "@/lib/head";
import { GuessGame } from "@/components/play/guess";

export const Route = createFileRoute("/play/guess/")({
	head: ({ match }) =>
		pageHead(match.pathname.replace(/\/$/, ""), {
			title: "Guess the driver",
			description: "A daily Formula 1 puzzle: guess the mystery driver in eight tries from nationality, career, teams and results.",
		}),
	component: Page,
});

function Page() {
	return <GuessGame />;
}
