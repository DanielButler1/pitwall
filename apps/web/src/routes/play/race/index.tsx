import { createFileRoute } from "@tanstack/react-router";

import { pageHead } from "@/lib/head";
import { RaceGuessGame } from "@/components/play/race-guess";

export const Route = createFileRoute("/play/race/")({
	head: ({ match }) =>
		pageHead(match.pathname.replace(/\/$/, ""), {
			title: "Guess the race",
			description: "A daily Formula 1 puzzle: name the Grand Prix from its podium in six tries, with a new clue after every wrong guess.",
		}),
	component: Page,
});

function Page() {
	return <RaceGuessGame />;
}
