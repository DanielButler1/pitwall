import { createFileRoute } from "@tanstack/react-router";

import { pageHead } from "@/lib/head";
import { SeasonGuessGame } from "@/components/play/season-guess";

export const Route = createFileRoute("/play/season/")({
	head: ({ match }) =>
		pageHead(match.pathname.replace(/\/$/, ""), {
			title: "Guess the season",
			description: "A daily Formula 1 puzzle: name the championship season in six tries, with a new clue after every wrong guess.",
		}),
	component: Page,
});

function Page() {
	return <SeasonGuessGame />;
}
